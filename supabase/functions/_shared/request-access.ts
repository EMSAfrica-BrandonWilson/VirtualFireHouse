import { checkWriteAccess, type WriteAccessResult } from './write-access.ts';

type WriteAccessDenied = { allowed: false; status: 401 | 403 | 503; message: string };
const isWriteAccessDenied = (result: WriteAccessResult): result is WriteAccessDenied => 'message' in result;

type Fetcher = typeof fetch;
type AccessMode = 'read' | 'write';
type RequestAccessResult = { allowed: true; role: 'guest' | 'user' | 'administrator' | 'system_admin' }
  | { allowed: false; status: 401 | 403 | 503; message: string };

export async function checkRequestAccess(
  req: Request,
  url: string,
  serviceKey: string,
  mode: AccessMode,
  request: Fetcher = fetch,
): Promise<RequestAccessResult> {
  const authorization = req.headers.get('authorization');
  if (!authorization || !/^Bearer \S+$/i.test(authorization)) {
    return { allowed: false, status: 401, message: 'A valid user session is required.' };
  }
  if (!url || !serviceKey) return { allowed: false, status: 503, message: 'Unable to verify user permissions.' };
  try {
    const identityResponse = await request(`${url}/auth/v1/user`, {
      headers: { apikey: serviceKey, Authorization: authorization }, signal: AbortSignal.timeout(15000),
    });
    if (!identityResponse.ok) {
      return identityResponse.status >= 500
        ? { allowed: false, status: 503, message: 'Unable to verify user permissions.' }
        : { allowed: false, status: 401, message: 'A valid user session is required.' };
    }
    const identity: unknown = await identityResponse.json();
    if (!identity || typeof identity !== 'object' || !('id' in identity)
      || typeof identity.id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identity.id)) {
      return { allowed: false, status: 401, message: 'A valid user session is required.' };
    }
    const userId = identity.id;
    const rolesResponse = await request(`${url}/rest/v1/user_roles?user_id=eq.${encodeURIComponent(userId)}&select=role_name`, {
      headers: { apikey: serviceKey }, signal: AbortSignal.timeout(15000),
    });
    if (!rolesResponse.ok) return { allowed: false, status: 503, message: 'Unable to verify user permissions.' };
    const data: unknown = await rolesResponse.json();
    if (!Array.isArray(data) || data.some(row => !row || typeof row !== 'object' || typeof row.role_name !== 'string')) {
      return { allowed: false, status: 503, message: 'Unable to verify user permissions.' };
    }
    const roles: string[] = data.map(row => row.role_name);
    if (mode === 'read' && roles.length === 1 && roles[0] === 'guest') return { allowed: true, role: 'guest' };
    const result = await checkWriteAccess(async () => ({ userId, error: null }), async () => ({ roles, error: null }));
    if (isWriteAccessDenied(result)) return result;
    const role = roles[0] ?? 'user';
    if (role === 'user' || role === 'administrator' || role === 'system_admin') return { allowed: true, role };
    return { allowed: false, status: 503, message: 'Unable to verify user permissions.' };
  } catch (error) {
    console.error('Unable to verify Edge Function permissions:', error);
    return { allowed: false, status: 503, message: 'Unable to verify user permissions.' };
  }
}
