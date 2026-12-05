CREATE OR REPLACE FUNCTION public.mili_related_patient_names()
RETURNS TABLE(user_id uuid, display_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p.user_id,
         COALESCE(NULLIF(trim(p.full_name), ''), NULLIF(trim(concat_ws(' ', p.first_name, p.paternal_surname)), ''), 'Paciente')
  FROM public.profiles p
  WHERE auth.uid() IS NOT NULL AND p.user_id IN (
    SELECT a.user_id FROM public.appointments a WHERE a.doctor_id = auth.uid()
    UNION SELECT pp.patient_id FROM public.patient_personnel pp WHERE pp.personnel_id = auth.uid()
    UNION SELECT bp.patient_id FROM public.broker_patients bp WHERE bp.broker_id = auth.uid()
    UNION SELECT m.patient_id FROM public.nutrition_meal_plans m WHERE m.professional_id = auth.uid()
  );
$$;
REVOKE EXECUTE ON FUNCTION public.mili_related_patient_names() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.mili_related_patient_names() TO authenticated, service_role;