import test from 'node:test';
import assert from 'node:assert/strict';
import pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import { createStaffCvPdf } from '../src/pages/Admin/Register/Staff/staffCvPdf.ts';
import { loadStaffCvSectionsWithClient, mapAddressRecord, mapBasicRecord, mapDocumentRecord, mapEquipmentEvent, mapLegacyEquipment, mapStaffRecord, staffCvSectionOptions } from '../src/pages/Admin/Register/Staff/staffCvData.ts';

const values = record => Object.fromEntries(record.map(({ label, value }) => [label, value]));

test('sections are in the requested order', () => {
  assert.deepEqual(staffCvSectionOptions.map(option => option.key), ['basic', 'address', 'documents', 'training', 'achievements', 'disciplinary', 'contacts', 'equipment']);
});

test('basic fields preserve zero, names and calculate age and duration', () => {
  const result = values(mapBasicRecord({ employee_number: '0', national_id_number: 'ABC', first_name: 'Ali', date_of_birth: '2000-12-18', employment_start_date: '2025-11-17', email_address: 'a@b.c' }, { department: 'Fire', station: 'One', shift: 'Blue', rank: 'Chief' }, new Date(2026, 11, 17)));
  assert.equal(result.Age, '25');
  assert.equal(result['Service Duration'], '1 year, 1 month');
  assert.equal(result['National ID Number'], 'ABC');
  assert.equal(result['Employee Number'], '0');
  assert.equal(result.Department, 'Fire');
  assert.equal(result.Station, 'One');
  assert.equal(result['Operational Shift'], 'Blue');
  assert.equal(result.Rank, 'Chief');
  assert.equal(result['Middle Name'], 'N/A');
  assert.equal(values(mapBasicRecord({ date_of_birth: 'bad', employment_start_date: '2099-01-01' }, {}, new Date(2026, 0, 1))).Age, 'N/A');
});

test('addresses resolve country and state and preserve unknown codes', () => {
  const result = values(mapAddressRecord({ current_country: 'US', current_state: 'CA', current_city: 'Los Angeles', current_suburb: 'Central', current_postal_code: '1', current_street_address: 'Main', permanent_country: 'XX', permanent_state: 'ZZ' }));
  assert.equal(result['Current Country'], 'United States');
  assert.equal(result['Current State/Province'], 'California');
  assert.equal(result['Current City'], 'Los Angeles');
  assert.equal(result['Current Suburb'], 'Central');
  assert.equal(result['Current Postal Code'], '1');
  assert.equal(result['Current Street Address'], 'Main');
  assert.equal(result['Permanent Country'], 'XX');
  assert.equal(result['Permanent State/Province'], 'ZZ');
  assert.deepEqual(mapAddressRecord({}).map(field => field.label), [
    'Current Country', 'Permanent Country', 'Current State/Province', 'Permanent State/Province',
    'Current City', 'Permanent City', 'Current Suburb', 'Permanent Suburb',
    'Current Postal Code', 'Permanent Postal Code', 'Current Street Address', 'Permanent Street Address'
  ]);
});

test('renamed document types use matching expiry and key details', () => {
  for (const [fieldType, detail, expiry] of [['Passport', 'passport_number', 'passport_expiry_date'], ['Visa', 'visa_type', 'visa_expiry_date'], ['National ID / Iqama', 'document_number', 'national_id_expiry_date'], ["Driver's License", 'driving_license_type', 'driving_license_expiry_date'], ['Security Access Permit', 'document_number', 'security_access_permit_expiry_date'], ["Aerodrome Driver's Permit", 'aerodrome_permit_number', 'aerodrome_driving_permit_expiry_date'], ['Medical Fitness', 'document_number', 'medical_fitness_expiry_date'], ['custom', 'document_number', 'other_expiry_date']]) {
    const result = values(mapDocumentRecord({ document_type: 'Renamed', [detail]: 'ABC', [expiry]: '2030-01-02' }, [{ id: 1, name: 'Renamed', field_type: fieldType }]));
    assert.equal(result['Key Details'], 'ABC', fieldType);
    assert.equal(result['Expiry Date'], new Date('2030-01-02').toLocaleDateString(), fieldType);
  }
});

