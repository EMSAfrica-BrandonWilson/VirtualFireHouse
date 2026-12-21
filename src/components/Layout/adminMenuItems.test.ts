import assert from 'node:assert/strict';
import { test } from 'node:test';
import { systemAdminEntry, systemAdminMenuItems } from './adminMenuItems';

test('system administrators see the section entry and its own menu', () => {
  assert.deepEqual(systemAdminEntry(true), [
    { name: 'system-admin', path: '/admin/system-admin', text: 'System Administrator' },
  ]);
  assert.deepEqual(systemAdminMenuItems(true), [
    { name: 'system-admin-overview', path: '/admin/system-admin', text: 'System Administrator' },
    { name: 'staff-batch-update', path: '/admin/system-admin/batch-update', text: 'Batch Update' },
    { name: 'bulk-staff-import', path: '/admin/system-admin/bulk-staff-import', text: 'Bulk Staff Import' },
    { name: 'user-role-management', path: '/admin/system-admin/user-role-management', text: 'User Role Management' },
  ]);
});

test('other users cannot see the system administrator entry or section items', () => {
  assert.deepEqual(systemAdminEntry(false), []);
  assert.deepEqual(systemAdminMenuItems(false), []);
});
