import { strict as assert } from 'node:assert';
import { test } from 'node:test';

type Handler = (request: Request) => Promise<Response>;

test('email endpoint preserves disabled behavior and denies restricted accounts when enabled', async () => {
  const originalFetch = globalThis.fetch;
  const previousDeno = Object.getOwnPropertyDescriptor(globalThis, 'Deno');
  let captured: Handler | undefined;
  let enabled = false;
  let role = 'pending';
  let settingsAvailable = true;
  let providerStatus = 200;
  let sent = 0;
  Object.defineProperty(globalThis, 'Deno', { configurable: true, value: {
    serve: (handler: Handler) => { captured = handler; },
    env: { get: (name: string) => name === 'SUPABASE_URL' ? 'https://local.example.invalid' : name === 'RESEND_API_KEY' ? 'resend-key' : 'service-key' },
  } });
  globalThis.fetch = async input => {
    const url = String(input);
    if (url.includes('/guest_access_settings?')) return settingsAvailable ? Response.json([{ enabled }]) : Response.json({}, { status: 503 });
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: 'eacb8b21-4f82-47a3-b7d8-6c77e9c70401' });
    if (url.includes('/user_roles?')) return Response.json([{ role_name: role }]);
    if (url === 'https://api.resend.com/emails') { sent++; return Response.json({ id: 'test' }, { status: providerStatus }); }
    throw new Error(`Unexpected request: ${url}`);
  };
  try {
    await import('../supabase/functions/email-pdf/index.ts');
    assert.ok(captured);
    const invoke = (authorization?: string) => captured!(new Request('https://local.example.invalid/function', {
      method: 'POST', headers: { ...(authorization ? { authorization } : {}), 'content-type': 'application/json' },
      body: JSON.stringify({ to: 'recipient@example.invalid', message: 'Test' }),
    }));
    assert.equal((await invoke()).status, 200);
    assert.equal(sent, 1);
    enabled = true;
    assert.equal((await invoke()).status, 401);
    assert.equal((await invoke('Bearer session')).status, 403);
    role = 'guest';
    assert.equal((await invoke('Bearer session')).status, 403);
    assert.equal(sent, 1);
    role = 'user';
    assert.equal((await invoke('Bearer session')).status, 200);
    assert.equal(sent, 2);
    providerStatus = 403;
    const rejected = await invoke('Bearer session');
    assert.equal(rejected.status, 500);
    assert.match(JSON.stringify(await rejected.json()), /provider rejected/i);
    assert.equal(sent, 3);
    settingsAvailable = false;
    assert.equal((await invoke('Bearer session')).status, 503);
    assert.equal(sent, 3);
  } finally {
    globalThis.fetch = originalFetch;
    if (previousDeno) Object.defineProperty(globalThis, 'Deno', previousDeno);
    else Reflect.deleteProperty(globalThis, 'Deno');
  }
});
