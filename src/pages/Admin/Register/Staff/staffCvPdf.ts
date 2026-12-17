import { jsPDF } from 'jspdf';
import { __createTable, __drawTable, type RowInput, type UserOptions } from 'jspdf-autotable';
import { applyFinalPageNumbers, setupVFHStandardPDF } from '../../../../utils/pdfReportHelper';
import type { StaffReportUser } from './staffRecordsPdf';

export interface StaffCvSection {
  title: string;
  records: { label: string; value: string }[][];
  subsections?: { title: string; records: { label: string; value: string }[][] }[];
  pageBreakBefore?: boolean;
  spaceBefore?: number;
}

export const createStaffCvPdf = (
  sections: StaffCvSection[],
  staff: { name: string; employeeNumber: string },
  logoBase64: string,
  currentUser: StaffReportUser
) => {
  const data = {
    departmentName: 'Virtual Fire House',
    departmentType: 'Staff Registration',
    reportTitle: `Detailed Information Report for: ${staff.name} | Employee Number: ${staff.employeeNumber}`,
    summaryText: 'Detailed Information Report',
    currentUser
  };
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const footerInset = { side: 18, bottom: 10 };
  const margin = 20;
  const { tableStartY, tableConfig } = setupVFHStandardPDF({ doc, data, logoBase64, footerInset, renderReportTitle: false, logoLayout: { width: 28, rightMargin: margin } });
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  const titleLines: string[] = doc.splitTextToSize(data.reportTitle, pageWidth - 2 * margin);
  const titleY = tableStartY - 12;
  const contentStartY = Math.max(tableStartY, titleY + (titleLines.length - 1) * 5 + 8);
  const drawTitle = () => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.text(titleLines, pageWidth / 2, titleY, { align: 'center', lineHeightFactor: 5 / (12 * 25.4 / 72) });
  };
  drawTitle();

  const pageBottom = doc.internal.pageSize.getHeight() - 36;
  const sectionGap = 10;
  let nextY = contentStartY;
  const decoratedPages = new Set<number>();
  const tableOptions: UserOptions = {
    ...tableConfig,
    margin: { ...tableConfig.margin, top: contentStartY, bottom: 36, left: margin, right: margin },
    didDrawPage: pageData => {
      const pageNumber = doc.getCurrentPageInfo().pageNumber;
      if (!decoratedPages.has(pageNumber)) {
        tableConfig.didDrawPage({ ...pageData, pageNumber });
        if (pageNumber > 1) drawTitle();
        decoratedPages.add(pageNumber);
      }
    },
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: 2.5,
      overflow: 'linebreak',
      valign: 'top',
      lineColor: [220, 225, 230],
      lineWidth: 0.15
    },
    columnStyles: {
      0: { cellWidth: 30 },
      1: { cellWidth: (pageWidth - 2 * margin) / 2 - 30 },
      2: { cellWidth: 30 },
      3: { cellWidth: (pageWidth - 2 * margin) / 2 - 30 }
    },
    rowPageBreak: 'avoid',
    pageBreak: 'avoid'
  };
  const newPage = () => {
    doc.addPage();
    nextY = contentStartY;
  };
  const drawRows = (body: RowInput[], headingCount = 0) => {
    const table = __createTable(doc, { ...tableOptions, startY: nextY, body });
    const height = table.body.reduce((total, row) => total + row.height, 0);
    const pageCapacity = pageBottom - contentStartY;
    if (height > pageCapacity && headingCount > 0 && body.length > headingCount) {
      const recordHeight = height - table.body.slice(0, headingCount).reduce((total, row) => total + row.height, 0);
      if (recordHeight <= pageCapacity) {
        drawRows(body.slice(0, headingCount));
        drawRows(body.slice(headingCount));
        return;
      }
    }
    if (height > pageCapacity) {
      if (nextY > contentStartY) newPage();
      table.settings.startY = nextY;
      table.settings.pageBreak = 'auto';
    }
    __drawTable(doc, table);
    if (table.finalY === undefined) throw new Error('Unable to determine staff report layout position.');
    nextY = table.finalY;
  };
  const headingRow = (title: string): RowInput => [{
    content: title || 'Untitled Section',
    colSpan: 4,
    styles: {
      fillColor: [35, 75, 110],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 10,
      cellPadding: { top: 2.5, right: 3, bottom: 2.5, left: 3 }
    }
  }];
  const emptyRow = (text: string): RowInput => [{
    content: text,
    colSpan: 4,
    styles: { fillColor: [248, 249, 251], textColor: [90, 90, 90], fontStyle: 'italic' }
  }];
  const subsectionRow = (title: string): RowInput => [{
    content: title,
    colSpan: 4,
    styles: { fillColor: [226, 232, 238], textColor: [35, 45, 55], fontStyle: 'bold', fontSize: 10 }
  }];

  sections.forEach((section, sectionIndex) => {
    if (sectionIndex > 0) {
      const gap = Math.max(sectionGap, section.spaceBefore ?? 0);
      if (section.pageBreakBefore || nextY + gap >= pageBottom) newPage();
      else nextY += gap;
    }
    const groups = section.subsections ?? [{ title: '', records: section.records }];
    groups.forEach((group, groupIndex) => {
      if (groupIndex > 0) {
        if (nextY + 5 >= pageBottom) newPage();
        else nextY += 5;
      }
      const headings: RowInput[] = [];
      if (groupIndex === 0) headings.push(headingRow(section.title));
      if (group.title) headings.push(subsectionRow(group.title));
      const records = group.records.filter(record => Array.isArray(record) && record.length > 0);
      if (records.length === 0) {
        drawRows([...headings, emptyRow('No records found')]);
        return;
      }
      records.forEach((record, recordIndex) => {
        const body: RowInput[] = recordIndex === 0 ? [...headings] : [];
        const fillColor: [number, number, number] = recordIndex % 2 === 0 ? [255, 255, 255] : [242, 246, 250];
        for (let index = 0; index < record.length; index += 2) {
          const separator = index === 0 ? { top: 0.45 } : {};
          const cells = [record[index], record[index + 1]].flatMap(field => [
            {
              content: field ? field.label.trim() || 'Details' : '',
              styles: {
                fillColor,
                fontStyle: 'bold' as const,
                lineWidth: { ...separator, right: 0.2 },
                lineColor: [205, 213, 221] as [number, number, number]
              }
            },
            {
              content: field ? field.value.trim() || 'N/A' : '',
              styles: {
                fillColor,
                lineWidth: separator,
                lineColor: [205, 213, 221] as [number, number, number]
              }
            }
          ]);
          body.push(cells);
        }
        drawRows(body, recordIndex === 0 ? headings.length : 0);
      });
    });
  });
  if (sections.length === 0) drawRows([emptyRow('No sections available')]);

  applyFinalPageNumbers(doc, data, footerInset);
  return doc;
};
