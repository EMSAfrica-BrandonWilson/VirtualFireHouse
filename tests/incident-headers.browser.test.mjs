import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { createServer } from 'vite';

const exec = promisify(execFile);
const browser = [process.env.BROWSER_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/chromium', '/usr/bin/google-chrome'].find(path => path && existsSync(path));

test('all incident pages render a consistent incident header', { skip: !browser, timeout: 90000 }, async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'virtualfirehouse-incident-headers-'));
  const server = await createServer({
    configFile: false,
    cacheDir: join(workspace, 'vite-cache'),
    esbuild: { jsx: 'automatic' },
    server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'incident-headers-test',
      enforce: 'pre',
      resolveId(source) {
        if (source.endsWith('/supabase')) return '\0incident-test-db';
        if (source.endsWith('/hooks/usePageImage')) return '\0incident-test-image';
        if (source.endsWith('/contexts/AuthContext')) return '\0incident-test-auth';
        if (source === 'react-router-dom') return '\0incident-test-router';
      },
      load(id) {
        if (id === '\0incident-test-image') return 'export const usePageImage = () => ({ imageUrl: null, loading: false });';
        if (id === '\0incident-test-auth') return 'export const useAuth = () => ({ user: { id: "test-user" }, session: { access_token: "test-token" }, accountRole: "system_admin", accountRoleLoading: false, accountRoleRefreshing: false, accountRoleError: null, loading: false, profile: null, getDisplayName: () => "Test" });';
        if (id === '\0incident-test-router') return 'const navigate = () => {}; const location = { pathname: "/control/emergency-incident-logging/call-taking", state: null }; export const useNavigate = () => navigate; export const useLocation = () => location;';
        if (id === '\0incident-test-db') return 'const q = new Proxy({}, { get(_target, key) { if (key === "then") return resolve => Promise.resolve({ data: [], error: null }).then(resolve); if (key === "maybeSingle" || key === "single") return () => Promise.resolve({ data: null, error: null }); return () => q; } }); export const supabase = { from: () => q, channel: () => q, removeChannel: () => {}, auth: { getUser: async () => ({ data: { user: null }, error: null }) } };';
      },
      configureServer(vite) {
        vite.middlewares.use('/__incident-headers-test', (_request, response) => {
          response.setHeader('Content-Type', 'text/html');
          response.end('<!doctype html><html><body><div id="root"></div><script type="module" src="/tests/incident-headers-browser.jsx"></script></body></html>');
        });
      }
    }]
  });
  try {
    await server.listen();
    const address = server.httpServer.address();
    const { stdout } = await exec(browser, [
      '--headless', '--disable-gpu', '--no-sandbox', '--no-first-run', '--disable-extensions', '--window-size=1600,900',
      `--user-data-dir=${join(workspace, 'browser')}`, '--virtual-time-budget=30000', '--dump-dom',
      `http://127.0.0.1:${address.port}/__incident-headers-test`
    ], { timeout: 70000, maxBuffer: 2 * 1024 * 1024 });
    const error = stdout.match(/data-error="([\s\S]*?)"/);
    assert.ok(/data-result="pass"/.test(stdout), `Browser regression failed: ${error?.[1] || stdout.slice(0, 1000)}`);
  } finally {
    await server.close();
    await rm(workspace, { recursive: true, force: true });
  }
});
