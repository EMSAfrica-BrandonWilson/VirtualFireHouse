import { checkRequestAccess } from './request-access.ts';
import type { WriteAccessResult } from './write-access.ts';

type Fetcher = typeof fetch;

export async function checkPageImageReadAccess(
  req: Request,
  url: string,
  serviceKey: string,
  pageName: string,
  request: Fetcher = fetch,
): Promise<WriteAccessResult> {
  if (!url || !serviceKey) return { allowed: false, status: 503, message: 'Unable to verify page image access.' };
  try {
    const settingsResponse = await request(`${url}/rest/v1/guest_access_settings?singleton=eq.true&select=enabled`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      signal: AbortSignal.timeout(15000),
    });
    if (!settingsResponse.ok) return { allowed: false, status: 503, message: 'Unable to verify page image access.' };
    const settings: unknown = await settingsResponse.json();
    if (!Array.isArray(settings) || settings.length !== 1 || typeof settings[0]?.enabled !== 'boolean') {
      return { allowed: false, status: 503, message: 'Unable to verify page image access.' };
    }
    if (!settings[0].enabled) return { allowed: true };

    const access = await checkRequestAccess(req, url, serviceKey, 'read', request);
    if (!('message' in access) || access.status !== 403 || pageName.trim().toLowerCase() !== 'home') return access;

    const authorization = req.headers.get('authorization');
    if (!authorization) return access;
    const identityResponse = await request(`${url}/auth/v1/user`, {
      headers: { apikey: serviceKey, Authorization: authorization },
      signal: AbortSignal.timeout(15000),
    });
    if (!identityResponse.ok) return access;
    const identity: unknown = await identityResponse.json();
    if (!identity || typeof identity !== 'object' || !('id' in identity) || typeof identity.id !== 'string'
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identity.id)) return access;

    const rolesResponse = await request(`${url}/rest/v1/user_roles?user_id=eq.${encodeURIComponent(identity.id)}&select=role_name`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      signal: AbortSignal.timeout(15000),
    });
    if (!rolesResponse.ok) return access;
    const rows: unknown = await rolesResponse.json();
    if (Array.isArray(rows) && rows.length === 1 && rows[0]?.role_name === 'pending') return { allowed: true };
    return access;
  } catch (error) {
    console.error('Unable to verify page image access:', error);
    return { allowed: false, status: 503, message: 'Unable to verify page image access.' };
  }
}
