CREATE OR REPLACE FUNCTION public.can_treat_patient(_patient uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND _patient IS NOT NULL AND (
    public.has_patient_access(auth.uid(), _patient)
    OR EXISTS (SELECT 1 FROM public.appointments a WHERE a.doctor_id = auth.uid() AND a.user_id = _patient)
  );
$$;
REVOKE EXECUTE ON FUNCTION public.can_treat_patient(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_treat_patient(uuid) TO authenticated, service_role;

ALTER POLICY "Doctors can insert appts they attend" ON public.appointments
  WITH CHECK ((select auth.uid()) = doctor_id AND public.has_role((select auth.uid()), 'medico'::public.app_role) AND public.can_treat_patient(user_id));

ALTER POLICY "Recetas doctor insert" ON public.recetas
  WITH CHECK ((select auth.uid()) = doctor_id AND public.has_role((select auth.uid()), 'medico'::public.app_role) AND public.can_treat_patient(patient_id));
ALTER POLICY "Recetas doctor update" ON public.recetas
  WITH CHECK ((select auth.uid()) = doctor_id AND public.can_treat_patient(patient_id));

ALTER POLICY "Estudios doctor insert" ON public.estudios_solicitados
  WITH CHECK ((select auth.uid()) = doctor_id AND public.has_role((select auth.uid()), 'medico'::public.app_role) AND public.can_treat_patient(patient_id));
ALTER POLICY "Estudios doctor update" ON public.estudios_solicitados
  WITH CHECK ((select auth.uid()) = doctor_id AND public.can_treat_patient(patient_id));