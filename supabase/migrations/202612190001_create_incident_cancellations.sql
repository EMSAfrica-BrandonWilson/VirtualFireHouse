CREATE TABLE IF NOT EXISTS public."03_ecc_03_05_Incident_Cancellations" (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  incident_number text NOT NULL,
  cancel_reason text NOT NULL,
  cancelled_at timestamptz NOT NULL DEFAULT now(),
  shift_on_duty text,
  call_taker_name text
);

ALTER TABLE public."03_ecc_03_05_Incident_Cancellations"
  ADD COLUMN IF NOT EXISTS call_taker_name text;

CREATE INDEX IF NOT EXISTS "idx_03_ecc_03_05_incident_number"
  ON public."03_ecc_03_05_Incident_Cancellations" (incident_number);

ALTER TABLE public."03_ecc_03_05_Incident_Cancellations" ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public."03_ecc_03_05_Incident_Cancellations" TO authenticated;

DROP POLICY IF EXISTS "Authenticated users can read incident cancellations" ON public."03_ecc_03_05_Incident_Cancellations";
CREATE POLICY "Authenticated users can read incident cancellations"
  ON public."03_ecc_03_05_Incident_Cancellations" FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated users can add incident cancellations" ON public."03_ecc_03_05_Incident_Cancellations";
CREATE POLICY "Authenticated users can add incident cancellations"
  ON public."03_ecc_03_05_Incident_Cancellations" FOR INSERT TO authenticated WITH CHECK (true);

NOTIFY pgrst, 'reload schema';
