CREATE TABLE IF NOT EXISTS public.edob_report_names (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_edob_report_names_name
  ON public.edob_report_names (LOWER(name));

INSERT INTO public.edob_report_names (id, name)
VALUES
  ('daily-brief', 'eDOB Daily Brief Report'),
  ('emergency-incidents', 'eDOB Emergency Incident Reports')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.edob_report_names ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated users to read eDOB report names"
  ON public.edob_report_names;
CREATE POLICY "Allow authenticated users to read eDOB report names"
  ON public.edob_report_names
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow authenticated users to add eDOB report names"
  ON public.edob_report_names;
CREATE POLICY "Allow authenticated users to add eDOB report names"
  ON public.edob_report_names
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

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

COMMENT ON TABLE public.edob_report_names IS 'User-managed report names used to group eDOB report recipients';
