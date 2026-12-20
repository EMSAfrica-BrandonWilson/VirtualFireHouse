ALTER TABLE public."03_ecc_01_edob_01_entries"
  ADD COLUMN IF NOT EXISTS edob_entry_number bigint GENERATED ALWAYS AS IDENTITY;

CREATE UNIQUE INDEX IF NOT EXISTS edob_entries_entry_number_idx
  ON public."03_ecc_01_edob_01_entries" (edob_entry_number);

NOTIFY pgrst, 'reload schema';
