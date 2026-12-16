export interface DocumentTypeOption {
  id: number;
  name: string;
  field_type: string;
}

export type DocumentSubtypeCategory = 'visa' | 'license';
export interface DocumentSubtypeOption {
  id: number;
  category: DocumentSubtypeCategory;
  name: string;
}

export const getDocumentSubtypeOptions = (options: DocumentSubtypeOption[], category: DocumentSubtypeCategory): DocumentSubtypeOption[] =>
  options.filter(option => option.category === category);

export const updateSubtypeSelection = (current: string, previousName: string | null, savedName: string): string =>
  previousName === null ? current || savedName : current === previousName ? savedName : current;

export const isValidDocumentAttachment = (file: { type: string; size: number }): boolean =>
  ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type) && file.size > 0 && file.size <= 5 * 1024 * 1024;

export const isPdfDocumentAttachment = (file: { type: string } | null, path: string | null): boolean =>
  file ? file.type === 'application/pdf' : (path?.toLowerCase().endsWith('.pdf') ?? false);

export const getDocumentAttachmentPath = (staffId: number, id: string, type: string): string =>
  `${staffId}/${id}${type === 'application/pdf' ? '.pdf' : ''}`;

export const getDocumentImageColumns = (fieldType: string | undefined, imagePath: string | null) => ({
  document_image_path: fieldType === "Aerodrome Driver's Permit" ? null : imagePath,
  aerodrome_permit_image_path: fieldType === "Aerodrome Driver's Permit" ? imagePath : null
});

export const getDocumentImagePath = (record: { document_image_path?: string | null; aerodrome_permit_image_path?: string | null }): string | null =>
  record.document_image_path || record.aerodrome_permit_image_path || null;

export interface DocumentDetails {
  document_type: string;
  document_number?: string | null;
  passport_number?: string;
  passport_expiry_date?: string;
  visa_type?: string;
  visa_expiry_date?: string;
  national_id_expiry_date?: string;
  driving_license_type?: string;
  driving_license_expiry_date?: string;
  security_access_permit_expiry_date?: string;
  aerodrome_driving_permit_expiry_date?: string;
  aerodrome_permit_number?: string;
  medical_fitness_expiry_date?: string;
  other_expiry_date?: string;
}

export const getDocumentFieldType = (types: DocumentTypeOption[], name: string): string | undefined =>
  types.find(type => type.name === name)?.field_type;

export const getDocumentExpiryStatus = (expiryDate: string, today = new Date()) => {
  if (!expiryDate) return { status: 'unknown', color: '#999' };

  const expiry = new Date(expiryDate);
  const daysUntilExpiry = Math.floor((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (daysUntilExpiry < 0) return { status: 'Expired', color: '#e74c3c' };
  if (daysUntilExpiry <= 30) return { status: `Expires in ${daysUntilExpiry} days`, color: '#f39c12' };
  return { status: 'Valid', color: '#27ae60' };
};

export const getDocumentKeyDetails = (types: DocumentTypeOption[], record: DocumentDetails): string => {
  switch (getDocumentFieldType(types, record.document_type)) {
    case 'Passport': return record.passport_number || 'N/A';
    case 'Visa': return [record.visa_type, record.document_number].filter(Boolean).join(' - ') || 'N/A';
    case "Driver's License": return [record.driving_license_type, record.document_number].filter(Boolean).join(' - ') || 'N/A';
    case "Aerodrome Driver's Permit": return record.aerodrome_permit_number || 'N/A';
    default: return record.document_number || '-';
  }
};

export const getDocumentExpiryDate = (types: DocumentTypeOption[], record: DocumentDetails): string | undefined => {
  switch (getDocumentFieldType(types, record.document_type)) {
    case 'Passport': return record.passport_expiry_date;
    case 'Visa': return record.visa_expiry_date;
    case 'National ID / Iqama': return record.national_id_expiry_date;
    case "Driver's License": return record.driving_license_expiry_date;
    case 'Security Access Permit': return record.security_access_permit_expiry_date;
    case "Aerodrome Driver's Permit": return record.aerodrome_driving_permit_expiry_date;
    case 'Medical Fitness': return record.medical_fitness_expiry_date;
    default: return record.other_expiry_date;
  }
};
