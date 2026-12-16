ALTER TABLE public."02_admin_staff_3_permits"
	ADD COLUMN IF NOT EXISTS aerodrome_permit_number text,
	ADD COLUMN IF NOT EXISTS aerodrome_permit_image_path text;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('staff-permit-images', 'staff-permit-images', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated users can view staff permit images"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'staff-permit-images');

CREATE POLICY "Authenticated users can upload staff permit images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'staff-permit-images');

CREATE POLICY "Authenticated users can delete staff permit images"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'staff-permit-images');
