import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { handleAccountRequest } from '../supabase/functions/admin-manage-account/handler.ts';

const actor = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70401';
const target = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70402';
const config = { url: 'https://local.example.invalid', serviceKey: 'service-key' };
const makeRequest = () => new Request(`${config.url}/function`, {
  method: 'POST', headers: { authorization: 'Bearer test-session', 'content-type': 'application/json' },
  body: JSON.stringify({ action: 'delete', userId: target }),
});

test('account management requires exactly one system administrator role', async () => {
  for (const roles of [[], ['pending'], ['guest'], ['system_admin', 'guest'], ['system_admin', 'system_admin'], ['user']]) {
    let privilegedRequests = 0;
    const request: typeof fetch = async input => {
      const url = String(input);
      if (url.endsWith('/auth/v1/user')) return Response.json({ id: actor });
      if (url.includes('/user_roles?')) {
        assert.doesNotMatch(url, /role_name=eq|limit=/);
        return Response.json(roles.map(role_name => ({ role_name })));
      }
      privilegedRequests++;
      return Response.json({});
    };
    assert.equal((await handleAccountRequest(makeRequest(), config, request)).status, 403, roles.join(','));
    assert.equal(privilegedRequests, 0);
  }
  let deleted = false;
  const request: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: actor });
    if (url.includes('/user_roles?')) return Response.json([{ role_name: 'system_admin' }]);
    assert.equal(init?.method, 'DELETE');
    deleted = true;
    return Response.json({});
  };
  assert.equal((await handleAccountRequest(makeRequest(), config, request)).status, 200);
  assert.equal(deleted, true);
});
