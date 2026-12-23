import { checkRequestAccess } from './request-access.ts';
import type { WriteAccessResult } from './write-access.ts';

export async function checkGuestFeatureWriteAccess(
  req: Request,
  url: string,
  serviceKey: string,
  request: typeof fetch = fetch,
): Promise<WriteAccessResult> {
  if (!url || !serviceKey) return { allowed: false, status: 503, message: 'Unable to verify guest access settings.' };
  try {
    const response = await request(`${url}/rest/v1/guest_access_settings?singleton=eq.true&select=enabled`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }, signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return { allowed: false, status: 503, message: 'Unable to verify guest access settings.' };
    const settings: unknown = await response.json();
    if (!Array.isArray(settings) || settings.length !== 1 || typeof settings[0]?.enabled !== 'boolean') {
      return { allowed: false, status: 503, message: 'Unable to verify guest access settings.' };
    }
    if (!settings[0].enabled) return { allowed: true };
    return await checkRequestAccess(req, url, serviceKey, 'write', request);
  } catch (error) {
    console.error('Unable to verify guest access settings:', error);
    return { allowed: false, status: 503, message: 'Unable to verify guest access settings.' };
  }
}