test('document reports exclude unrelated stale type-specific fields and retain applicable values', () => {
  const stale = {
    document_number: 'DOC-NUMBER', passport_number: 'PASSPORT-NUMBER', visa_type: 'WORK-VISA',
    driving_license_type: 'DRIVING-LICENSE', aerodrome_permit_number: 'PERMIT-NUMBER',
    passport_expiry_date: '2031-01-01', visa_expiry_date: '2032-02-02',
    national_id_expiry_date: '2033-03-03', driving_license_expiry_date: '2034-04-04',
    security_access_permit_expiry_date: '2035-05-05', aerodrome_driving_permit_expiry_date: '2036-06-06',
    medical_fitness_expiry_date: '2037-07-07', other_expiry_date: '2038-08-08'
  };
  const cases = [
    ['Passport', ['Passport Number'], 'passport_expiry_date', 'PASSPORT-NUMBER'],
    ['Visa', ['Document Number', 'Visa Type'], 'visa_expiry_date', 'WORK-VISA - DOC-NUMBER'],
    ["Driver's License", ['Document Number', 'Driving License Type'], 'driving_license_expiry_date', 'DRIVING-LICENSE - DOC-NUMBER'],
    ["Aerodrome Driver's Permit", ['Permit Number'], 'aerodrome_driving_permit_expiry_date', 'PERMIT-NUMBER'],
    ['National ID / Iqama', ['Document Number'], 'national_id_expiry_date', 'DOC-NUMBER'],
    ['Security Access Permit', ['Document Number'], 'security_access_permit_expiry_date', 'DOC-NUMBER'],
    ['Medical Fitness', ['Document Number'], 'medical_fitness_expiry_date', 'DOC-NUMBER'],
    ['custom', ['Document Number'], 'other_expiry_date', 'DOC-NUMBER']
  ];
  for (const [fieldType, expected, expiry, keyDetails] of cases) {
    const result = values(mapDocumentRecord({ ...stale, document_type: 'Renamed' }, [{ id: 1, name: 'Renamed', field_type: fieldType }]));
    assert.deepEqual(Object.keys(result), ['Document Type', ...expected, 'Key Details', 'Expiry Date', 'Expiry Status'], fieldType);
    assert.equal(result['Key Details'], keyDetails, fieldType);
    assert.equal(result['Expiry Date'], new Date(stale[expiry]).toLocaleDateString(), fieldType);
  }
  const missing = values(mapDocumentRecord({ document_type: 'Visa' }, [{ id: 1, name: 'Visa', field_type: 'Visa' }]));
  assert.equal(missing['Expiry Date'], 'N/A');
  assert.equal(missing['Expiry Status'], 'unknown');
});

test('all ordinary forms are represented without attachment paths', () => {
  const cases = [
    ['training', { course_name: 'Course', training_provider: 'Provider', start_date: '1', end_date: '2', certification_obtained: 'Yes', certificate_number: '123' }, ['Course Name', 'Training Provider', 'Start Date', 'End Date', 'Certification Obtained', 'Certificate Number']],
    ['achievements', { achievement_type: 'Award', achievement_date: '1', description: 'Good', recognition_details: 'Star' }, ['Achievement Type', 'Achievement Date', 'Description', 'Recognition Details']],
    ['disciplinary', { incident_date: '1', incident_type: 'Type', description: 'Details', action_taken: 'Action', resolution_status: 'Closed' }, ['Incident Date', 'Incident Type', 'Description', 'Action Taken', 'Resolution Status']],
    ['contacts', { contact_name: 'Name', relationship: 'Spouse', phone_number: '001', email: 'e' }, ['Contact Name', 'Relationship', 'Phone Number', 'Email']]
  ];
  for (const [key, row, labels] of cases) {
    const mapped = mapStaffRecord(key, { ...row, document_attachment_path: 'secret/path' });
    assert.deepEqual(mapped.map(item => item.label), labels);
    assert.deepEqual(mapped.map(item => item.value), Object.values(row));
  }
});

