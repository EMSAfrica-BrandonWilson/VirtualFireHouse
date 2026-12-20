BEGIN;

DO $$
DECLARE
  daily jsonb;
  monthly jsonb;
  with_failure jsonb;
BEGIN
  SELECT jsonb_agg(jsonb_build_object('id', item, 'label', item, 'checked', true, 'reason', NULL)) INTO daily
  FROM unnest(ARRAY['door_operation', 'opener_release', 'tracks_hardware', 'safety_sensors', 'manual_override', 'door_seals', 'backup_power', 'warning_alarms', 'door_locks', 'document_checks']) item;
  SELECT daily || jsonb_agg(jsonb_build_object('id', item, 'label', item, 'checked', true, 'reason', NULL)) INTO monthly
  FROM unnest(ARRAY['lubrication', 'mounting_bolts', 'balance_springs', 'clean_tracks', 'electrical_controls', 'professional_inspection']) item;
  IF NOT public.valid_appliance_bay_door_results('daily', daily) OR NOT public.valid_appliance_bay_door_results('monthly', monthly) THEN
	RAISE EXCEPTION 'Complete daily or monthly checklist was rejected';
  END IF;
  IF public.valid_appliance_bay_door_results('monthly', daily) OR public.valid_appliance_bay_door_results('daily', monthly) THEN
	RAISE EXCEPTION 'Incorrect check set was accepted';
  END IF;
  with_failure := jsonb_set(jsonb_set(daily, '{0,checked}', 'false'), '{0,reason}', to_jsonb('  '::text));
  IF public.valid_appliance_bay_door_results('daily', with_failure) THEN
	RAISE EXCEPTION 'Unchecked item with blank reason was accepted';
  END IF;
  with_failure := jsonb_set(with_failure, '{0,reason}', to_jsonb('Obstruction'::text));
  IF NOT public.valid_appliance_bay_door_results('daily', with_failure) THEN
	RAISE EXCEPTION 'Unchecked item with a reason was rejected';
  END IF;
  IF public.valid_appliance_bay_door_results('daily', jsonb_set(daily, '{0,id}', to_jsonb('opener_release'::text))) THEN
	RAISE EXCEPTION 'Duplicate check IDs were accepted';
  END IF;
  IF has_table_privilege('anon', 'public.appliance_bay_door_checklists', 'INSERT')
	 OR has_column_privilege('authenticated', 'public.appliance_bay_door_checklists', 'completed_at', 'INSERT')
	 OR NOT has_column_privilege('authenticated', 'public.appliance_bay_door_checklists', 'results', 'INSERT') THEN
	RAISE EXCEPTION 'Checklist insert permissions are incorrect';
  END IF;
END;
$$;

CREATE TEMPORARY TABLE bay_door_test_context AS
SELECT (SELECT id FROM public."02_admin_register_fd3_stations" LIMIT 1) AS station_id,
       (SELECT staff_id FROM public."02_admin_staff_1_registration" LIMIT 1) AS staff_id,
       (SELECT id FROM auth.users LIMIT 1) AS user_id;
GRANT SELECT ON bay_door_test_context TO authenticated;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM bay_door_test_context WHERE station_id IS NULL OR staff_id IS NULL OR user_id IS NULL) THEN
    RAISE EXCEPTION 'A station, staff member, and user are required for the transactional save test';
  END IF;
  PERFORM set_config('request.jwt.claim.sub', (SELECT user_id::text FROM bay_door_test_context), true);
END;
$$;
SET LOCAL ROLE authenticated;
DO $$
DECLARE
  daily jsonb;
  saved_at timestamptz;
BEGIN
  SELECT jsonb_agg(jsonb_build_object('id', item, 'label', item, 'checked', true, 'reason', NULL)) INTO daily
  FROM unnest(ARRAY['door_operation', 'opener_release', 'tracks_hardware', 'safety_sensors', 'manual_override', 'door_seals', 'backup_power', 'warning_alarms', 'door_locks', 'document_checks']) item;
  INSERT INTO public.appliance_bay_door_checklists (check_type, station_id, station_name, completed_by_staff_id, completed_by_name, results)
    SELECT 'daily', station_id, 'Test station', staff_id, 'Test staff', daily FROM bay_door_test_context
    RETURNING completed_at INTO saved_at;
  IF saved_at IS NULL THEN RAISE EXCEPTION 'Completion timestamp was not recorded'; END IF;
END;
$$;
RESET ROLE;
