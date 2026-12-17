import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import { createStaffCvPdf } from '../src/pages/Admin/Register/Staff/staffCvPdf.ts';
import { mapAddressRecord, mapDocumentRecord } from '../src/pages/Admin/Register/Staff/staffCvData.ts';
import { setActiveApplicationHeaderName } from '../src/utils/applicationHeader.ts';

const staff = { name: 'Jordan Example', employeeNumber: 'E-2048' };
const currentUser = { profile: { display_name: 'Report Author' } };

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

test('address spacing and document page break preserve headings, numbering and selected sections', async () => {
  const basic = { title: 'Basic Registration Info', records: [[{ label: 'Name', value: 'Basic Value' }]] };
  const address = { title: 'Staff Address Information', records: [[{ label: 'City', value: 'Address Value' }]], spaceBefore: 10 };
  const documents = { title: 'Document Expiry Tracking', records: [[{ label: 'Document Type', value: 'Passport' }]], pageBreakBefore: true };
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(createStaffCvPdf([basic, address, documents], staff, '', currentUser).output('arraybuffer')), useSystemFonts: true }).promise;
  try {
    assert.equal(pdf.numPages, 2);
    const first = (await (await pdf.getPage(1)).getTextContent()).items;
    const second = (await (await pdf.getPage(2)).getTextContent()).items;
    const basicValue = first.find(item => item.str === 'Basic Value');
    const addressTitle = first.find(item => item.str === 'Staff Address Information');
    assert.ok(basicValue && addressTitle);
    assert.ok(basicValue.transform[5] - addressTitle.transform[5] >= 15 * 72 / 25.4, 'Expected visible space before address section');
    assert.ok(!first.some(item => item.str === 'Document Expiry Tracking'));
    assert.ok(second.some(item => item.str === 'Document Expiry Tracking'));
    assert.ok(second.some(item => item.str === 'Passport'));
    for (const [index, items] of [first, second].entries()) {
      assert.ok(items.some(item => item.str.startsWith('Detailed Information Report for:')));
      assert.ok(items.some(item => item.str === `Page ${index + 1} of 2`));
      assert.ok(items.some(item => item.str.startsWith('Generated on:')));
    }
  } finally {
    await pdf.destroy();
  }
  const onlyDocuments = await pdfPages(createStaffCvPdf([documents], staff, '', currentUser));
  assert.equal(onlyDocuments.length, 1, 'Selecting only documents must not create a blank first page');
  assert.ok(onlyDocuments[0].includes('Document Expiry Tracking'));
  const previous = { title: 'Previous', records: Array.from({ length: 50 }, (_, index) => [{ label: 'Row', value: `Unique Row ${index}` }]) };
  const longer = await pdfPages(createStaffCvPdf([previous, documents], staff, '', currentUser));
  const documentPage = longer.findIndex(page => page.includes('Document Expiry Tracking'));
  assert.ok(documentPage >= 2);
  assert.ok(!longer[documentPage].includes('Unique Row'));
  assert.ok(longer[documentPage].includes(`Page ${documentPage + 1} of ${longer.length}`));
  const manyDocuments = { ...documents, records: Array.from({ length: 60 }, (_, index) => [{ label: 'Document Type', value: `Unique Document ${index + 1}` }]) };
  const following = { title: 'Training Records', records: [[{ label: 'Course', value: 'Rescue Training' }]] };
  const multiple = await pdfPages(createStaffCvPdf([basic, manyDocuments, following], staff, '', currentUser));
  assert.ok(multiple.length > 2);
  for (let index = 1; index <= 60; index++) {
    assert.ok(multiple.some(page => new RegExp(`Unique Document ${index}(?![0-9])`).test(page)), `Missing document ${index}`);
  }
  assert.ok(multiple.some(page => page.includes('Rescue Training')));
  multiple.forEach((page, index) => {
    assert.ok(page.includes(`Page ${index + 1} of ${multiple.length}`));
    assert.ok(page.includes('Detailed Information Report for:'));
    assert.ok(page.includes('Generated on:'));
  });
});

test('each fitting multi-row record remains on one page', async () => {
  const records = Array.from({ length: 28 }, (_, index) => Array.from({ length: 6 }, (_, field) => ({
    label: `Label ${field}`, value: `REC${index}XFIELD${field}X`
  })));
  const pages = await pdfPages(createStaffCvPdf([{ title: 'Document Expiry Tracking', records }], staff, '', currentUser));
  assert.ok(pages.length > 2);
  records.forEach((record, index) => {
    const matchingPages = pages.filter(page => page.includes(`REC${index}XFIELD`));
    assert.equal(matchingPages.length, 1, `Record ${index} was split across pages`);
    for (let field = 0; field < record.length; field++) assert.ok(matchingPages[0].includes(`REC${index}XFIELD${field}X`));
  });
  pages.forEach((page, index) => {
    assert.ok(page.includes(`Page ${index + 1} of ${pages.length}`));
    assert.ok(page.includes('Generated on:'));
  });
});

