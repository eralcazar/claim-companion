DROP POLICY IF EXISTS "ai_external_providers_select_auth" ON public.ai_external_providers;
DROP POLICY IF EXISTS "Authenticated can read mapeo_polizas" ON public.mapeo_polizas;
DROP POLICY IF EXISTS "Authenticated can read mapeo_siniestros" ON public.mapeo_siniestros;
DROP POLICY IF EXISTS "Authenticated read mapeo_medicos" ON public.mapeo_medicos;
DROP POLICY IF EXISTS "Authenticated can read mapeo_perfiles" ON public.mapeo_perfiles;
DROP POLICY IF EXISTS "authenticated read locks" ON public.knowledge_locks;
DROP POLICY IF EXISTS "Autenticados leen raices" ON public.integrity_daily_roots;

DROP POLICY IF EXISTS "Authenticated can read permissions" ON public.role_permissions;
CREATE POLICY "Users read permissions of own roles" ON public.role_permissions
  FOR SELECT TO authenticated
  USING (public.has_role((select auth.uid()), role));

DROP POLICY IF EXISTS "Authenticated read plan_role_features" ON public.plan_role_features;
CREATE POLICY "Users read plan features of own roles" ON public.plan_role_features
  FOR SELECT TO authenticated
  USING (public.has_role((select auth.uid()), role));

DROP POLICY IF EXISTS "Catálogo visible para autenticados" ON public.pharmacy_catalog;
CREATE POLICY "Catálogo activo visible; personal ve todo" ON public.pharmacy_catalog
  FOR SELECT TO authenticated
  USING (
    activo = true
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    OR (select public.has_role((select auth.uid()), 'farmacia'::public.app_role))
  );

CREATE OR REPLACE FUNCTION public.verify_record_hash(_table text, _id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY INVOKER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  row jsonb;
  v_payload text;
  v_record text;
  v_signed_str text;
BEGIN
  IF _table = 'medical_records' THEN
    SELECT to_jsonb(t) INTO row FROM public.medical_records t WHERE t.id = _id;
  ELSIF _table = 'recetas' THEN
    SELECT to_jsonb(t) INTO row FROM public.recetas t WHERE t.id = _id;
  ELSIF _table = 'estudios_solicitados' THEN
    SELECT to_jsonb(t) INTO row FROM public.estudios_solicitados t WHERE t.id = _id;
  ELSE
    RAISE EXCEPTION 'tabla no permitida';
  END IF;

  IF row IS NULL THEN
    RETURN jsonb_build_object('valid', false, 'status', 'not_found');
  END IF;
  IF row->>'record_hash' IS NULL THEN
    RETURN jsonb_build_object('valid', false, 'status', 'unsigned');
  END IF;

  v_payload := encode(digest(public.canonical_json(row), 'sha256'), 'hex');
  v_signed_str := to_char((row->>'signed_at')::timestamptz AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"');
  v_record := encode(digest((row->>'prev_hash') || v_payload || (row->>'key_id') || v_signed_str, 'sha256'), 'hex');

  RETURN jsonb_build_object(
    'valid', (v_payload = (row->>'payload_hash') AND v_record = (row->>'record_hash')),
    'payload_ok', v_payload = (row->>'payload_hash'),
    'chain_ok', v_record = (row->>'record_hash'),
    'has_signature', (row->>'signature') IS NOT NULL,
    'status', CASE
      WHEN v_payload = (row->>'payload_hash') AND v_record = (row->>'record_hash') THEN
        CASE WHEN (row->>'signature') IS NULL THEN 'pending_signature' ELSE 'verified' END
      ELSE 'broken' END,
    'key_id', row->>'key_id',
    'signed_at', row->>'signed_at',
    'record_hash', row->>'record_hash'
  );
END;
$function$;