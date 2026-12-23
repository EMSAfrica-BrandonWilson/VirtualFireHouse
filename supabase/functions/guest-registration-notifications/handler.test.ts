import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleGuestNotifications } from './handler.ts';

const config = {
  supabaseUrl: 'https://project.example.invalid',
  serviceKey: 'internal-service-key',
  schedulerSecret: 'scheduler-only-secret',
  resendApiKey: 'resend-test-key',
  emailFrom: 'notifications@example.invalid',
  metaToken: '',
  metaPhoneId: '',
  metaApiVersion: '',
  metaTemplate: '',
  metaLanguage: '',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const request = (authorization: string) => new Request('https://project.example.invalid/functions/v1/guest-registration-notifications', {
  method: 'POST',
  headers: { authorization, 'Content-Type': 'application/json' },
});

test('rejects missing, public, and incorrect credentials before accessing the outbox', async () => {
  let calls = 0;
  const fetcher: typeof fetch = async () => { calls++; return json({}); };

  for (const authorization of ['', 'Bearer public-anon-key', 'Bearer internal-service-key', 'Bearer incorrect']) {
    const response = await handleGuestNotifications(request(authorization), config, fetcher);
    assert.equal(response.status, 401);
  }
  assert.equal(calls, 0);

  const unconfigured = await handleGuestNotifications(request('Bearer scheduler-only-secret'), { ...config, schedulerSecret: '' }, fetcher);
  assert.equal(unconfigured.status, 503);
  assert.equal(calls, 0);
});

test('processes a bounded delivery using the internal service key only for database RPCs', async () => {
  const requests: { url: string; headers: Headers }[] = [];
  const fetcher: typeof fetch = async (url, init) => {
    requests.push({ url: String(url), headers: new Headers(init?.headers) });
    if (requests.length === 1) return json(1);
    if (requests.length === 2) return json([{
      delivery_id: 42,
      lease_id: 'lease-id',
      channel: 'email',
      recipient_email: 'admin@example.invalid',
      whatsapp_phone: null,
      registrant_email: 'guest@example.invalid',
      registrant_name: 'Test Guest',
    }]);
    if (requests.length === 3) return json({ id: 'provider-message' });
    return json(true);
  };

  const response = await handleGuestNotifications(request('Bearer scheduler-only-secret'), config, fetcher);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { sent: 1, failed: 0 });
  assert.equal(requests.length, 4);
  for (const rpc of [requests[0], requests[1], requests[3]]) {
    assert.match(rpc.url, /\/rest\/v1\/rpc\//);
    assert.equal(rpc.headers.get('apikey'), config.serviceKey);
    assert.equal(rpc.headers.has('authorization'), false);
  }
  assert.equal(requests[2].url, 'https://api.resend.com/emails');
  assert.equal(requests[2].headers.get('authorization'), 'Bearer resend-test-key');
});
