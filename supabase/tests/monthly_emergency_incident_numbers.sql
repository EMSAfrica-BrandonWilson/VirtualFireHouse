BEGIN;

DO $$
DECLARE
  first_number text;
  same_day_number text;
  next_day_number text;
  next_month_number text;
  next_year_number text;
  wide_number text;
BEGIN
  IF EXISTS (SELECT 1 FROM public.emergency_incident_monthly_counters WHERE incident_month BETWEEN '2499-11-01' AND '2500-01-01') THEN
	RAISE EXCEPTION 'Test months are already in use';
  END IF;

  first_number := public.allocate_emergency_incident_number('2499-11-29 12:40:05');
  same_day_number := public.allocate_emergency_incident_number('2499-11-29 12:40:05');
  next_day_number := public.allocate_emergency_incident_number('2499-11-30 00:00:00');
  next_month_number := public.allocate_emergency_incident_number('2499-12-01 00:00:00');
  next_year_number := public.allocate_emergency_incident_number('2500-01-01 00:00:00');

  IF first_number <> '2499-11-29 12:40:05 0001'
	 OR same_day_number <> '2499-11-29 12:40:05 0002'
	 OR next_day_number <> '2499-11-30 00:00:00 0003'
	 OR next_month_number <> '2499-12-01 00:00:00 0001'
	 OR next_year_number <> '2500-01-01 00:00:00 0001' THEN
	RAISE EXCEPTION 'Monthly sequence allocation or reset failed';
  END IF;

  UPDATE public.emergency_incident_monthly_counters SET last_number = 9999 WHERE incident_month = '2499-11-01';
  wide_number := public.allocate_emergency_incident_number('2499-11-30 00:00:00');
  IF wide_number <> '2499-11-30 00:00:00 10000' THEN
	RAISE EXCEPTION 'Sequence numbers above 9999 must not be truncated';
  END IF;
END;
$$;

CREATE TEMPORARY TABLE monthly_trigger_test (
  incident_type text,
  incident_date date,
  incident_time time,
  created_at timestamptz NOT NULL DEFAULT now(),
  emergency_incident_number text
);
CREATE TRIGGER test_assign_number BEFORE INSERT OR UPDATE ON monthly_trigger_test
FOR EACH ROW EXECUTE FUNCTION public.assign_edob_emergency_incident_number();
DO $$
DECLARE
  allocated text;
  manual_number text;
  emergency_number text;
  routine_number text;
BEGIN
  INSERT INTO monthly_trigger_test (incident_type, incident_date, incident_time)
	VALUES ('Emergency', '2499-12-02', '12:40:05') RETURNING emergency_incident_number INTO allocated;
  IF allocated <> '2499-12-02 12:40:05 0002' THEN
	RAISE EXCEPTION 'eDOB trigger did not share the monthly counter';
  END IF;
  INSERT INTO monthly_trigger_test (incident_type, incident_date, incident_time)
	VALUES ('Routine', '2499-12-02', '12:40:05') RETURNING emergency_incident_number INTO routine_number;
  IF routine_number IS NOT NULL THEN
	RAISE EXCEPTION 'Routine entries must not receive emergency incident numbers';
  END IF;
  BEGIN
	UPDATE monthly_trigger_test SET emergency_incident_number = 'different' WHERE emergency_incident_number = allocated;
	RAISE EXCEPTION 'An assigned incident number was changed';
  EXCEPTION WHEN raise_exception THEN
	IF SQLERRM <> 'An assigned emergency incident number and its date and time cannot be changed' THEN RAISE; END IF;
  END;
  manual_number := public.reserve_manual_emergency_incident_number();
  INSERT INTO monthly_trigger_test (incident_type, incident_date, incident_time)
	VALUES ('Emergency', substring(manual_number FROM 1 FOR 10)::date, substring(manual_number FROM 12 FOR 8)::time)
	RETURNING emergency_incident_number INTO emergency_number;
  IF substring(emergency_number FROM 21)::bigint <> substring(manual_number FROM 21)::bigint + 1 THEN
	RAISE EXCEPTION 'Manual and eDOB allocations do not share the monthly counter';
  END IF;
END;
$$;

SET LOCAL ROLE authenticated;
SELECT public.reserve_manual_emergency_incident_number() IS NOT NULL AS authenticated_allocation_succeeded;
RESET ROLE;

ROLLBACK;
