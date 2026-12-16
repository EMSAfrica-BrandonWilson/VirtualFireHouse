ALTER TABLE public."02_admin_staff_3_permits"
	ADD COLUMN IF NOT EXISTS document_number text,
	ADD COLUMN IF NOT EXISTS document_image_path text;
