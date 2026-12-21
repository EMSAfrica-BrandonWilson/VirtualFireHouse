export const systemAdminEntry = (isSystemAdmin: boolean) => isSystemAdmin ? [
  { name: 'system-admin', path: '/admin/system-admin', text: 'System Administrator' },
] : [];

export const systemAdminMenuItems = (isSystemAdmin: boolean) => isSystemAdmin ? [
  { name: 'system-admin-overview', path: '/admin/system-admin', text: 'System Administrator' },
  { name: 'staff-batch-update', path: '/admin/system-admin/batch-update', text: 'Batch Update' },
  { name: 'bulk-staff-import', path: '/admin/system-admin/bulk-staff-import', text: 'Bulk Staff Import' },
  { name: 'user-role-management', path: '/admin/system-admin/user-role-management', text: 'User Role Management' },
] : [];