test('all sections have a visible gap when they share a page', async () => {
  const sections = ['First', 'Second', 'Third'].map((name, index) => ({ title: `${name} Section`, records: [[{ label: 'Value', value: `Value-${index}` }]] }));
  const doc = createStaffCvPdf(sections, staff, '', currentUser);
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(doc.output('arraybuffer')), useSystemFonts: true }).promise;
  try {
    assert.equal(pdf.numPages, 1);
    const items = (await (await pdf.getPage(1)).getTextContent()).items;
    for (const [value, next] of [['Value-0', 'Second Section'], ['Value-1', 'Third Section']]) {
      const previous = items.find(item => item.str === value);
      const heading = items.find(item => item.str === next);
      assert.ok(previous && heading);
      assert.ok(previous.transform[5] - heading.transform[5] >= 15 * 72 / 25.4, `Insufficient gap before ${next}`);
    }
  } finally {
    await pdf.destroy();
  }
});

test('document section PDF displays only the selected types and their saved details', async () => {
  const types = [{ id: 1, name: 'Visa', field_type: 'Visa' }, { id: 2, name: 'Passport', field_type: 'Passport' }];
  const records = [
    mapDocumentRecord({ document_type: 'Visa', document_number: 'VISA-123', visa_type: 'Work', visa_expiry_date: '2099-12-31', passport_number: 'STALE-PASSPORT', driving_license_type: 'STALE-LICENSE' }, types),
    mapDocumentRecord({ document_type: 'Passport', passport_number: 'PASS-456', passport_expiry_date: '2000-01-01', visa_type: 'STALE-VISA' }, types)
  ];
  const pages = await pdfPages(createStaffCvPdf([{ title: 'Document Expiry Tracking', records }], staff, '', currentUser));
  const text = pages.join(' ');
  for (const expected of ['VISA-123', 'Work', 'PASS-456', new Date('2099-12-31').toLocaleDateString(), new Date('2000-01-01').toLocaleDateString(), 'Valid', 'Expired']) {
    assert.ok(text.includes(expected), `Missing ${expected}`);
  }
  for (const stale of ['STALE-PASSPORT', 'STALE-LICENSE', 'STALE-VISA']) assert.ok(!text.includes(stale), stale);
});

test('each record flows across two columns without combining separate records', async () => {
  const sections = [{ title: 'Address Information', records: [
    [{ label: 'First Label', value: 'First Value' }, { label: 'Second Label', value: 'Second Value' }, { label: 'Third Label', value: 'Third Value' }],
    [{ label: 'Next Record', value: 'Next Value' }]
  ] }];
  const doc = createStaffCvPdf(sections, staff, '', currentUser);
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(doc.output('arraybuffer')), useSystemFonts: true }).promise;
  try {
    const page = await pdf.getPage(1);
    const content = await page.getTextContent();
    const find = value => {
      const item = content.items.find(entry => entry.str === value);
      assert.ok(item, `Missing ${value}`);
      return { x: item.transform[4], y: item.transform[5] };
    };
    const first = find('First Label');
    const second = find('Second Label');
    const third = find('Third Label');
    const next = find('Next Record');
    assert.ok(second.x > first.x + 150, 'Second field must be in the right column');
    assert.ok(Math.abs(first.y - second.y) < 1, 'First and second fields must share a row');
    assert.ok(third.y < first.y, 'Odd field must start the next row');
    assert.ok(Math.abs(third.x - first.x) < 1, 'Odd field must remain in the left column');
    assert.ok(next.y < third.y, 'Next record must start on a separate row');
    for (const value of ['First Value', 'Second Value', 'Third Value', 'Next Value']) find(value);
  } finally {
    await pdf.destroy();
  }
});

