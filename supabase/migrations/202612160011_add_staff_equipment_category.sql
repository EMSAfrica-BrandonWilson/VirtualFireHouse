ALTER TABLE public.staff_equipment_options
  DROP CONSTRAINT staff_equipment_options_item_type_check;

ALTER TABLE public.staff_equipment_options
  ADD CONSTRAINT staff_equipment_options_item_type_check
  CHECK (item_type IN ('uniform', 'ppe', 'equipment'));
