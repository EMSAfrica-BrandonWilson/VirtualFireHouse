DROP POLICY IF EXISTS "Allow authenticated users to update eDOB report names"
  ON public.edob_report_names;
CREATE POLICY "Allow authenticated users to update eDOB report names"
  ON public.edob_report_names
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow authenticated users to delete eDOB report names"
  ON public.edob_report_names;
CREATE POLICY "Allow authenticated users to delete eDOB report names"
  ON public.edob_report_names
  FOR DELETE
  TO authenticated
  USING (true);
