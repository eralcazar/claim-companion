CREATE TABLE public.user_pregrants (
  email text PRIMARY KEY CHECK (email = lower(btrim(email)) AND email <> ''),
  roles public.app_role[] NOT NULL DEFAULT '{}',
  ai_tokens integer NOT NULL DEFAULT 0 CHECK (ai_tokens >= 0),
  no_monthly_cap boolean NOT NULL DEFAULT false,
  note text,
  applied_user_id uuid,
  applied_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX user_pregrants_applied_user_idx ON public.user_pregrants (applied_user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_pregrants TO authenticated;
GRANT ALL ON public.user_pregrants TO service_role;
ALTER TABLE public.user_pregrants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage pregrants" ON public.user_pregrants
  FOR ALL TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

-- Aplica una preautorización pendiente a una cuenta ya existente (una sola vez).
CREATE OR REPLACE FUNCTION public.apply_user_pregrant(_user_id uuid, _email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  g public.user_pregrants%ROWTYPE;
  r public.app_role;
BEGIN
  IF _user_id IS NULL OR _email IS NULL THEN RETURN; END IF;
  SELECT * INTO g FROM public.user_pregrants
   WHERE email = lower(btrim(_email)) AND applied_at IS NULL
   FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;

  FOREACH r IN ARRAY g.roles LOOP
    INSERT INTO public.user_roles (user_id, role) VALUES (_user_id, r)
    ON CONFLICT DO NOTHING;
  END LOOP;

  IF array_length(g.roles, 1) >= 1 AND g.roles[1] <> 'broker' THEN
    UPDATE public.profiles SET active_role = g.roles[1] WHERE user_id = _user_id;
  END IF;

  PERFORM public.add_ai_tokens(_user_id, g.ai_tokens);

  UPDATE public.user_pregrants
     SET applied_user_id = _user_id, applied_at = now()
   WHERE email = g.email;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.apply_user_pregrant(uuid, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_user_pregrant(uuid, text) TO service_role;

-- Si la cuenta ya existe al crear la preautorización, se aplica de inmediato.
CREATE OR REPLACE FUNCTION public.user_pregrants_apply_existing()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid;
BEGIN
  SELECT u.id INTO v_user FROM auth.users u
   WHERE lower(u.email) = NEW.email
     AND (u.email_confirmed_at IS NOT NULL
          OR u.raw_app_meta_data ->> 'provider' IN ('google', 'apple'))
   LIMIT 1;
  IF v_user IS NOT NULL THEN
    PERFORM public.apply_user_pregrant(v_user, NEW.email);
  END IF;
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.user_pregrants_apply_existing() FROM public, anon, authenticated;

CREATE TRIGGER user_pregrants_apply_existing
AFTER INSERT ON public.user_pregrants
FOR EACH ROW EXECUTE FUNCTION public.user_pregrants_apply_existing();

-- Registro de cuentas nuevas: igual que antes, más la preautorización.
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_free_plan uuid;
BEGIN
  INSERT INTO public.profiles (user_id, full_name, email, active_role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', ''),
    COALESCE(NEW.email, ''),
    'paciente'::app_role
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'paciente');

  SELECT id INTO v_free_plan FROM public.subscription_plans WHERE nombre = 'Gratuito' LIMIT 1;
  IF v_free_plan IS NOT NULL THEN
    INSERT INTO public.subscriptions (user_id, plan_id, status, current_period_start, current_period_end, environment)
    VALUES (NEW.id, v_free_plan, 'active', now(), now() + interval '100 years', 'manual');
    PERFORM public.sync_subscription_ocr_quota(NEW.id);
  END IF;

  -- Tokens de bienvenida para Kari (2000 ≈ 10 conversaciones cortas)
  PERFORM public.add_ai_tokens(NEW.id, 2000);

  -- Acceso preautorizado por un administrador; solo con correo verificado
  -- (Google/Apple). Un fallo aquí nunca debe impedir el registro.
  BEGIN
    IF NEW.email_confirmed_at IS NOT NULL
       OR NEW.raw_app_meta_data ->> 'provider' IN ('google', 'apple') THEN
      PERFORM public.apply_user_pregrant(NEW.id, NEW.email);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'apply_user_pregrant failed for %: %', NEW.id, SQLERRM;
  END;

  RETURN NEW;
END;
$function$;

-- Tope mensual: no aplica a cuentas marcadas "sin tope".
CREATE OR REPLACE FUNCTION public.check_kari_monthly_limit(_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_used integer;
  v_cap integer;
  v_period_start timestamptz := date_trunc('month', now());
  v_period_end timestamptz := date_trunc('month', now()) + interval '1 month';
  v_plan_id uuid;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.user_pregrants g
     WHERE g.applied_user_id = _user_id AND g.no_monthly_cap
  ) THEN
    RETURN jsonb_build_object('allowed', true, 'cap', null, 'used', 0, 'resets_at', v_period_end);
  END IF;

  SELECT plan_id INTO v_plan_id
  FROM public.subscriptions
  WHERE user_id = _user_id
    AND status IN ('active','trialing')
    AND (current_period_end IS NULL OR current_period_end > now())
  ORDER BY updated_at DESC LIMIT 1;

  SELECT MIN(monthly_token_cap) INTO v_cap
  FROM public.ai_token_monthly_limits l
  JOIN public.user_roles ur ON ur.role = l.role
  WHERE ur.user_id = _user_id
    AND l.enabled = true
    AND (l.plan_id = v_plan_id OR l.plan_id IS NULL);

  IF v_cap IS NULL THEN
    RETURN jsonb_build_object('allowed', true, 'cap', null, 'used', 0, 'resets_at', v_period_end);
  END IF;

  SELECT COALESCE(SUM(total_tokens), 0) INTO v_used
  FROM public.ai_token_usage_log
  WHERE user_id = _user_id
    AND created_at >= v_period_start
    AND created_at < v_period_end;

  RETURN jsonb_build_object(
    'allowed', v_used < v_cap,
    'cap', v_cap,
    'used', v_used,
    'resets_at', v_period_end
  );
END;
$function$;