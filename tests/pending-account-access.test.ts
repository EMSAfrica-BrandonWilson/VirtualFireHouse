import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { canGuestUserVisit, canPendingUserVisit } from '../src/lib/accountAccess';

test('pending users can visit Home and the guestbook', () => {
  for (const path of ['/', '/vision', '/mission', '/contact-us', '/guestbook', '/privacy']) {
    assert.equal(canPendingUserVisit(path), true, path);
  }
});

test('pending users cannot visit operational or system administration routes', () => {
  for (const path of ['/admin', '/admin/system-admin', '/control', '/control/emergency-incident-logging', '/account/manage', '/pdf-viewer/secret', '/guestbook/extra']) {
    assert.equal(canPendingUserVisit(path), false, path);
  }
});

test('guests cannot visit any system administration route', () => {
  for (const path of ['/admin/system-admin', '/admin/system-admin/users', '/admin/system-administration']) {
    assert.equal(canGuestUserVisit(path), false, path);
  }
  for (const path of ['/admin', '/control/emergency-incident-logging', '/guestbook']) {
    assert.equal(canGuestUserVisit(path), true, path);
  }
});
