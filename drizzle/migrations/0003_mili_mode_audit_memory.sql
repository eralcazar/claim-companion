ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS ui_mode text;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_ui_mode_check CHECK (ui_mode IS NULL OR ui_mode IN ('tradicional','mili'));

CREATE TABLE public.mili_actions_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  active_role text,
  action text NOT NULL,
  idempotency_key text NOT NULL,
  input jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL CHECK (status IN ('ejecutada','borrador','error')),
  result jsonb,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);
GRANT SELECT ON public.mili_actions_audit TO authenticated;
GRANT ALL ON public.mili_actions_audit TO service_role;
ALTER TABLE public.mili_actions_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin can view mili actions" ON public.mili_actions_audit
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE INDEX mili_actions_audit_user_created_idx ON public.mili_actions_audit (user_id, created_at DESC);

CREATE TABLE public.mili_memory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  key text NOT NULL CHECK (key IN ('nombre_preferido','estilo_respuesta','horario_citas','avisos_proactivos')),
  value text NOT NULL CHECK (char_length(value) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, key)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mili_memory TO authenticated;
GRANT ALL ON public.mili_memory TO service_role;
ALTER TABLE public.mili_memory ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner can view mili memory" ON public.mili_memory FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Owner can insert mili memory" ON public.mili_memory FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Owner can update mili memory" ON public.mili_memory FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Owner can delete mili memory" ON public.mili_memory FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);