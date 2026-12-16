ALTER TABLE public."02_admin_staff_6_disciplinary_records" ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public."02_admin_staff_6_disciplinary_records" TO authenticated;
GRANT SELECT ON public.user_roles TO authenticated;

DROP POLICY IF EXISTS "Users can view their own role for staff access" ON public.user_roles;
CREATE POLICY "Users can view their own role for staff access" ON public.user_roles
FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Administrators can view disciplinary records" ON public."02_admin_staff_6_disciplinary_records";
DROP POLICY IF EXISTS "Administrators can insert disciplinary records" ON public."02_admin_staff_6_disciplinary_records";
DROP POLICY IF EXISTS "Administrators can update disciplinary records" ON public."02_admin_staff_6_disciplinary_records";
DROP POLICY IF EXISTS "Administrators can delete disciplinary records" ON public."02_admin_staff_6_disciplinary_records";

CREATE POLICY "Administrators can view disciplinary records"
ON public."02_admin_staff_6_disciplinary_records" FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role_name IN ('administrator', 'system_admin')
));

CREATE POLICY "Administrators can insert disciplinary records"
ON public."02_admin_staff_6_disciplinary_records" FOR INSERT TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role_name IN ('administrator', 'system_admin')
));

CREATE POLICY "Administrators can update disciplinary records"
ON public."02_admin_staff_6_disciplinary_records" FOR UPDATE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role_name IN ('administrator', 'system_admin')
)) WITH CHECK (EXISTS (
  SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role_name IN ('administrator', 'system_admin')
));

CREATE POLICY "Administrators can delete disciplinary records"
ON public."02_admin_staff_6_disciplinary_records" FOR DELETE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role_name IN ('administrator', 'system_admin')
));
