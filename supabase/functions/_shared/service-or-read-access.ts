import { checkRequestAccess } from './request-access.ts';
import type { WriteAccessResult } from './write-access.ts';

export async function checkServiceOrReadAccess(
  req: Request,
  url: string,
  serviceKey: string,
  request: typeof fetch = fetch,
): Promise<WriteAccessResult> {
  if (!url || !serviceKey) return { allowed: false, status: 503, message: 'Unable to verify user permissions.' };
  if (req.headers.get('authorization') === `Bearer ${serviceKey}`) return { allowed: true };
  return checkRequestAccess(req, url, serviceKey, 'read', request);
}
