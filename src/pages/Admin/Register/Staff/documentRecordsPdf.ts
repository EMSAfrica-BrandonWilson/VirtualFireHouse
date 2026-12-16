import { getDocumentExpiryDate, getDocumentKeyDetails, getDocumentExpiryStatus } from './documentTypeDetails';
import type { DocumentDetails, DocumentTypeOption } from './documentTypeDetails';
import { createStaffRecordsPdf } from './staffRecordsPdf';
import type { StaffReportUser } from './staffRecordsPdf';

export const createDocumentRecordsPdf = (
  records: DocumentDetails[],
  documentTypes: DocumentTypeOption[],
  staff: { name: string; employeeNumber: string },
  logoBase64: string,
  currentUser: StaffReportUser
) => createStaffRecordsPdf({
  title: 'Staff Document Records',
  summary: `Total Documents: ${records.length}`,
  staff,
  logoBase64,
  currentUser,
  columns: ['Document Type', 'Key Details', 'Expiry Date', 'Status'],
  rows: records.map(record => {
    const expiry = getDocumentExpiryDate(documentTypes, record);
    return [
      record.document_type || '-',
      getDocumentKeyDetails(documentTypes, record),
      expiry ? new Date(expiry).toLocaleDateString() : 'N/A',
      getDocumentExpiryStatus(expiry || '').status
    ];
  })
});
