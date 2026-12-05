DROP POLICY IF EXISTS "Authenticated can read aseguradoras" ON public.aseguradoras;
CREATE POLICY "Users read active aseguradoras" ON public.aseguradoras
  FOR SELECT TO authenticated
  USING (activa = true OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

DROP POLICY IF EXISTS "coverage_areas_read_all_authenticated" ON public.coverage_areas;
CREATE POLICY "coverage_areas_read_active_or_own" ON public.coverage_areas
  FOR SELECT TO authenticated
  USING (
    activa = true
    OR owner_id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  );

DROP POLICY IF EXISTS "Authenticated read especialidades" ON public.especialidades;
CREATE POLICY "Users read active especialidades" ON public.especialidades
  FOR SELECT TO authenticated
  USING (activa = true OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));