DROP POLICY IF EXISTS "Authenticated can read formularios" ON public.formularios;
CREATE POLICY "Users read active formularios" ON public.formularios
  FOR SELECT TO authenticated
  USING (activo = true OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

DROP POLICY IF EXISTS "Authenticated can read campos" ON public.campos;
CREATE POLICY "Users read campos of active formularios" ON public.campos
  FOR SELECT TO authenticated
  USING (formulario_id IN (SELECT f.id FROM public.formularios f WHERE f.activo = true));

DROP POLICY IF EXISTS "Authenticated can read secciones" ON public.secciones;
CREATE POLICY "Users read secciones of active formularios" ON public.secciones
  FOR SELECT TO authenticated
  USING (formulario_id IN (SELECT f.id FROM public.formularios f WHERE f.activo = true));

DROP POLICY IF EXISTS "Authenticated view plan features" ON public.plan_features;
CREATE POLICY "Users read features of active plans" ON public.plan_features
  FOR SELECT TO authenticated
  USING (plan_id IN (SELECT p.id FROM public.subscription_plans p WHERE p.activo = true));

DROP POLICY IF EXISTS "read known devices" ON public.ble_known_devices;
CREATE POLICY "Role holders read known devices" ON public.ble_known_devices
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = (select auth.uid())));

DROP POLICY IF EXISTS "Formatos readable by authenticated" ON storage.objects;
CREATE POLICY "Formatos readable by role holders" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'formatos'
    AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = (select auth.uid()))
  );

DROP POLICY IF EXISTS "Authenticated read pharmacy product images" ON storage.objects;
CREATE POLICY "Read pharmacy product images of active products" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'pharmacy-products'
    AND (
      (select public.has_role((select auth.uid()), 'admin'::public.app_role))
      OR (select public.has_role((select auth.uid()), 'farmacia'::public.app_role))
      OR EXISTS (
        SELECT 1 FROM public.pharmacy_catalog c
        WHERE c.activo = true
          AND c.imagen_url IS NOT NULL
          AND right(c.imagen_url, length(storage.objects.name)) = storage.objects.name
      )
    )
  );