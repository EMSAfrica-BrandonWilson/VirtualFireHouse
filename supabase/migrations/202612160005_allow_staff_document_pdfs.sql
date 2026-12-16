UPDATE storage.buckets
SET allowed_mime_types = array_append(allowed_mime_types, 'application/pdf')
WHERE id = 'staff-permit-images'
  AND allowed_mime_types IS NOT NULL
  AND NOT ('application/pdf' = ANY(allowed_mime_types));
