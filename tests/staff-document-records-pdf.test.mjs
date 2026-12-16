import test from 'node:test';
import assert from 'node:assert/strict';
import pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import { createDocumentRecordsPdf } from '../src/pages/Admin/Register/Staff/documentRecordsPdf.ts';
import { getDocumentExpiryStatus } from '../src/pages/Admin/Register/Staff/documentTypeDetails.ts';

const types = [
  { id: 1, name: 'Renamed passport', field_type: 'Passport' },
  { id: 2, name: 'Visa', field_type: 'Visa' },
  { id: 3, name: 'Certificate', field_type: 'custom' }
];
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

test('expiry status preserves the list thresholds', () => {
  const today = new Date('2030-01-01T00:00:00Z');
  assert.equal(getDocumentExpiryStatus('', today).status, 'unknown');
  assert.equal(getDocumentExpiryStatus('2029-12-31', today).status, 'Expired');
  assert.equal(getDocumentExpiryStatus('2030-01-01', today).status, 'Expires in 0 days');
  assert.equal(getDocumentExpiryStatus('2030-01-31', today).status, 'Expires in 30 days');
  assert.equal(getDocumentExpiryStatus('2030-02-01', today).status, 'Valid');
});

test('PDF includes staff identification and the same details, dates and statuses as the list', async () => {
  const records = [
    { document_type: 'Renamed passport', passport_number: 'P-123', passport_expiry_date: '2000-01-01' },
    { document_type: 'Visa', visa_type: 'Work', document_number: 'V-456', visa_expiry_date: '2099-12-31' },
    { document_type: 'Certificate', document_number: 'C-789' }
  ];
  const pages = await pdfPages(createDocumentRecordsPdf(records, types, staff, '', { profile: null }));
  assert.equal(pages.length, 1);
  for (const value of ['Test Person', 'E-123', 'Renamed passport', 'P-123', new Date('2000-01-01').toLocaleDateString(), 'Expired', 'Work - V-456', 'Valid', 'C-789', 'N/A', 'unknown', 'Total Documents: 3']) {
    assert.ok(pages[0].includes(value), `Missing PDF content: ${value}`);
  }
});

test('PDF includes all records and standardized headers and page numbers across pages', async () => {
  const records = Array.from({ length: 100 }, (_, index) => ({ document_type: 'Certificate', document_number: `DOC-${index + 1}` }));
  const pages = await pdfPages(createDocumentRecordsPdf(records, types, staff, '', { profile: null }));
  assert.ok(pages.length > 1);
  for (let index = 0; index < records.length; index++) {
    assert.ok(pages.some(page => new RegExp(`DOC-${index + 1}(?![0-9])`).test(page)), `Missing record ${index + 1}`);
  }
  pages.forEach((page, index) => {
    assert.ok(page.includes('Staff Document Records'));
    assert.ok(page.includes(`Page ${index + 1} of ${pages.length}`));
  });
});