test('equipment keeps event time and legacy names and zero quantity', () => {
  assert.deepEqual(values(mapEquipmentEvent({ item_name: 'Boots', item_type: 'ppe', issued_at: '2026-01-01T10:00:00Z', condition: 'Used', size: '42', comments: 'Good' })), { Item: 'Boots', Issued: '2026-01-01', Condition: 'Used', Size: '42', Comments: 'Good' });
  assert.deepEqual(values(mapLegacyEquipment({ item_type: 'uniform', issue_date: '2020-01-01', quantity: 0, condition: null, description: 'Old' }, 'Coat')), { Item: 'Coat', Issued: '2020-01-01', Quantity: '0', Condition: 'N/A', Description: 'Old' });
});

function fakeClient(tables, role = 'administrator', failedTable = '') {
  const calls = [];
  const client = {
    calls,
    auth: { getUser: async () => ({ data: { user: { id: 'user' } }, error: null }) },
    from(table) {
      calls.push(table);
      let rows = tables[table] || [];
      let rangeStart = 0, rangeEnd = 499;
      const builder = {
        select() { return this; },
        eq(key, value) { rows = rows.filter(row => row[key] === value); return this; },
        in(key, allowed) { rows = rows.filter(row => allowed.includes(row[key])); return this; },
        order(key) { rows = [...rows].sort((a, b) => a[key] - b[key]); return this; },
        range(start, end) { rangeStart = start; rangeEnd = end; return this; },
        limit() { return this; },
        async maybeSingle() { return { data: rows[0] || null, error: null }; },
        then(resolve) { return Promise.resolve(table === failedTable ? { data: null, count: null, error: { message: 'permission denied' } } : { data: rows.slice(rangeStart, rangeEnd + 1), count: rows.length, error: null }).then(resolve); }
      };
      if (table === 'user_roles') rows = role ? [{ user_id: 'user', role_name: role }] : [];
      return builder;
    }
  };
  return client;
}

test('loader paginates, returns empty requested sections and verifies disciplinary access before reading', async () => {
  const tables = { '02_admin_staff_1_registration': [{ staff_id: 7 }], '02_admin_staff_4_certification': Array.from({ length: 1001 }, (_, index) => ({ training_id: index + 1, staff_id: 7, course_name: `Course ${index}` })) };
  const client = fakeClient(tables);
  const sections = await loadStaffCvSectionsWithClient(client, 7, ['disciplinary', 'training', 'contacts']);
  assert.deepEqual(sections.map(s => s.title), ['Training Records', 'Disciplinary Records', 'Emergency Contact Information']);
  assert.equal(sections[0].records.length, 1001);
  assert.deepEqual(sections[1].records, []);
  assert.ok(client.calls.indexOf('user_roles') < client.calls.indexOf('02_admin_staff_6_disciplinary_records'));
  const denied = fakeClient(tables, 'user');
  await assert.rejects(loadStaffCvSectionsWithClient(denied, 7, ['disciplinary']), /administrator/);
  assert.ok(!denied.calls.includes('02_admin_staff_6_disciplinary_records'));
});

