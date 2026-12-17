import { createStaffRecordsPdf } from './staffRecordsPdf';
import type { StaffReportUser } from './staffRecordsPdf';

export interface EquipmentIssueReportRow {
  itemName: string;
  category: string;
  issued: string;
  condition: string | null;
  size: string | null;
  quantity: number | null;
  comments: string | null;
}

export const createEquipmentIssuedPdf = (
  records: EquipmentIssueReportRow[],
  staff: { name: string; employeeNumber: string },
  logoBase64: string,
  currentUser: StaffReportUser
) => createStaffRecordsPdf({
  title: 'Staff Equipment Issued',
  summary: `Total Issue Records: ${records.length}`,
  staff,
  logoBase64,
  currentUser,
  orientation: 'landscape',
  columns: ['Item', 'Category', 'Issued', 'Condition', 'Size', 'Quantity', 'Comments / Description'],
  rows: records.map(record => [
    record.itemName,
    record.category,
    record.issued || 'N/A',
    record.condition || 'N/A',
    record.size || 'N/A',
    record.quantity == null ? 'N/A' : String(record.quantity),
    record.comments || 'N/A'
  ])
});
