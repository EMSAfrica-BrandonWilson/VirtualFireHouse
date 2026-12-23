import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { createServer, normalizePath } from 'vite';

const exec = promisify(execFile);
const browser = [process.env.BROWSER_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/chromium', '/usr/bin/google-chrome'].find(path => path && existsSync(path));

test('shows the selected incident number beside the call-taking heading', { skip: !browser, timeout: 90000 }, async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'virtualfirehouse-call-header-'));
  const server = await createServer({
    configFile: false,
    cacheDir: join(workspace, 'vite-cache'),
    esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: ['react', 'react/jsx-dev-runtime', 'react-dom/client', 'styled-components'] },
    server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'incident-header-test',
      enforce: 'pre',
      resolveId(source, importer) {
        if (importer && normalizePath(importer).endsWith('/src/hooks/useAccountRole.ts') && source === '../contexts/AuthContext') return '\0incident-header-auth';
        if (!importer || !normalizePath(importer).endsWith('/src/pages/Control/IncidentCallTaking.tsx')) return;
        if (source === '../../lib/supabase') return '\0incident-header-db';
        if (source === '../../hooks/usePageImage') return '\0incident-header-image';
        if (source === '../../contexts/AuthContext') return '\0incident-header-auth';
        if (source === 'react-router-dom') return '\0incident-header-router';
      },
      load(id) {
        if (id === '\0incident-header-image') return 'export const usePageImage = () => ({ imageUrl: null, loading: false });';
        if (id === '\0incident-header-auth') return 'export const useAuth = () => ({ user: { id: "test-user" }, session: { access_token: "test-token" }, accountRole: "system_admin", accountRoleLoading: false, accountRoleRefreshing: false, accountRoleError: null, loading: false, getDisplayName: () => "Test" });';
        if (id === '\0incident-header-router') return 'const selectedIncident = { incidentNumber: "2026-12-21 13:45:00 0001", incidentDate: "2026-12-21", incidentTime: "13:45" }; const location = { pathname: "/control/emergency-incident-logging/call-taking", state: { selectedIncident } }; window.selectTestIncident = () => { location.state = { selectedIncident } }; const navigate = () => { location.state = null }; export const useNavigate = () => navigate; export const useLocation = () => location;';
        if (id === '\0incident-header-db') return 'export const supabase = { from(table) { let excluded = "", inserted = false; const q = { select() { return this }, in() { return this }, order() { return this }, eq() { return this }, neq(_column, value) { excluded = value; return this }, limit() { return this }, insert(rows) { inserted = true; window.testCancellation = rows[0]; return this }, then(resolve) { const error = window.testFailedTable === table ? { message: "Lookup failed" } : null; let data = window.testBlockedTable === table ? [{ incident_number: "blocked" }] : []; if (!inserted && table === "03_ecc_03_05_Incident_Cancellations" && window.testCancellation && window.testCancellation.cancel_reason !== excluded) data = [window.testCancellation]; return Promise.resolve({ data, error }).then(resolve) } }; return q } };';
      },
      configureServer(vite) {
        vite.middlewares.use('/__incident-header-test', (_request, response) => {
          response.setHeader('Content-Type', 'text/html');
          response.end('<!doctype html><html><body><div id="root"></div><script type="module" src="/tests/incident-call-taking-header-browser.jsx"></script></body></html>');
        });
      }
    }]
  });
  try {
    await server.listen();
    const address = server.httpServer.address();
    const { stdout, stderr } = await exec(browser, [
      '--headless', '--disable-gpu', '--no-sandbox', '--no-first-run', '--disable-extensions', '--window-size=1600,900',
      `--user-data-dir=${join(workspace, 'browser')}`, '--virtual-time-budget=20000', '--dump-dom',
      `http://127.0.0.1:${address.port}/__incident-header-test`
    ], { timeout: 70000, maxBuffer: 2 * 1024 * 1024 });
    const error = stdout.match(/data-error="([\s\S]*?)"/);
    assert.ok(/data-result="pass"/.test(stdout), `Browser regression failed: ${error?.[1] || stderr || stdout.slice(0, 1000)}`);
  } finally {
    await server.close();
    await rm(workspace, { recursive: true, force: true });
  }
});
