ALTER TABLE public."02_admin_staff_5_achievements"
  ADD COLUMN IF NOT EXISTS document_attachment_path text;

ALTER TABLE public."02_admin_staff_6_disciplinary_records"
  ADD COLUMN IF NOT EXISTS document_attachment_path text;

ALTER TABLE public."02_admin_staff_7_emergency_contacts"
  ADD COLUMN IF NOT EXISTS document_attachment_path text;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('staff-disciplinary-documents', 'staff-disciplinary-documents', false, 5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

CREATE POLICY "Administrators can read disciplinary attachments" ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'staff-disciplinary-documents' AND EXISTS (
  SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role_name IN ('administrator', 'system_admin')
));

CREATE POLICY "Administrators can upload disciplinary attachments" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'staff-disciplinary-documents' AND EXISTS (
  SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role_name IN ('administrator', 'system_admin')
));

CREATE POLICY "Administrators can delete disciplinary attachments" ON storage.objects
FOR DELETE TO authenticated
USING (bucket_id = 'staff-disciplinary-documents' AND EXISTS (
  SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role_name IN ('administrator', 'system_admin')
));
