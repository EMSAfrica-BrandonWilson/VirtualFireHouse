BEGIN;

CREATE OR REPLACE FUNCTION public.valid_appliance_bay_door_results(check_type text, results jsonb)
RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog, public
AS $$
DECLARE
  expected text[] := ARRAY['door_operation', 'opener_release', 'tracks_hardware', 'safety_sensors', 'manual_override', 'door_seals', 'backup_power', 'warning_alarms', 'door_locks', 'document_checks'];
  result jsonb;
  seen text[] := ARRAY[]::text[];
  item_id text;
BEGIN
  IF check_type = 'monthly' THEN
	expected := expected || ARRAY['lubrication', 'mounting_bolts', 'balance_springs', 'clean_tracks', 'electrical_controls', 'professional_inspection'];
  ELSIF check_type <> 'daily' OR check_type IS NULL THEN
	RETURN false;
  END IF;
  IF results IS NULL OR jsonb_typeof(results) <> 'array' OR jsonb_array_length(results) <> cardinality(expected) THEN
	RETURN false;
  END IF;
  FOR result IN SELECT value FROM jsonb_array_elements(results) LOOP
	item_id := result ->> 'id';
	IF jsonb_typeof(result) <> 'object' OR item_id IS NULL OR NOT item_id = ANY(expected) OR item_id = ANY(seen)
	   OR jsonb_typeof(result -> 'checked') IS DISTINCT FROM 'boolean'
	   OR jsonb_typeof(result -> 'label') IS DISTINCT FROM 'string' OR btrim(result ->> 'label') = '' THEN
	  RETURN false;
	END IF;
	IF (result ->> 'checked')::boolean = false AND
	   (jsonb_typeof(result -> 'reason') IS DISTINCT FROM 'string' OR btrim(result ->> 'reason') = '') THEN
	  RETURN false;
	END IF;
	seen := array_append(seen, item_id);
  END LOOP;
  RETURN true;
END;
$$;

CREATE TABLE public.appliance_bay_door_checklists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  check_type text NOT NULL CHECK (check_type IN ('daily', 'monthly')),
  station_id integer NOT NULL REFERENCES public."02_admin_register_fd3_stations"(id),
  station_name text NOT NULL CHECK (btrim(station_name) <> ''),
  completed_by_staff_id integer NOT NULL REFERENCES public."02_admin_staff_1_registration"(staff_id),
  completed_by_name text NOT NULL CHECK (btrim(completed_by_name) <> ''),
  completed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
  results jsonb NOT NULL,
  CHECK (public.valid_appliance_bay_door_results(check_type, results))
);

ALTER TABLE public.appliance_bay_door_checklists ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.appliance_bay_door_checklists FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.appliance_bay_door_checklists TO authenticated;
GRANT INSERT (check_type, station_id, station_name, completed_by_staff_id, completed_by_name, results) ON public.appliance_bay_door_checklists TO authenticated;
CREATE POLICY "Authenticated users can view bay door checklists" ON public.appliance_bay_door_checklists FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can create bay door checklists" ON public.appliance_bay_door_checklists FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());

NOTIFY pgrst, 'reload schema';
COMMIT;