test('all requested sections load their own saved records without mixing staff', async () => {
  const tables = {
    '02_admin_staff_1_registration': [{ staff_id: 7, first_name: 'Ali' }],
    '02_admin_staff_2_address': [{ address_id: 1, staff_id: 7, current_city: 'Riyadh' }],
    '02_admin_staff_3_permits': [{ document_id: 1, staff_id: 7, document_type: 'Passport', passport_number: 'P1', passport_expiry_date: '2030-01-02' }],
    staff_document_types: [{ id: 1, name: 'Passport', field_type: 'Passport' }],
    '02_admin_staff_4_certification': [{ training_id: 1, staff_id: 7, course_name: 'Rescue' }, { training_id: 2, staff_id: 8, course_name: 'Other staff' }],
    '02_admin_staff_5_achievements': [{ achievement_id: 1, staff_id: 7, achievement_type: 'Award' }],
    '02_admin_staff_6_disciplinary_records': [{ disciplinary_id: 1, staff_id: 7, incident_type: 'Incident' }],
    '02_admin_staff_7_emergency_contacts': [{ contact_id: 1, staff_id: 7, contact_name: 'Contact' }],
    staff_equipment_issue_events: [{ id: 1, staff_id: 7, item_type: 'ppe', item_name: 'Helmet' }],
    '02_admin_staff_8_equipment_issued': [{ id: 1, staff_id: 7, item_id: 42, item_type: 'uniform', quantity: 1 }],
    staff_equipment_options: []
  };
  const sections = await loadStaffCvSectionsWithClient(fakeClient(tables), 7, staffCvSectionOptions.map(option => option.key));
  assert.deepEqual(sections.map(section => section.title), staffCvSectionOptions.map(option => option.label));
  const content = sections.flatMap(section => [...section.records, ...(section.subsections ?? []).flatMap(group => group.records)].flat()).map(field => field.value);
  for (const value of ['Ali', 'Riyadh', 'P1', 'Rescue', 'Award', 'Incident', 'Contact', 'Helmet', 'Unknown item #42']) assert.ok(content.includes(value), value);
  assert.ok(!content.includes('Other staff'));
});

test('equipment subsections group current and legacy issues in the generated report', async () => {
  const tables = {
    '02_admin_staff_1_registration': [{ staff_id: 7 }],
    staff_equipment_issue_events: [
      { id: 1, staff_id: 7, item_type: 'equipment', item_name: 'Radio', issued_at: '2026-01-01', comments: 'Radio note' },
      { id: 2, staff_id: 7, item_type: 'ppe', item_name: 'Helmet', size: 'L' },
      { id: 3, staff_id: 7, item_type: 'uniform', item_name: 'Shirt', condition: 'New' },
      { id: 4, staff_id: 8, item_type: 'uniform', item_name: 'Other staff item' }
    ],
    '02_admin_staff_8_equipment_issued': [
      { id: 1, staff_id: 7, item_type: 'uniform', item_id: 1, quantity: 0 },
      { id: 2, staff_id: 7, item_type: 'ppe', item_id: 2, quantity: 2 },
      { id: 3, staff_id: 7, item_type: 'equipment', item_id: 3, quantity: 3 }
    ],
    staff_equipment_options: [
      { id: 1, item_type: 'uniform', name: 'Legacy Coat' },
      { id: 2, item_type: 'ppe', name: 'Legacy Gloves' },
      { id: 3, item_type: 'equipment', name: 'Legacy Torch' }
    ]
  };
  const sections = await loadStaffCvSectionsWithClient(fakeClient(tables), 7, ['equipment']);
  const groups = sections[0].subsections;
  assert.deepEqual(groups.map(group => group.title), ['Uniform Issued', 'Personal Protective Equipment Issued', 'Other Equipment Issued']);
  assert.deepEqual(groups.map(group => group.records.map(record => values(record).Item)), [['Shirt', 'Legacy Coat'], ['Helmet', 'Legacy Gloves'], ['Radio', 'Legacy Torch']]);
  assert.equal(values(groups[0].records[1]).Quantity, '0');
  assert.equal(values(groups[2].records[0]).Comments, 'Radio note');
  assert.ok(groups.every(group => group.records.every(record => record.every(field => field.label !== 'Category'))));
  const doc = createStaffCvPdf(sections, { name: 'Test Person', employeeNumber: 'E-1' }, '', { profile: null });
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(doc.output('arraybuffer')), useSystemFonts: true }).promise;
  try {
    const pages = [];
    for (let page = 1; page <= pdf.numPages; page++) pages.push((await (await pdf.getPage(page)).getTextContent()).items.map(item => item.str).join(' '));
    const text = pages.join(' ');
    const order = ['Uniform Issued', 'Shirt', 'Legacy Coat', 'Personal Protective Equipment Issued', 'Helmet', 'Legacy Gloves', 'Other Equipment Issued', 'Radio', 'Legacy Torch'];
    let last = -1;
    for (const value of order) { const index = text.indexOf(value, last + 1); assert.ok(index > last, value); last = index; }
    assert.ok(!text.includes('Category'));
    assert.ok(!text.includes('Other staff item'));
  } finally { await pdf.destroy(); }
  const empty = await loadStaffCvSectionsWithClient(fakeClient({ '02_admin_staff_1_registration': [{ staff_id: 7 }] }), 7, ['equipment']);
  assert.deepEqual(empty[0].subsections.map(group => group.records.length), [0, 0, 0]);
  tables.staff_equipment_issue_events.push({ id: 5, staff_id: 7, item_type: 'unknown', item_name: 'Unclassified' });
  await assert.rejects(loadStaffCvSectionsWithClient(fakeClient(tables), 7, ['equipment']), /unrecognized category unknown/);
});

