import test from 'node:test';
import assert from 'node:assert/strict';
import { storeStaffCvPdf } from '../src/pages/Admin/Register/Staff/staffCvStorage.ts';
import { createStaffCvPdf } from '../src/pages/Admin/Register/Staff/staffCvPdf.ts';

function storageWithQuota(limit) {
  const data = new Map();
  return {
    get length() { return data.size; },
    key(index) { return [...data.keys()][index] ?? null; },
    getItem(key) { return data.get(key) ?? null; },
    removeItem(key) { data.delete(key); },
    setItem(key, value) {
      const next = new Map(data);
      next.set(key, value);
      const size = [...next].reduce((total, [name, content]) => total + name.length + content.length, 0);
      if (size > limit) throw new DOMException('Storage full', 'QuotaExceededError');
      data.set(key, value);
    }
  };
}

function objectUrls() {
  const created = [];
  const revoked = [];
  return {
    created,
    revoked,
    createObjectURL(blob) { created.push(blob); return 'blob:staff-report'; },
    revokeObjectURL(url) { revoked.push(url); }
  };
}

test('large PDFs use a small blob reference and retain viewer navigation context', () => {
  const storage = storageWithQuota(300);
  const urls = objectUrls();
  const blob = new Blob([new Uint8Array(6 * 1024 * 1024)], { type: 'application/pdf' });
  storeStaffCvPdf(blob, 'pdf_Staff_Record_1', storage, urls);
  assert.equal(storage.getItem('pdf_Staff_Record_1'), 'blob:staff-report');
  assert.equal(storage.getItem('pdf_source_path'), '/admin/register/staff/print-record');
  assert.equal(storage.getItem('pdf_source_section'), '/admin/register/staff/print-record');
  assert.equal(urls.created[0], blob);
  assert.deepEqual(urls.revoked, []);
});

test('stored blob URL serves the generated PDF bytes to the viewer', async () => {
  const storage = storageWithQuota(300);
  const pdf = createStaffCvPdf([{ title: 'Details', records: [[{ label: 'Name', value: 'Example' }]] }], { name: 'Example', employeeNumber: 'E1' }, '', { profile: null });
  const blob = pdf.output('blob');
  storeStaffCvPdf(blob, 'pdf_Staff_Record_2', storage);
  const url = storage.getItem('pdf_Staff_Record_2');
  try {
    const response = await fetch(url);
    assert.equal(response.status, 200);
    const downloaded = new Uint8Array(await response.arrayBuffer());
    assert.deepEqual(downloaded, new Uint8Array(await blob.arrayBuffer()));
    assert.equal(new TextDecoder().decode(downloaded.slice(0, 5)), '%PDF-');
  } finally {
    URL.revokeObjectURL(url);
  }
});

test('quota recovery removes only old staff CV data URIs', () => {
  const storage = storageWithQuota(350);
  storage.setItem('pdf_Staff_Record_old', `data:application/pdf;base64,${'a'.repeat(220)}`);
  storage.setItem('pdf_unrelated', 'keep');
  const urls = objectUrls();
  storeStaffCvPdf(new Blob(['pdf']), 'pdf_Staff_Record_new', storage, urls);
  assert.equal(storage.getItem('pdf_Staff_Record_old'), null);
  assert.equal(storage.getItem('pdf_unrelated'), 'keep');
  assert.equal(storage.getItem('pdf_Staff_Record_new'), 'blob:staff-report');
});

test('unrecoverable quota or storage errors clean up the new URL and report failure', () => {
  const storage = storageWithQuota(100);
  storage.setItem('unrelated', 'x'.repeat(65));
  const urls = objectUrls();
  assert.throws(() => storeStaffCvPdf(new Blob(['pdf']), 'pdf_Staff_Record_new', storage, urls), /session storage is full/i);
  assert.equal(storage.getItem('unrelated'), 'x'.repeat(65));
  assert.equal(storage.getItem('pdf_Staff_Record_new'), null);
  assert.deepEqual(urls.revoked, ['blob:staff-report']);

  const partial = storageWithQuota(70);
  const partialUrls = objectUrls();
  assert.throws(() => storeStaffCvPdf(new Blob(['pdf']), 'pdf_Staff_Record_new', partial, partialUrls), /session storage is full/i);
  assert.equal(partial.getItem('pdf_Staff_Record_new'), null);
  assert.deepEqual(partialUrls.revoked, ['blob:staff-report']);

  const blocked = storageWithQuota(1000);
  blocked.setItem = () => { throw new DOMException('Denied', 'SecurityError'); };
  const blockedUrls = objectUrls();
  assert.throws(() => storeStaffCvPdf(new Blob(['pdf']), 'pdf_Staff_Record_new', blocked, blockedUrls), /Denied/);
  assert.deepEqual(blockedUrls.revoked, ['blob:staff-report']);
});
