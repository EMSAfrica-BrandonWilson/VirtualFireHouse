CREATE TABLE IF NOT EXISTS public.duty_roster_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  roster_date date NOT NULL,
  shift_name text NOT NULL CHECK (btrim(shift_name) <> '' AND shift_name <> 'All Shifts'),
  station_name text NOT NULL CHECK (btrim(station_name) <> '' AND station_name <> 'All Stations'),
  vehicle text NOT NULL CHECK (btrim(vehicle) <> ''),
  officer text NOT NULL DEFAULT '',
  driver text NOT NULL DEFAULT '',
  crew1 text NOT NULL DEFAULT '',
  crew2 text NOT NULL DEFAULT '',
  daily_duty text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS duty_roster_assignments_date_shift_vehicle_idx
  ON public.duty_roster_assignments (roster_date, lower(btrim(shift_name)), lower(btrim(vehicle)));

CREATE INDEX IF NOT EXISTS duty_roster_assignments_date_idx
  ON public.duty_roster_assignments (roster_date);

CREATE OR REPLACE FUNCTION public.set_duty_roster_assignment_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS duty_roster_assignment_updated_at ON public.duty_roster_assignments;
CREATE TRIGGER duty_roster_assignment_updated_at
  BEFORE UPDATE ON public.duty_roster_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_duty_roster_assignment_updated_at();

ALTER TABLE public.duty_roster_assignments ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.duty_roster_assignments TO authenticated;

DROP POLICY IF EXISTS "Authenticated users can read duty roster assignments" ON public.duty_roster_assignments;
CREATE POLICY "Authenticated users can read duty roster assignments"
  ON public.duty_roster_assignments FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated users can add duty roster assignments" ON public.duty_roster_assignments;
CREATE POLICY "Authenticated users can add duty roster assignments"
  ON public.duty_roster_assignments FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated users can update duty roster assignments" ON public.duty_roster_assignments;
CREATE POLICY "Authenticated users can update duty roster assignments"
  ON public.duty_roster_assignments FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated users can delete duty roster assignments" ON public.duty_roster_assignments;
CREATE POLICY "Authenticated users can delete duty roster assignments"
  ON public.duty_roster_assignments FOR DELETE TO authenticated USING (true);

COMMENT ON TABLE public.duty_roster_assignments IS 'Shared daily vehicle and staff duty roster assignments';
NOTIFY pgrst, 'reload schema';
