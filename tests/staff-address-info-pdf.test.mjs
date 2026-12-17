import test from 'node:test';
import assert from 'node:assert/strict';
import pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import { createAddressInfoPdf } from '../src/pages/Admin/Register/Staff/addressInfoPdf.ts';
import { setActiveApplicationHeaderName } from '../src/utils/applicationHeader.ts';

const staff = { name: 'Test Person', employeeNumber: 'E-123' };
const currentUser = { profile: null };
const address = {
  currentCountry: 'US', currentState: 'CA', currentCity: 'Los Angeles', currentSuburb: 'Hollywood', currentPostalCode: '90001', currentStreetAddress: '123 Main Street',
  permanentCountry: 'ZA', permanentState: 'WC', permanentCity: 'Cape Town', permanentSuburb: 'Sea Point', permanentPostalCode: '8005', permanentStreetAddress: '456 Harbour Road'
};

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

test('address PDF includes both complete addresses, staff and application header', async () => {
  setActiveApplicationHeaderName({ departmentName: 'North Fire Service', departmentType: 'Airport Rescue & Firefighting Services' });
  try {
    const pages = await pdfPages(createAddressInfoPdf(address, staff, '', currentUser));
    const text = pages.join(' ');
    for (const value of ['North Fire Service', 'Airport Rescue & Firefighting Services', 'Staff Address Information', 'Test Person', 'E-123', 'Current Address', 'Permanent Address', 'United States', 'California', 'Los Angeles', 'Hollywood', '90001', '123 Main Street', 'South Africa', 'Western Cape', 'Cape Town', 'Sea Point', '8005', '456 Harbour Road']) {
      assert.ok(text.includes(value), `Missing PDF content: ${value}`);
    }
  } finally {
    setActiveApplicationHeaderName({ departmentName: '' });
  }
});

test('address PDF preserves unknown location codes and marks missing fields', async () => {
  const blank = Object.fromEntries(Object.keys(address).map(key => [key, '']));
  blank.currentCountry = 'XX';
  blank.currentState = 'YY';
  const pages = await pdfPages(createAddressInfoPdf(blank, staff, '', currentUser));
  const text = pages.join(' ');
  assert.ok(text.includes('XX'));
  assert.ok(text.includes('YY'));
  assert.ok(text.includes('N/A'));
});
