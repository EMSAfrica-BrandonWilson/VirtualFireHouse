CREATE TABLE IF NOT EXISTS public.emergency_incident_daily_counters (
  incident_date date PRIMARY KEY,
  last_number bigint NOT NULL CHECK (last_number > 0)
);

CREATE TABLE IF NOT EXISTS public.emergency_incident_number_reservations (
  incident_number text PRIMARY KEY,
  incident_date date NOT NULL,
  daily_number bigint NOT NULL CHECK (daily_number > 0),
  UNIQUE (incident_date, daily_number)
);

ALTER TABLE public.emergency_incident_daily_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_incident_number_reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.emergency_incident_daily_counters FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.emergency_incident_number_reservations FROM PUBLIC, anon, authenticated;

INSERT INTO public.emergency_incident_daily_counters AS counters (incident_date, last_number)
SELECT substring(incident_number FROM 1 FOR 10)::date, max(substring(incident_number FROM 21)::bigint)
FROM (
  SELECT incident_number FROM public."03_ecc_03_01_Incident_Call_Taking"
  UNION ALL
  SELECT incident_number FROM public."03_ecc_03_05_Incident_Cancellations"
) existing
WHERE incident_number ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2} [0-9]{4,}$'
GROUP BY substring(incident_number FROM 1 FOR 10)::date
ON CONFLICT (incident_date) DO UPDATE SET last_number = greatest(counters.last_number, EXCLUDED.last_number);

CREATE OR REPLACE FUNCTION public.allocate_emergency_incident_number(occurred_at timestamp without time zone)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE
  day date := occurred_at::date;
  seq bigint;
  candidate text;
BEGIN
  IF occurred_at IS NULL THEN
	RAISE EXCEPTION 'Incident date and time are required';
  END IF;
  LOOP
	INSERT INTO public.emergency_incident_daily_counters AS counters (incident_date, last_number)
	VALUES (day, 1)
	ON CONFLICT (incident_date) DO UPDATE SET last_number = counters.last_number + 1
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

CREATE OR REPLACE FUNCTION public.reserve_manual_emergency_incident_number()
RETURNS text
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
  SELECT public.allocate_emergency_incident_number(date_trunc('second', clock_timestamp() AT TIME ZONE 'Asia/Riyadh'));
$$;
REVOKE ALL ON FUNCTION public.reserve_manual_emergency_incident_number() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reserve_manual_emergency_incident_number() TO authenticated;

ALTER TABLE public."03_ecc_01_edob_01_entries" ADD COLUMN IF NOT EXISTS emergency_incident_number text;

CREATE OR REPLACE FUNCTION public.assign_edob_emergency_incident_number()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE
  is_emergency boolean;
  occurred_at timestamp without time zone;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.emergency_incident_number IS NOT NULL THEN
	IF NEW.emergency_incident_number IS DISTINCT FROM OLD.emergency_incident_number
	   OR NEW.incident_date IS DISTINCT FROM OLD.incident_date
	   OR NEW.incident_time IS DISTINCT FROM OLD.incident_time
	   OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
	  RAISE EXCEPTION 'An assigned emergency incident number and its date and time cannot be changed';
	END IF;
	RETURN NEW;
  END IF;
  IF NEW.emergency_incident_number IS NOT NULL THEN
	RAISE EXCEPTION 'Emergency incident numbers are assigned automatically';
  END IF;
  SELECT lower(trim(coalesce(NEW.incident_type, ''))) ~ '^emergenc(y|ies)([[:space:]]+incidents?)?$'
	OR EXISTS (
	  SELECT 1 FROM public."03_ecc_01_edob_02_incident_types" t
	  WHERE (lower(trim(t.name)) = lower(trim(NEW.incident_type))
		  OR lower(trim(t.display_name)) = lower(trim(NEW.incident_type)))
		AND lower(trim(coalesce(t.incident_types, ''))) ~ '^emergenc(y|ies)([[:space:]]+incidents?)?$'
	) INTO is_emergency;
  IF is_emergency THEN
	occurred_at := coalesce(NEW.incident_date, (NEW.created_at AT TIME ZONE 'Asia/Riyadh')::date)
				 + coalesce(NEW.incident_time, (NEW.created_at AT TIME ZONE 'Asia/Riyadh')::time);
	NEW.emergency_incident_number := public.allocate_emergency_incident_number(date_trunc('second', occurred_at));
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.assign_edob_emergency_incident_number() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS assign_edob_emergency_incident_number ON public."03_ecc_01_edob_01_entries";
CREATE TRIGGER assign_edob_emergency_incident_number
BEFORE INSERT OR UPDATE ON public."03_ecc_01_edob_01_entries"
FOR EACH ROW EXECUTE FUNCTION public.assign_edob_emergency_incident_number();

DO $$
DECLARE entry record;
BEGIN
  FOR entry IN
	SELECT e.id FROM public."03_ecc_01_edob_01_entries" e
	WHERE e.emergency_incident_number IS NULL
	  AND (lower(trim(coalesce(e.incident_type, ''))) ~ '^emergenc(y|ies)([[:space:]]+incidents?)?$'
		OR EXISTS (SELECT 1 FROM public."03_ecc_01_edob_02_incident_types" t
		  WHERE (lower(trim(t.name)) = lower(trim(e.incident_type)) OR lower(trim(t.display_name)) = lower(trim(e.incident_type)))
			AND lower(trim(coalesce(t.incident_types, ''))) ~ '^emergenc(y|ies)([[:space:]]+incidents?)?$'))
	ORDER BY coalesce(e.incident_date, (e.created_at AT TIME ZONE 'Asia/Riyadh')::date),
			 coalesce(e.incident_time, (e.created_at AT TIME ZONE 'Asia/Riyadh')::time), e.edob_entry_number
  LOOP
	UPDATE public."03_ecc_01_edob_01_entries" SET incident_type = incident_type WHERE id = entry.id;
  END LOOP;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS edob_emergency_incident_number_idx
  ON public."03_ecc_01_edob_01_entries" (emergency_incident_number)
  WHERE emergency_incident_number IS NOT NULL;

NOTIFY pgrst, 'reload schema';
