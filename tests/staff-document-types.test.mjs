import test from 'node:test';
import assert from 'node:assert/strict';
import { getDocumentAttachmentPath, getDocumentExpiryDate, getDocumentFieldType, getDocumentImageColumns, getDocumentImagePath, getDocumentKeyDetails, getDocumentSubtypeOptions, isPdfDocumentAttachment, isValidDocumentAttachment, updateSubtypeSelection } from '../src/pages/Admin/Register/Staff/documentTypeDetails.ts';

const cases = [
  ['Passport', 'passport_expiry_date'],
  ['Visa', 'visa_expiry_date'],
  ['National ID / Iqama', 'national_id_expiry_date'],
  ["Driver's License", 'driving_license_expiry_date'],
  ['Security Access Permit', 'security_access_permit_expiry_date'],
  ["Aerodrome Driver's Permit", 'aerodrome_driving_permit_expiry_date'],
  ['Medical Fitness', 'medical_fitness_expiry_date'],
  ['custom', 'other_expiry_date']
];

test('original and renamed document types retain their expiry field', () => {
  for (const [fieldType, expiryField] of cases) {
    const types = [{ id: 1, name: 'Renamed document', field_type: fieldType }];
    const record = { document_type: 'Renamed document', [expiryField]: '2030-12-31' };
    assert.equal(getDocumentFieldType(types, record.document_type), fieldType);
    assert.equal(getDocumentExpiryDate(types, record), '2030-12-31', fieldType);
  }
});

test('renamed built-in types retain their key details', () => {
  for (const [fieldType, field] of [['Passport', 'passport_number'], ['Visa', 'visa_type'], ["Driver's License", 'driving_license_type'], ["Aerodrome Driver's Permit", 'aerodrome_permit_number']]) {
    const types = [{ id: 1, name: 'Renamed document', field_type: fieldType }];
    assert.equal(getDocumentKeyDetails(types, { document_type: 'Renamed document', [field]: '123' }), '123');
  }
});

test('missing and custom types have safe display values', () => {
  const types = [{ id: 1, name: 'New certificate', field_type: 'custom' }];
  assert.equal(getDocumentFieldType(types, 'Missing'), undefined);
  assert.equal(getDocumentKeyDetails(types, { document_type: 'New certificate' }), '-');
  assert.equal(getDocumentExpiryDate(types, { document_type: 'New certificate', other_expiry_date: '2031-01-01' }), '2031-01-01');
});

test('all other types display document numbers without losing existing key details', () => {
  for (const [fieldType] of cases.filter(([type]) => type !== 'Passport' && type !== "Aerodrome Driver's Permit")) {
    const types = [{ id: 1, name: 'Renamed document', field_type: fieldType }];
    const record = { document_type: 'Renamed document', document_number: 'DOC-123' };
    assert.equal(getDocumentKeyDetails(types, record), 'DOC-123');
  }
  const types = [{ id: 1, name: 'Visa', field_type: 'Visa' }];
  assert.equal(getDocumentKeyDetails(types, { document_type: 'Visa', visa_type: 'Work', document_number: 'V-1' }), 'Work - V-1');
  assert.equal(getDocumentKeyDetails(types, { document_type: 'Visa', visa_type: 'Work' }), 'Work');
});

test('image paths use the correct column and preserve legacy permit references', () => {
  for (const [fieldType] of cases) {
    const columns = getDocumentImageColumns(fieldType, '42/image');
    assert.equal(getDocumentImagePath(columns), '42/image');
    assert.equal(columns.aerodrome_permit_image_path, fieldType === "Aerodrome Driver's Permit" ? '42/image' : null);
    assert.equal(columns.document_image_path, fieldType === "Aerodrome Driver's Permit" ? null : '42/image');
    assert.equal(getDocumentImagePath(getDocumentImageColumns(fieldType, null)), null);
  }
  assert.equal(getDocumentImagePath({ aerodrome_permit_image_path: 'legacy/image' }), 'legacy/image');
});

test('visa and license options remain separate and selection is preserved or renamed', () => {
  const options = [{ id: 1, category: 'visa', name: 'Work' }, { id: 2, category: 'license', name: 'Heavy' }];
  assert.deepEqual(getDocumentSubtypeOptions(options, 'visa').map(item => item.name), ['Work']);
  assert.deepEqual(getDocumentSubtypeOptions(options, 'license').map(item => item.name), ['Heavy']);
  assert.equal(updateSubtypeSelection('', null, 'Work'), 'Work');
  assert.equal(updateSubtypeSelection('Existing', null, 'Work'), 'Existing');
  assert.equal(updateSubtypeSelection('Work', 'Work', 'Business'), 'Business');
  assert.equal(updateSubtypeSelection('Existing', 'Work', 'Business'), 'Existing');
});

test('document attachments accept only nonempty JPEG, PNG, WebP or PDF files up to 5 MB', () => {
  for (const type of ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']) {
    assert.equal(isValidDocumentAttachment({ type, size: 5 * 1024 * 1024 }), true);
    assert.equal(isValidDocumentAttachment({ type, size: 5 * 1024 * 1024 + 1 }), false);
    assert.equal(isValidDocumentAttachment({ type, size: 0 }), false);
  }
  assert.equal(isValidDocumentAttachment({ type: 'image/svg+xml', size: 1 }), false);
  assert.equal(isValidDocumentAttachment({ type: 'application/octet-stream', size: 1 }), false);
});

test('PDF previews distinguish selected files from saved PDF and legacy image paths', () => {
  assert.equal(isPdfDocumentAttachment({ type: 'application/pdf' }, '42/old-image'), true);
  assert.equal(isPdfDocumentAttachment({ type: 'image/png' }, '42/old.pdf'), false);
  assert.equal(isPdfDocumentAttachment(null, '42/new.pdf'), true);
  assert.equal(isPdfDocumentAttachment(null, '42/new.PDF'), true);
  assert.equal(isPdfDocumentAttachment(null, '42/legacy-image'), false);
  assert.equal(isPdfDocumentAttachment(null, null), false);
});

test('saved attachment paths preserve PDF preview identification', () => {
  const pdfPath = getDocumentAttachmentPath(42, 'unique-id', 'application/pdf');
  const imagePath = getDocumentAttachmentPath(42, 'different-id', 'image/png');
  assert.equal(pdfPath, '42/unique-id.pdf');
  assert.equal(imagePath, '42/different-id');
  assert.equal(isPdfDocumentAttachment(null, pdfPath), true);
  assert.equal(isPdfDocumentAttachment(null, imagePath), false);
});
