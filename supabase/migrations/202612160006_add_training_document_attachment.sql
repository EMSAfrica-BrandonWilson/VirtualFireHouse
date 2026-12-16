ALTER TABLE public."02_admin_staff_4_certification"
  ADD COLUMN IF NOT EXISTS document_attachment_path text;
