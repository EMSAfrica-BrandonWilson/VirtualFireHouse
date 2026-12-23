type Fetcher = typeof fetch;
type Config = { url: string; serviceKey: string };

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, message: string, extra: Record<string, unknown> = {}) =>
  new Response(JSON.stringify(status < 400 ? { message, ...extra } : { error: { message }, ...extra }), {
    status, headers: { ...cors, 'Content-Type': 'application/json' },
  });

const readError = async (response: Response): Promise<string> => {
  const body: unknown = await response.json().catch(() => null);
  if (body && typeof body === 'object') {
    for (const key of ['msg', 'message', 'error_description', 'error']) {
      if (key in body && typeof body[key as keyof typeof body] === 'string') return body[key as keyof typeof body] as string;
    }
  }
  return `Request failed (HTTP ${response.status}).`;
};

const isRole = (value: unknown): value is 'user' | 'administrator' | 'system_admin' =>
  value === 'user' || value === 'administrator' || value === 'system_admin';
const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export async function handleAccountRequest(req: Request, config: Config, request: Fetcher = fetch): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return reply(405, 'Only POST requests are supported.');
  if (!config.url || !config.serviceKey) return reply(500, 'Account management is not configured.');
  const authorization = req.headers.get('authorization');
  if (!authorization || !/^Bearer \S+$/i.test(authorization)) return reply(401, 'Sign in to manage accounts.');

  const serviceHeaders = { apikey: config.serviceKey, Authorization: `Bearer ${config.serviceKey}`, 'Content-Type': 'application/json' };
  try {
    const identityResponse = await request(`${config.url}/auth/v1/user`, { headers: { apikey: config.serviceKey, Authorization: authorization } });
    if (!identityResponse.ok) return reply(401, 'Your session is invalid or expired.');
    const identity: unknown = await identityResponse.json();
    if (!identity || typeof identity !== 'object' || !('id' in identity) || !isUuid(identity.id)) return reply(401, 'Unable to verify your identity.');
    const actorId = identity.id;
    const rolesResponse = await request(`${config.url}/rest/v1/user_roles?user_id=eq.${actorId}&select=role_name`, { headers: serviceHeaders });
    if (!rolesResponse.ok) return reply(500, `Unable to verify system administrator access: ${await readError(rolesResponse)}`);
    const roles: unknown = await rolesResponse.json();
    if (!Array.isArray(roles) || roles.some(role => !role || typeof role !== 'object' || typeof role.role_name !== 'string')) {
      return reply(500, 'Unable to verify system administrator access.');
    }
    if (roles.length !== 1 || roles[0].role_name !== 'system_admin') return reply(403, 'Only system administrators can manage accounts.');

    let body: unknown;
    try { body = await req.json(); } catch { return reply(400, 'Invalid request body.'); }
    if (!body || typeof body !== 'object' || !('action' in body)) return reply(400, 'An action is required.');
    if (body.action !== 'create' && body.action !== 'update' && body.action !== 'delete') return reply(400, 'Invalid action.');
    const action = body.action;
    if (action !== 'create' && (!('userId' in body) || !isUuid(body.userId))) return reply(400, 'A valid user ID is required.');
    const userId = 'userId' in body && isUuid(body.userId) ? body.userId : '';
    if (action === 'delete' && userId === actorId) return reply(403, 'You cannot delete your own account.');

    if (action === 'delete') {
      const response = await request(`${config.url}/auth/v1/admin/users/${userId}`, { method: 'DELETE', headers: serviceHeaders });
      if (!response.ok) return reply(response.status >= 500 ? 500 : 400, `Account was not deleted: ${await readError(response)}. Existing records may prevent deletion.`);
      return reply(200, 'User deleted successfully.');
    }

    const email = 'email' in body && typeof body.email === 'string' ? body.email.trim() : '';
    const password = 'password' in body && typeof body.password === 'string' ? body.password : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, 'A valid email address is required.');
    if ((action === 'create' || password) && password.length < 6) return reply(400, 'Password must be at least 6 characters long.');
    if (action === 'update' && 'role' in body) return reply(400, 'Change roles using the role selector, separately from account details.');
    const initialRole = 'role' in body ? body.role : undefined;
    if (action === 'create' && !isRole(initialRole)) return reply(400, 'A valid initial role is required.');

    const payload: { email: string; password?: string; email_confirm?: boolean } = { email };
    if (password) payload.password = password;
    if (action === 'create') payload.email_confirm = true;
    const target = action === 'create' ? '' : `/${userId}`;
    const response = await request(`${config.url}/auth/v1/admin/users${target}`, {
      method: action === 'create' ? 'POST' : 'PUT', headers: serviceHeaders, body: JSON.stringify(payload),
    });
    if (!response.ok) return reply(response.status >= 500 ? 500 : 400, `Account was not ${action === 'create' ? 'created' : 'updated'}: ${await readError(response)}`);
    if (action === 'update') return reply(200, 'User updated successfully.');

    const created: unknown = await response.json();
    if (!created || typeof created !== 'object' || !('id' in created) || !isUuid(created.id)) {
      return reply(500, 'The account may have been created, but its ID was not returned. Refresh the user list before retrying.');
    }
    let cause = 'The saved role could not be confirmed.';
    try {
      const roleResponse = await request(`${config.url}/rest/v1/rpc/system_admin_set_user_role`, {
        method: 'POST', headers: { ...serviceHeaders, Authorization: authorization },
        body: JSON.stringify({ target_user_id: created.id, new_role: initialRole }),
      });
      if (roleResponse.ok && await roleResponse.json() === initialRole) return reply(200, 'User created successfully.');
      if (!roleResponse.ok) cause = await readError(roleResponse);
    } catch (error) {
      console.error('Unable to confirm initial role:', error);
    }
    try {
      const rollback = await request(`${config.url}/auth/v1/admin/users/${created.id}`, { method: 'DELETE', headers: serviceHeaders });
      if (rollback.ok) return reply(500, `The account was not retained because its role could not be assigned: ${cause}`);
      cause += ` Cleanup failed: ${await readError(rollback)}.`;
    } catch (error) {
      console.error('Unable to confirm account cleanup:', error);
      cause += ' Cleanup could not be confirmed.';
    }
    return reply(500, `The account was created, but its role could not be confirmed. ${cause} Refresh the list and resolve the account manually.`);
  } catch (error) {
    console.error('Account management request failed:', error);
    return reply(500, 'The operation could not be confirmed. Refresh the user list before retrying.');
  }
}