test('equipment subsection headings and fitting records stay together across pages', async () => {
  const types = ['uniform', 'ppe', 'equipment'];
  const events = types.flatMap((item_type, group) => Array.from({ length: 18 }, (_, index) => ({
    id: group * 18 + index + 1, staff_id: 7, item_type,
    item_name: `Item${group}x${String(index).padStart(2, '0')}`,
    comments: `Note${group}x${String(index).padStart(2, '0')}`
  })));
  const sections = await loadStaffCvSectionsWithClient(fakeClient({
    '02_admin_staff_1_registration': [{ staff_id: 7 }], staff_equipment_issue_events: events
  }), 7, ['equipment']);
  const doc = createStaffCvPdf(sections, { name: 'Test Person', employeeNumber: 'E-1' }, '', { profile: null });
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(doc.output('arraybuffer')), useSystemFonts: true }).promise;
  try {
    assert.ok(pdf.numPages > 1);
    const pages = [];
    for (let page = 1; page <= pdf.numPages; page++) pages.push((await (await pdf.getPage(page)).getTextContent()).items.map(item => item.str).join(' '));
    for (const [group, heading] of sections[0].subsections.entries()) {
      const page = pages.findIndex(text => text.includes(heading.title));
      assert.notEqual(page, -1, heading.title);
      assert.ok(pages[page].includes(`Item${group}x00`), heading.title);
    }
    for (const event of events) {
      const matches = pages.filter(text => text.includes(event.item_name));
      assert.equal(matches.length, 1, event.item_name);
      assert.ok(matches[0].includes(event.comments), event.item_name);
    }
  } finally { await pdf.destroy(); }
});

test('document types are sorted across fetched pages and section layout follows the selection', async () => {
  const tables = {
    '02_admin_staff_1_registration': [{ staff_id: 7 }],
    '02_admin_staff_3_permits': Array.from({ length: 501 }, (_, index) => ({
      document_id: index + 1, staff_id: 7, document_type: index === 500 ? 'alpha' : index === 0 ? 'Zebra' : 'Passport', document_number: `D${index}`
    })),
    staff_document_types: [
      { id: 1, name: 'Zebra', field_type: 'custom' },
      { id: 2, name: 'Passport', field_type: 'custom' },
      { id: 3, name: 'alpha', field_type: 'custom' }
    ]
  };
  const all = await loadStaffCvSectionsWithClient(fakeClient(tables), 7, ['basic', 'address', 'documents']);
  assert.equal(all[1].spaceBefore, 10);
  assert.equal(all[2].pageBreakBefore, true);
  const names = all[2].records.map(record => values(record)['Document Type']);
  assert.equal(names[0], 'alpha');
  assert.equal(names.at(-1), 'Zebra');
  assert.equal(names.filter(name => name === 'Passport').length, 499);
  const addressOnly = await loadStaffCvSectionsWithClient(fakeClient(tables), 7, ['address']);
  assert.equal(addressOnly[0].spaceBefore, undefined);
});

