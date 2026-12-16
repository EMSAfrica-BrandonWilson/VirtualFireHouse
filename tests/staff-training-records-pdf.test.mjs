import test from 'node:test';
import assert from 'node:assert/strict';
import pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import { createTrainingRecordsPdf } from '../src/pages/Admin/Register/Staff/trainingRecordsPdf.ts';

const staff = { name: 'Test Person', employeeNumber: 'E-123' };

async function pdfPages(doc) {
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(doc.output('arraybuffer')), useSystemFonts: true }).promise;
  const pages = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(content.items.map(item => item.str).join(' '));
  }
  await pdf.destroy();
  return pages;
}

test('training PDF contains staff details, all record fields, and count', async () => {
  const records = [
    { course_name: 'Fire Safety', training_provider: 'Training Centre', start_date: '2025-01-03', end_date: '2025-01-05', certification_obtained: 'Level 1', certificate_number: 'CERT-42' },
    { course_name: 'First Aid', training_provider: null, start_date: null, end_date: null, certification_obtained: null, certificate_number: null }
  ];
  const doc = createTrainingRecordsPdf(records, staff, '', { profile: null });
  assert.ok(doc.internal.pageSize.getWidth() > doc.internal.pageSize.getHeight());
  const pages = await pdfPages(doc);
  assert.equal(pages.length, 1);
  for (const value of ['Staff Training Records', 'Test Person', 'E-123', 'Fire Safety', 'Training Centre', '2025-01-03', '2025-01-05', 'Level 1', 'CERT-42', 'First Aid', 'N/A', 'Total Training Records: 2']) {
    assert.ok(pages[0].includes(value), `Missing PDF content: ${value}`);
  }
});

test('multi-page training PDF includes every record and page numbering', async () => {
  const records = Array.from({ length: 100 }, (_, index) => ({
    course_name: `Course-${index + 1}`,
    training_provider: null,
    start_date: null,
    end_date: null,
    certification_obtained: null,
    certificate_number: null
  }));
  const pages = await pdfPages(createTrainingRecordsPdf(records, staff, '', { profile: null }));
  assert.ok(pages.length > 1);
  records.forEach((record, index) => {
    assert.ok(pages.some(page => new RegExp(`Course-${index + 1}(?![0-9])`).test(page)), `Missing ${record.course_name}`);
  });
  pages.forEach((page, index) => {
    assert.ok(page.includes('Staff Training Records'));
    assert.ok(page.includes(`Page ${index + 1} of ${pages.length}`));
    assert.ok(page.includes('Total Training Records: 100'));
  });
});
