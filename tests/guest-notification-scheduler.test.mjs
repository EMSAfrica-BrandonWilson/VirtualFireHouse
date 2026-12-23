import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { load } from 'js-yaml';
import { runGuestNotificationScheduler } from '../scripts/run-guest-notification-scheduler.mjs';

const secret = 'scheduler-secret-test-only';
const env = {
  GUEST_NOTIFICATION_PROJECT_URL: 'https://test-project.supabase.co',
  GUEST_NOTIFICATION_ANON_KEY: 'public-anon-test-key',
  GUEST_NOTIFICATION_SCHEDULER_SECRET: secret,
};
const createLogger = () => {
  const messages = [];
  return { messages, info: (value) => messages.push(String(value)), error: (value) => messages.push(String(value)) };
};

test('GitHub workflow is opt-in with least privilege and a pinned checkout action', async () => {
  const workflow = load(await readFile(new URL('../.github/workflows/guest-notification-scheduler.yml', import.meta.url), 'utf8'));
  assert.deepEqual(workflow.on.schedule, [{ cron: '*/5 * * * *' }]);
  assert.equal(workflow.jobs['invoke-worker'].if, "vars.GUEST_NOTIFICATION_SCHEDULER_ENABLED == 'true'");
  assert.deepEqual(workflow.permissions, { contents: 'read' });
  assert.equal(workflow.jobs['invoke-worker']['timeout-minutes'], 2);
  const [checkout, invoke] = workflow.jobs['invoke-worker'].steps;
  assert.equal(checkout.uses, 'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1');
  assert.equal(checkout.with['persist-credentials'], false);
  assert.match(invoke.run, /run-guest-notification-scheduler\.mjs/);
  assert.equal(invoke.env.GUEST_NOTIFICATION_SCHEDULER_SECRET, '${{ secrets.GUEST_NOTIFICATION_SCHEDULER_SECRET }}');
  assert.equal(invoke.env.GUEST_NOTIFICATION_PROJECT_URL, '${{ vars.GUEST_NOTIFICATION_PROJECT_URL }}');
});

test('invokes only the worker endpoint and never logs request credentials', async () => {
  const logger = createLogger();
  let called;
  const status = await runGuestNotificationScheduler({
    env,
    logger,
    fetchImpl: async (url, options) => {
      called = { url, options };
      return Response.json({ sent: 1, failed: 0 });
    },
  });
  assert.equal(status, 0);
  assert.equal(called.url, 'https://test-project.supabase.co/functions/v1/guest-registration-notifications');
  assert.equal(called.options.method, 'POST');
  assert.equal(called.options.headers.apikey, env.GUEST_NOTIFICATION_ANON_KEY);
  assert.equal(called.options.headers.authorization, `Bearer ${secret}`);
  assert.equal(called.options.signal.aborted, false);
  assert.ok(logger.messages.every((message) => !message.includes(secret) && !message.includes(env.GUEST_NOTIFICATION_ANON_KEY)));
});

test('fails closed for absent configuration, unsafe URLs, HTTP errors, malformed results, and network failures', async () => {
  const errors = [];
  const logger = { info() {}, error: (message) => errors.push(String(message)) };
  let calls = 0;
  assert.equal(await runGuestNotificationScheduler({ env: { ...env, GUEST_NOTIFICATION_SCHEDULER_SECRET: '' }, logger, fetchImpl: async () => { calls++; } }), 1);
  assert.equal(await runGuestNotificationScheduler({ env: { ...env, GUEST_NOTIFICATION_PROJECT_URL: 'http://test-project.supabase.co' }, logger, fetchImpl: async () => { calls++; } }), 1);
  assert.equal(await runGuestNotificationScheduler({ env: { ...env, GUEST_NOTIFICATION_PROJECT_URL: 'https://attacker.example.invalid' }, logger, fetchImpl: async () => { calls++; } }), 1);
  assert.equal(calls, 0);

  for (const fetchImpl of [
    async () => new Response(secret, { status: 503 }),
    async () => Response.json({ sent: 0, failed: 1 }),
    async () => { throw new Error(`request failed with ${secret}`); },
  ]) {
    assert.equal(await runGuestNotificationScheduler({ env, logger, fetchImpl }), 1);
  }
  assert.ok(errors.every((message) => !message.includes(secret)));
});
