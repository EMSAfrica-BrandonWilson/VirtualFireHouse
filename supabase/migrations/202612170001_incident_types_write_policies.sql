-- Allow signed-in users to add, edit and delete eDOB incident types.
-- Without these policies, row level security makes updates and deletes silently change no rows.
DROP POLICY IF EXISTS "Enable insert access for authenticated users" ON "public"."03_ecc_01_edob_02_incident_types";
DROP POLICY IF EXISTS "Enable update access for authenticated users" ON "public"."03_ecc_01_edob_02_incident_types";
DROP POLICY IF EXISTS "Enable delete access for authenticated users" ON "public"."03_ecc_01_edob_02_incident_types";

CREATE POLICY "Enable insert access for authenticated users"
ON "public"."03_ecc_01_edob_02_incident_types"
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Enable update access for authenticated users"
ON "public"."03_ecc_01_edob_02_incident_types"
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Enable delete access for authenticated users"
ON "public"."03_ecc_01_edob_02_incident_types"
FOR DELETE
TO authenticated
USING (true);
