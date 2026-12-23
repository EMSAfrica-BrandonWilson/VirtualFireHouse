import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { createServer, normalizePath } from 'vite';

const exec = promisify(execFile);
const browser = [process.env.BROWSER_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/chromium', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(path => path && existsSync(path));

test('background authentication refresh preserves forms and rechecks authorization', { skip: !browser, timeout: 90000 }, async () => {
  const mockPath = normalizePath(resolve('tests', 'auth-refresh-supabase-mock.js'));
  const workspace = await mkdtemp(join(tmpdir(), 'virtualfirehouse-auth-test-'));
  const server = await createServer({
    configFile: false,
    cacheDir: join(workspace, 'vite-cache'),
    esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom/client', 'react-router-dom'] },
    server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'auth-refresh-test-mocks',
      enforce: 'pre',
      resolveId(source, importer) {
        if (source === '../lib/supabase' && importer && /\/(contexts\/AuthContext|hooks\/useSystemAdminAccess)\.tsx?$/.test(normalizePath(importer))) return mockPath;
        if (source === '../lib/utils' && importer && /\/contexts\/AuthContext\.tsx$/.test(normalizePath(importer))) return '\0auth-refresh-utils';
        if (source === '../pages/AccessDenied' && importer && /\/components\/(ProtectedRoute|SystemAdminRoute)\.tsx$/.test(normalizePath(importer))) return '\0auth-refresh-access-denied';
      },
      load(id) {
        if (id === '\0auth-refresh-utils') return 'export const formatDateTimeReadable = date => date.toISOString();';
        if (id === '\0auth-refresh-access-denied') return 'import React from "react"; export const AccessDenied = () => React.createElement("p", null, "Access denied");';
      },
      configureServer(vite) {
        vite.middlewares.use('/__auth-refresh-test', (_request, response) => {
          response.setHeader('Content-Type', 'text/html');
          response.end('<!doctype html><html><body><div id="root"></div><script>window.addEventListener("error", e => { document.body.dataset.result = "fail"; document.body.dataset.error = e.message || "Module loading failed"; }); window.addEventListener("unhandledrejection", e => { document.body.dataset.result = "fail"; document.body.dataset.error = String(e.reason); });</script><script type="module" src="/tests/auth-refresh-browser.jsx"></script></body></html>');
        });
      }
    }]
  });
  try {
    await server.listen();
    const address = server.httpServer.address();
    const { stdout } = await exec(browser, [
      '--headless', '--disable-gpu', '--no-sandbox', '--no-first-run', '--disable-extensions',
      `--user-data-dir=${join(workspace, 'browser')}`, '--virtual-time-budget=20000', '--dump-dom',
      `http://127.0.0.1:${address.port}/__auth-refresh-test`
    ], { timeout: 70000, maxBuffer: 2 * 1024 * 1024 });
    assert.match(stdout, /data-result="pass"/, `Browser regression failed:\n${stdout}`);
  } finally {
    await server.close();
    await rm(workspace, { recursive: true, force: true });
  }
});