test('training courses are sorted across fetched pages and retain their matching records in the PDF', async () => {
  const rows = Array.from({ length: 501 }, (_, index) => ({
    training_id: index + 1, staff_id: 7, course_name: index === 0 ? 'Zulu Course' : index === 500 ? 'alpha Course' : 'Middle Course', training_provider: `Provider-${index + 1}`
  }));
  rows.push({ training_id: 502, staff_id: 7, course_name: null, training_provider: 'Unknown Provider' });
  const sections = await loadStaffCvSectionsWithClient(fakeClient({
    '02_admin_staff_1_registration': [{ staff_id: 7 }],
    '02_admin_staff_4_certification': rows
  }), 7, ['training']);
  const records = sections[0].records.map(values);
  assert.equal(records.length, 502);
  assert.equal(records[0]['Course Name'], 'alpha Course');
  assert.equal(records[0]['Training Provider'], 'Provider-501');
  assert.equal(records.at(-2)['Course Name'], 'Zulu Course');
  assert.equal(records.at(-2)['Training Provider'], 'Provider-1');
  assert.equal(records.at(-1)['Course Name'], 'N/A');
  assert.equal(records.at(-1)['Training Provider'], 'Unknown Provider');
  assert.equal(records[1]['Training Provider'], 'Provider-2');
  assert.equal(records[2]['Training Provider'], 'Provider-3');

  const doc = createStaffCvPdf(sections, { name: 'Test Person', employeeNumber: 'E-1' }, '', { profile: null });
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(doc.output('arraybuffer')), useSystemFonts: true }).promise;
  try {
    const pages = [];
    for (let page = 1; page <= pdf.numPages; page++) {
      pages.push((await (await pdf.getPage(page)).getTextContent()).items.map(item => item.str).join(' '));
    }
    const text = pages.join(' ');
    assert.ok(text.indexOf('alpha Course') < text.indexOf('Middle Course'));
    assert.ok(text.indexOf('Middle Course') < text.indexOf('Zulu Course'));
    assert.ok(text.indexOf('Zulu Course') < text.indexOf('Unknown Provider'));
    assert.ok(text.includes('Provider-501') && text.includes('Provider-1'));
  } finally {
    await pdf.destroy();
  }
});

test('authentication, role and table errors are not mistaken for empty data', async () => {
  const tables = { '02_admin_staff_1_registration': [{ staff_id: 7 }] };
  const unauthenticated = fakeClient(tables);
  unauthenticated.auth.getUser = async () => ({ data: { user: null }, error: null });
  await assert.rejects(loadStaffCvSectionsWithClient(unauthenticated, 7, ['contacts']), /authenticated/);
  assert.deepEqual(unauthenticated.calls, []);
  const roleError = fakeClient(tables, 'administrator', 'user_roles');
  await assert.rejects(loadStaffCvSectionsWithClient(roleError, 7, ['disciplinary']), /verify disciplinary access.*permission denied/);
  assert.ok(!roleError.calls.includes('02_admin_staff_6_disciplinary_records'));
  const tableError = fakeClient(tables, 'administrator', '02_admin_staff_7_emergency_contacts');
  await assert.rejects(loadStaffCvSectionsWithClient(tableError, 7, ['contacts']), /Unable to read.*permission denied/);
  await assert.rejects(loadStaffCvSectionsWithClient(fakeClient({}), 7, []), /registration not found/);
});
