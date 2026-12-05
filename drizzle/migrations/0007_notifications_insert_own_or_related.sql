CREATE POLICY "Users insert own or related-patient notifications" ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id OR public.can_treat_patient(user_id));