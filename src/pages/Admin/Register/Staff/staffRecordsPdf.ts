import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import { applyFinalPageNumbers, cleanupTrailingBlankPages, setupVFHStandardPDF } from '../../../../utils/pdfReportHelper';

export interface StaffReportUser {
  profile: { display_name?: string | null; full_name?: string | null; first_name?: string | null; last_name?: string | null } | null;
}

export const createStaffRecordsPdf = (options: {
  title: string;
  summary: string;
  staff: { name: string; employeeNumber: string };
  logoBase64: string;
  currentUser: StaffReportUser;
  columns: string[];
  rows: string[][];
  orientation?: 'portrait' | 'landscape';
}) => {
  const data = {
    departmentName: 'Virtual Fire House',
    departmentType: 'Staff Registration',
    reportTitle: options.title,
    summaryText: options.summary,
    currentUser: options.currentUser
  };
  const doc = new jsPDF({ orientation: options.orientation || 'portrait', unit: 'mm', format: 'a4' });
  const footerInset = { side: 18, bottom: 25 };
  const margin = 20;
  const { tableStartY, tableConfig } = setupVFHStandardPDF({ doc, data, logoBase64: options.logoBase64, footerInset });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const staffLine = `Staff: ${options.staff.name} | Employee Number: ${options.staff.employeeNumber}`;
  const lines = doc.splitTextToSize(staffLine, doc.internal.pageSize.getWidth() - 2 * margin);
  doc.text(lines, margin, tableStartY);
  autoTable(doc, {
    ...tableConfig,
    startY: tableStartY + lines.length * 5 + 3,
    margin: { ...tableConfig.margin, top: tableStartY, bottom: 51, left: margin, right: margin },
    head: [options.columns],
    body: options.rows
  });
  cleanupTrailingBlankPages(doc);
  applyFinalPageNumbers(doc, data, footerInset);
  return doc;
};
