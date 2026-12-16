import test from 'node:test';
import assert from 'node:assert/strict';
import pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import { achievementReport, disciplinaryReport, emergencyContactReport } from '../src/pages/Admin/Register/Staff/staffAdditionalReports.ts';
import { createStaffRecordsPdf } from '../src/pages/Admin/Register/Staff/staffRecordsPdf.ts';

const reports = [
  ['Achievements', achievementReport, { achievement_type: 'Award', achievement_date: '2025-01-02', description: 'Outstanding work', recognition_details: 'Awarded by department' }, ['Award', 'Outstanding work', 'Awarded by department']],
  ['Disciplinary', disciplinaryReport, { incident_date: '2025-02-01', incident_type: 'Warning', description: 'Incident details', action_taken: 'Corrective training', resolution_status: 'Resolved' }, ['2025-02-01', 'Warning', 'Incident details', 'Corrective training', 'Resolved']],
  ['Contacts', emergencyContactReport, { contact_name: 'Sample Contact', relationship: 'Parent', phone_number: '12345', email: 'sample@example.test' }, ['Sample Contact', 'Parent', '12345', 'sample@example.test']]
];

test('all three reports contain complete rows and standardized multi-page output', async () => {
  for (const [title, map, record, values] of reports) {
    const { columns, rows } = map(Array.from({ length: 100 }, () => record));
    assert.equal(rows.length, 100);
    rows.forEach((row, index) => { row[0] += ` Row-${index + 1}`; });
    const doc = createStaffRecordsPdf({ title, summary: 'Total Records: 100', staff: { name: 'Test Person', employeeNumber: 'E-1' }, logoBase64: '', currentUser: { profile: null }, columns, rows, orientation: 'landscape' });
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(doc.output('arraybuffer')), useSystemFonts: true }).promise;
    assert.ok(pdf.numPages > 1, title);
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const text = (await page.getTextContent()).items.map(item => item.str).join(' ');
      pages.push(text);
      for (const value of [title, 'Total Records: 100', `Page ${i} of ${pdf.numPages}`]) assert.ok(text.includes(value), `${title}: missing ${value}`);
      if (i === 1) for (const value of ['Test Person', 'E-1', ...values]) assert.ok(text.includes(value), `${title}: missing ${value}`);
    }
    for (let i = 1; i <= 100; i++) assert.ok(pages.some(page => new RegExp(`Row-${i}(?![0-9])`).test(page)), `${title}: missing row ${i}`);
    await pdf.destroy();
  }
});

test('missing record values are represented explicitly', () => {
  assert.deepEqual(emergencyContactReport([{ contact_name: null, relationship: null, phone_number: null, email: null }]).rows[0], ['N/A', 'N/A', 'N/A', 'N/A']);
});
