import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { createServer, normalizePath } from 'vite';

const exec = promisify(execFile);
const browser = [process.env.BROWSER_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find(path => path && existsSync(path));

test('notification settings show email-only status and report RPC errors', { skip: !browser, timeout: 90000 }, async () => {
  const workspace = await mkdtemp(join(process.cwd(), '.guest-notification-settings-test-'));
  const server = await createServer({
    configFile: false, cacheDir: join(workspace, 'vite-cache'), esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: ['react', 'react/jsx-dev-runtime', 'react-dom/client', 'styled-components'] },
    server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'notification-settings-mocks', enforce: 'pre',
      resolveId(source, importer) {
        if (importer && /\/src\/components\/Admin\/GuestNotificationSettings\.tsx$/.test(normalizePath(importer)) && source === '../../lib/supabase') return '\0notification-settings-db';
      },
      load(id) {
        if (id === '\0notification-settings-db') return `
          export const supabase = { async rpc(name) {
            if (name === 'guest_notification_status') return window.statusError
              ? { data: null, error: window.statusError }
              : { data: [{ enabled: true, whatsapp_phone: null, pending_count: 0, failed_count: 0, unassigned_count: 0, last_error: null }], error: null };
            throw new Error('Unexpected RPC: ' + name);
          } };
        `;
      },
      configureServer(vite) {
        vite.middlewares.use('/__guest_notification_settings', (_req, res) => {
          res.setHeader('Content-Type', 'text/html');
          res.end('<!doctype html><html><body><div id="root"></div><script type="module" src="/tests/guest-notification-settings-browser.jsx"></script></body></html>');
        });
      }
    }]
  });
  try {
    await server.listen();
    const { stdout } = await exec(browser, ['--headless', '--disable-gpu', '--no-sandbox', '--no-first-run', '--disable-extensions', `--user-data-dir=${join(workspace, 'browser')}`, '--virtual-time-budget=30000', '--dump-dom', `http://127.0.0.1:${server.httpServer.address().port}/__guest_notification_settings`], { timeout: 70000, maxBuffer: 2 * 1024 * 1024 });
    assert.match(stdout, /data-result="pass"/, `Browser regression failed:\n${stdout}`);
  } finally {
    await server.close();
    await rm(workspace, { recursive: true, force: true });
  }
});
