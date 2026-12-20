BEGIN;

LOCK TABLE public.emergency_incident_daily_counters IN SHARE ROW EXCLUSIVE MODE;

CREATE TABLE IF NOT EXISTS public.emergency_incident_monthly_counters (
  incident_month date PRIMARY KEY CHECK (extract(day FROM incident_month) = 1),
  last_number bigint NOT NULL CHECK (last_number > 0)
);

ALTER TABLE public.emergency_incident_monthly_counters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.emergency_incident_monthly_counters FROM PUBLIC, anon, authenticated;

INSERT INTO public.emergency_incident_monthly_counters AS counters (incident_month, last_number)
SELECT date_trunc('month', incident_date::timestamp)::date, max(number)
FROM (
  SELECT incident_date, last_number AS number FROM public.emergency_incident_daily_counters
  UNION ALL
  SELECT incident_date, daily_number FROM public.emergency_incident_number_reservations
  UNION ALL
  SELECT substring(incident_number FROM 1 FOR 10)::date, substring(incident_number FROM 21)::bigint
  FROM (
	SELECT incident_number FROM public."03_ecc_03_01_Incident_Call_Taking"
	UNION ALL
	SELECT incident_number FROM public."03_ecc_03_05_Incident_Cancellations"
	UNION ALL
	SELECT emergency_incident_number FROM public."03_ecc_01_edob_01_entries"
  ) existing
  WHERE incident_number ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2} [0-9]{4,}$'
) existing_numbers
GROUP BY date_trunc('month', incident_date::timestamp)::date
ON CONFLICT (incident_month) DO UPDATE SET last_number = greatest(counters.last_number, EXCLUDED.last_number);

CREATE OR REPLACE FUNCTION public.reject_daily_emergency_incident_allocation()
RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION 'Daily emergency incident allocation has been replaced by monthly allocation; retry the operation';
END;
$$;

REVOKE ALL ON FUNCTION public.reject_daily_emergency_incident_allocation() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS reject_daily_emergency_incident_allocation ON public.emergency_incident_daily_counters;
-- Reject any in-flight call still executing the old daily allocator after cutover.
CREATE TRIGGER reject_daily_emergency_incident_allocation
BEFORE INSERT OR UPDATE ON public.emergency_incident_daily_counters
FOR EACH ROW EXECUTE FUNCTION public.reject_daily_emergency_incident_allocation();

CREATE OR REPLACE FUNCTION public.allocate_emergency_incident_number(occurred_at timestamp without time zone)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE
  day date := occurred_at::date;
  month_start date := date_trunc('month', occurred_at)::date;
  seq bigint;
  candidate text;
BEGIN
  IF occurred_at IS NULL THEN
	RAISE EXCEPTION 'Incident date and time are required';
  END IF;
  LOOP
	INSERT INTO public.emergency_incident_monthly_counters AS counters (incident_month, last_number)
	VALUES (month_start, 1)
	ON CONFLICT (incident_month) DO UPDATE SET last_number = counters.last_number + 1
	RETURNING last_number INTO seq;

	candidate := to_char(occurred_at, 'YYYY-MM-DD HH24:MI:SS') || ' ' || lpad(seq::text, greatest(4, length(seq::text)), '0');
	IF NOT EXISTS (SELECT 1 FROM public."03_ecc_03_01_Incident_Call_Taking" WHERE incident_number = candidate)
	   AND NOT EXISTS (SELECT 1 FROM public."03_ecc_03_05_Incident_Cancellations" WHERE incident_number = candidate) THEN
	  INSERT INTO public.emergency_incident_number_reservations (incident_number, incident_date, daily_number)
	  VALUES (candidate, day, seq);
	  RETURN candidate;
	END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.allocate_emergency_incident_number(timestamp without time zone) FROM PUBLIC, anon, authenticated;

COMMIT;
