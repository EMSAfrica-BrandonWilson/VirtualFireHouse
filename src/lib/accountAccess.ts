const pendingHomePaths = new Set([
  '/', '/vision', '/mission', '/intro', '/summary', '/fd-way', '/philosophy', '/rules',
  '/about-us', '/about', '/contact-us', '/contact', '/guestbook', '/about-emsa',
  '/terms', '/trademarks', '/privacy', '/visitor-statistics', '/login', '/register', '/access-denied',
]);

export const canPendingUserVisit = (pathname: string): boolean => pendingHomePaths.has(pathname);

export const canGuestUserVisit = (pathname: string): boolean => !pathname.startsWith('/admin/system-admin');

export type IncidentAccountRole = 'pending' | 'guest' | 'user' | 'administrator' | 'system_admin';

export const isIncidentWorkflowReadOnly = (
  role: IncidentAccountRole | null,
  loading = false,
  error: string | null = null
): boolean => loading || !!error || !role || role === 'guest' || role === 'pending';
