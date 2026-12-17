import test from 'node:test';
import assert from 'node:assert/strict';
import pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import { createEquipmentIssuedPdf } from '../src/pages/Admin/Register/Staff/equipmentIssuedPdf.ts';
import { setActiveApplicationHeaderName } from '../src/utils/applicationHeader.ts';

const staff = { name: 'Test Person', employeeNumber: 'E-123' };
const currentUser = { profile: null };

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

test('equipment PDF includes staff details and current and legacy item details', async () => {
  const records = [
    { itemName: 'Helmet', category: 'PPE', issued: '2026-12-16 10:30', condition: 'New', size: 'Large', quantity: null, comments: 'Visor fitted' },
    { itemName: 'Legacy belt', category: 'Uniform', issued: '2024-01-02', condition: 'Good', size: null, quantity: 2, comments: 'Old description' }
  ];
  const doc = createEquipmentIssuedPdf(records, staff, '', currentUser);
  assert.ok(doc.internal.pageSize.getWidth() > doc.internal.pageSize.getHeight());
  const pages = await pdfPages(doc);
  for (const value of ['Staff Equipment Issued', 'Test Person', 'E-123', 'Helmet', 'PPE', '2026-12-16 10:30', 'New', 'Large', 'Visor fitted', 'Legacy belt', 'Uniform', '2024-01-02', 'Good', 'Old description', 'N/A', 'Total Issue Records: 2']) {
    assert.ok(pages[0].includes(value), `Missing PDF content: ${value}`);
  }
});

test('multi-page equipment PDF includes all items and the application header on each page', async () => {
  setActiveApplicationHeaderName({ departmentName: 'North Fire Service', departmentType: 'Airport Rescue & Firefighting Services' });
  try {
    const records = Array.from({ length: 100 }, (_, index) => ({ itemName: `Item-${index + 1}`, category: 'Equipment', issued: '2026-12-16', condition: 'Used', size: null, quantity: null, comments: null }));
    const pages = await pdfPages(createEquipmentIssuedPdf(records, staff, '', currentUser));
    assert.ok(pages.length > 1);
    records.forEach((record, index) => assert.ok(pages.some(page => new RegExp(`Item-${index + 1}(?![0-9])`).test(page)), `Missing ${record.itemName}`));
    pages.forEach((page, index) => {
      assert.ok(page.includes('North Fire Service'));
      assert.ok(page.includes('Airport Rescue & Firefighting Services'));
      assert.ok(page.includes(`Page ${index + 1} of ${pages.length}`));
      assert.ok(page.includes('Total Issue Records: 100'));
    });
  } finally {
    setActiveApplicationHeaderName({ departmentName: '' });
  }
});