test('current and permanent address values occupy their respective PDF columns', async () => {
  const address = mapAddressRecord({ current_country: 'US', current_state: 'CA', current_city: 'Los Angeles', current_suburb: 'Hollywood', current_postal_code: '90001', current_street_address: '123 Main Street', permanent_country: 'ZA', permanent_state: 'WC', permanent_city: 'Cape Town', permanent_suburb: 'Sea Point', permanent_postal_code: '8005', permanent_street_address: '456 Harbour Road' });
  const doc = createStaffCvPdf([{ title: 'Staff Address Information', records: [address] }], staff, '', currentUser);
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(doc.output('arraybuffer')), useSystemFonts: true }).promise;
  try {
    const page = await pdf.getPage(1);
    const content = await page.getTextContent();
    const find = value => {
      const item = content.items.find(entry => entry.str === value);
      assert.ok(item, `Missing ${value}`);
      return { x: item.transform[4], y: item.transform[5] };
    };
    for (const [current, permanent] of [['United States', 'South Africa'], ['California', 'Western Cape'], ['Los Angeles', 'Cape Town'], ['Hollywood', 'Sea Point'], ['90001', '8005'], ['123 Main Street', '456 Harbour Road']]) {
      const left = find(current);
      const right = find(permanent);
      assert.ok(right.x > left.x + 150, `${permanent} must be in the right column`);
      assert.ok(Math.abs(left.y - right.y) < 1, `${current} and ${permanent} must share a row`);
    }
  } finally {
    await pdf.destroy();
  }
});

test('long values in both columns survive page breaks', async () => {
  const left = Array.from({ length: 450 }, (_, index) => `left-${index + 1}`).join(' ');
  const right = Array.from({ length: 450 }, (_, index) => `right-${index + 1}`).join(' ');
  const pages = await pdfPages(createStaffCvPdf([{ title: 'Details', records: [[
    { label: 'Left', value: left }, { label: 'Right', value: right }
  ]] }], staff, '', currentUser));
  assert.ok(pages.length > 1);
  assert.ok(pages[0].includes('left-1'), 'Oversized first record must not create a blank first page');
  for (const word of ['left-1', 'left-450', 'right-1', 'right-450']) {
    assert.ok(pages.some(page => page.includes(word)), `Missing ${word}`);
  }
  pages.forEach((page, index) => assert.ok(page.includes(`Page ${index + 1} of ${pages.length}`)));
});

test('staff CV PDF renders staff details, distinct sections, fields, multiple records and empty states', async () => {
  const sections = [
    {
      title: 'Personal Information',
      records: [[
        { label: 'Date of Birth', value: '1990-04-12' },
        { label: 'Nationality', value: 'Exampleland' }
      ]]
    },
    {
      title: 'Qualifications',
      records: [
        [{ label: 'Qualification', value: 'Fire Engineering Diploma' }, { label: 'Institution', value: 'North Training College' }],
        [{ label: 'Qualification', value: 'Advanced First Aid' }, { label: 'Institution', value: 'Central Medical Academy' }]
      ]
    },
    { title: 'Awards', records: [] }
  ];
  const doc = createStaffCvPdf(sections, staff, '', currentUser);
  assert.ok(doc.output('arraybuffer').byteLength > 1000, 'Expected a populated PDF document');
  const pages = await pdfPages(doc);
  assert.equal(pages.length, 1);
  for (const value of [
    'Detailed Information Report for:', 'Jordan Example', 'E-2048', 'Personal Information', 'Date of Birth',
    '1990-04-12', 'Nationality', 'Exampleland', 'Qualifications', 'Fire Engineering Diploma',
    'North Training College', 'Advanced First Aid', 'Central Medical Academy', 'Awards', 'No records found'
  ]) {
    assert.ok(pages[0].includes(value), `Missing PDF content: ${value}`);
  }
});

test('long CV content flows across pages with the active service header and page numbers repeated', async () => {
  setActiveApplicationHeaderName({ departmentName: 'North Fire Service', departmentType: 'Airport Rescue & Firefighting Services' });
  try {
    const longValue = Array.from({ length: 720 }, (_, index) => `experience-${index + 1}`).join(' ');
    const sections = [
      { title: 'Employment History', records: [[{ label: 'Career Summary', value: longValue }]] },
      ...Array.from({ length: 8 }, (_, sectionIndex) => ({
        title: `Additional Section ${sectionIndex + 1}`,
        records: [[
          { label: 'Record', value: `Unique outcome ${sectionIndex + 1}` },
          { label: 'Details', value: `Supporting details for record ${sectionIndex + 1}` }
        ]]
      }))
    ];
    const pages = await pdfPages(createStaffCvPdf(sections, staff, '', currentUser));
    assert.ok(pages.length > 1, 'Expected long text to create multiple pages');
    assert.ok(pages.some(page => page.includes('experience-1 ')), 'Expected the beginning of long text');
    assert.ok(pages.some(page => page.includes('experience-720')), 'Expected the end of long text without clipping');
    sections.slice(1).forEach((section, index) => {
      assert.ok(pages.some(page => page.includes(section.title)), `Missing ${section.title}`);
      assert.ok(pages.some(page => page.includes(`Unique outcome ${index + 1}`)), `Missing outcome ${index + 1}`);
    });
    pages.forEach((page, index) => {
      assert.ok(page.includes('North Fire Service'), `Missing service name on page ${index + 1}`);
      assert.ok(page.includes('Airport Rescue & Firefighting Services'), `Missing service subtitle on page ${index + 1}`);
      assert.ok(page.includes('Detailed Information Report for:'), `Missing report title on page ${index + 1}`);
      assert.ok(page.includes('Jordan Example') && page.includes('E-2048'), `Missing staff identification on page ${index + 1}`);
      assert.ok(!/\bFIELD\b|\bDETAILS\b/.test(page), `Unexpected table headings on page ${index + 1}`);
      assert.ok(page.includes(`Page ${index + 1} of ${pages.length}`), `Missing page number on page ${index + 1}`);
    });
  } finally {
    setActiveApplicationHeaderName({ departmentName: '' });
  }
});

