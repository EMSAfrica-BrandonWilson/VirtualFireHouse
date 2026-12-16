-- Achievement records are managed by authenticated users on the staff registration page.
ALTER TABLE public."02_admin_staff_5_achievements" ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public."02_admin_staff_5_achievements" TO authenticated;

CREATE POLICY "Authenticated users can view achievement records"
ON public."02_admin_staff_5_achievements" FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Authenticated users can insert achievement records"
ON public."02_admin_staff_5_achievements" FOR INSERT TO authenticated
WITH CHECK (true);

CREATE POLICY "Authenticated users can update achievement records"
ON public."02_admin_staff_5_achievements" FOR UPDATE TO authenticated
USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users can delete achievement records"
ON public."02_admin_staff_5_achievements" FOR DELETE TO authenticated
USING (true);
