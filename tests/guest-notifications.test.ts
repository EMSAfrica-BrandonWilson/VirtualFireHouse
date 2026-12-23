import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { handleGuestNotifications } from '../supabase/functions/guest-registration-notifications/handler';

const config = {
  supabaseUrl: 'https://local.example.invalid', serviceKey: 'test-service-key', schedulerSecret: 'test-scheduler-secret',
  resendApiKey: 'test-email-key', emailFrom: 'noreply@example.invalid', metaToken: 'test-meta-token', metaPhoneId: '12345', metaApiVersion: 'v22.0',
  metaTemplate: 'registration_request', metaLanguage: 'en',
};
const delivery = {
  delivery_id: 1, lease_id: 'test-lease', channel: 'email', recipient_email: 'admin@example.invalid',
  whatsapp_phone: '+15555550123', registrant_email: 'new@example.invalid', registrant_name: 'Test User',
};
const response = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });

function mockWorker(jobs: unknown[], providerStatus = 200, providerBody: unknown = {}) {
  const finishes: Array<Record<string, unknown>> = [];
  const providerRequests: Array<{ url: string; body: Record<string, unknown> }> = [];
  const rpcHeaders: Headers[] = [];
  const request: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.includes('/rest/v1/rpc/')) rpcHeaders.push(new Headers(init?.headers));
    if (url.endsWith('/guest_notifications_expand')) return response(1);
    if (url.endsWith('/guest_notification_claim')) return response(jobs.length ? [jobs.shift()] : []);
    if (url.endsWith('/guest_notification_finish')) {
      finishes.push(JSON.parse(String(init?.body)));
      return response(true);
    }
    providerRequests.push({ url, body: JSON.parse(String(init?.body)) });
    return response(providerBody, providerStatus);
  };
  return { request, finishes, providerRequests, rpcHeaders };
}
const workerRequest = (authorization = `Bearer ${config.schedulerSecret}`) => new Request('https://local.example.invalid/worker', {
  method: 'POST', headers: { authorization },
});

test('accepts only the dedicated scheduler secret, not public or service-role credentials', async () => {
  const mock = mockWorker([]);
  for (const authorization of ['', 'Bearer test-anon-key', `Bearer ${config.serviceKey}`, 'Bearer incorrect']) {
    const result = await handleGuestNotifications(workerRequest(authorization), config, mock.request);
    assert.equal(result.status, 401);
  }
  assert.equal(mock.providerRequests.length, 0);
  assert.equal(mock.finishes.length, 0);
});

test('sends email and WhatsApp across bounded scheduler invocations', async () => {
  const mock = mockWorker([delivery, { ...delivery, delivery_id: 2, lease_id: 'lease-two', channel: 'whatsapp' }]);
  const first = await handleGuestNotifications(workerRequest(), config, mock.request);
  const second = await handleGuestNotifications(workerRequest(), config, mock.request);
  assert.equal(first.status, 200);
  assert.deepEqual(await first.json(), { sent: 1, failed: 0 });
  assert.equal(second.status, 200);
  assert.deepEqual(await second.json(), { sent: 1, failed: 0 });
  assert.deepEqual(mock.finishes.map(f => f.success), [true, true]);
  assert.equal(mock.providerRequests[0].url, 'https://api.resend.com/emails');
  assert.equal(mock.providerRequests[1].url, 'https://graph.facebook.com/v22.0/12345/messages');
  assert.equal(mock.providerRequests[1].body.to, '15555550123');
  assert.equal(mock.rpcHeaders.length, 6);
  for (const headers of mock.rpcHeaders) {
    assert.equal(headers.get('apikey'), config.serviceKey);
    assert.equal(headers.has('authorization'), false);
  }
});

test('retains failed provider deliveries for retry without returning credentials', async () => {
  const mock = mockWorker([delivery], 429);
  const result = await handleGuestNotifications(workerRequest(), config, mock.request);
  assert.equal(result.status, 503);
  assert.equal(mock.finishes[0].success, false);
  assert.equal(mock.finishes[0].error_message, 'Email provider returned HTTP 429.');
  const body = await result.text();
  assert.ok(!body.includes(config.serviceKey));
  assert.ok(!body.includes(config.resendApiKey));
});

test('records only numeric WhatsApp provider error codes', async () => {
  const mock = mockWorker([{ ...delivery, channel: 'whatsapp' }], 400, {
    error: { code: 132000, error_subcode: 2494002, message: 'private-provider-details' },
  });
  const result = await handleGuestNotifications(workerRequest(), config, mock.request);
  assert.equal(result.status, 503);
  assert.equal(mock.finishes[0].success, false);
  assert.equal(mock.finishes[0].error_message, 'WhatsApp provider returned HTTP 400, code 132000, subcode 2494002.');
  assert.ok(!JSON.stringify(mock.finishes).includes('private-provider-details'));
});

test('does not trust nonnumeric WhatsApp provider error codes', async () => {
  const mock = mockWorker([{ ...delivery, channel: 'whatsapp' }], 400, {
    error: { code: 'private-provider-details', error_subcode: -1 },
  });
  const result = await handleGuestNotifications(workerRequest(), config, mock.request);
  assert.equal(result.status, 503);
  assert.equal(mock.finishes[0].error_message, 'WhatsApp provider returned HTTP 400.');
});

test('reports missing WhatsApp configuration as retryable failure', async () => {
  const mock = mockWorker([{ ...delivery, channel: 'whatsapp', whatsapp_phone: null }]);
  const result = await handleGuestNotifications(workerRequest(), config, mock.request);
  assert.equal(result.status, 503);
  assert.equal(mock.finishes[0].success, false);
  assert.equal(mock.finishes[0].error_message, 'WhatsApp notification is not configured.');
  assert.equal(mock.providerRequests.length, 0);
});