test('long personalized headings and the logo fit on every page without overlapping', async () => {
  const name = 'One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen';
  const logo = `data:image/jpeg;base64,${readFileSync(new URL('../public/images/daco-new-logo.jpg', import.meta.url)).toString('base64')}`;
  const records = Array.from({ length: 60 }, (_, index) => [{ label: 'Position', value: `Firefighter ${index + 1}` }]);
  const doc = createStaffCvPdf([{ title: 'Employment History', records }], { name, employeeNumber: 'E-12345' }, logo, currentUser);
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(doc.output('arraybuffer')), useSystemFonts: true }).promise;
  try {
    assert.ok(pdf.numPages > 1);
    const mm = 72 / 25.4;
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const items = (await page.getTextContent()).items.filter(item => item.str.trim());
      const titleStart = items.findIndex(item => item.str.startsWith('Detailed Information Report for:'));
      const titleEnd = items.findIndex(item => item.str.includes('Employee Number: E-12345'));
      assert.ok(titleStart >= 0 && titleEnd > titleStart, `Expected wrapped heading on page ${number}`);
      assert.ok(items.slice(titleStart, titleEnd + 1).map(item => item.str).join(' ').includes(name));
      const titleItems = items.slice(titleStart, titleEnd + 1);
      for (const item of titleItems) {
        assert.ok(item.transform[4] >= 19 * mm);
        assert.ok(item.transform[4] + item.width <= page.view[2] - 19 * mm);
      }
      const firstTableItem = items.find(item => item.str === 'Employment History' || item.str === 'Position');
      assert.ok(firstTableItem && firstTableItem.transform[5] < titleItems.at(-1).transform[5] - 5 * mm);
      const ops = await page.getOperatorList();
      const imageIndex = ops.fnArray.indexOf(pdfjs.OPS.paintImageXObject);
      assert.ok(imageIndex >= 2, `Missing logo on page ${number}`);
      assert.equal(ops.fnArray[imageIndex - 2], pdfjs.OPS.transform);
      const [width, , , height, x, y] = ops.argsArray[imageIndex - 2];
      assert.ok(x >= 14 * mm && x + width <= page.view[2] - 13 * mm);
      assert.ok(y >= 0 && y + height <= page.view[3]);
      for (const item of items) {
        if (item.transform[5] >= y && item.transform[5] <= y + height) {
          assert.ok(item.transform[4] + item.width <= x, `Header overlaps logo on page ${number}: ${item.str}`);
        }
      }
    }
  } finally {
    await pdf.destroy();
  }
});

test('multi-page CV text and footer stay inside print-safe page margins', async () => {
  const sections = [{
    title: 'Employment History',
    records: Array.from({ length: 60 }, (_, index) => [
      { label: 'Position', value: `Firefighter ${index + 1}` },
      { label: 'Details', value: 'Emergency response and training experience' }
    ])
  }];
  const doc = createStaffCvPdf(sections, staff, '', currentUser);
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(doc.output('arraybuffer')), useSystemFonts: true }).promise;
  try {
    assert.ok(pdf.numPages > 1);
    const mm = 72 / 25.4;
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      const items = content.items.filter(item => item.str.trim());
      for (const item of items) {
        assert.ok(item.transform[4] >= 13 * mm, `Left margin on page ${number}: ${item.str}`);
        assert.ok(item.transform[4] + item.width <= page.view[2] - 13 * mm, `Right margin on page ${number}: ${item.str}`);
        assert.ok(item.transform[5] >= 14 * mm, `Bottom margin on page ${number}: ${item.str}`);
      }
      for (const prefix of ['Generated on:', `Page ${number} of ${pdf.numPages}`]) {
        const item = items.find(value => value.str.startsWith(prefix));
        assert.ok(item, `Missing footer ${prefix} on page ${number}`);
        assert.ok(item.transform[4] >= 20 * mm);
        assert.ok(item.transform[4] + item.width <= page.view[2] - 20 * mm);
      }
    }
  } finally {
    await pdf.destroy();
  }
});
