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
const browser = [process.env.BROWSER_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/chromium', '/usr/bin/google-chrome'].find(path => path && existsSync(path));

test('displays the selectable six-day calendar with the correct crews and times', { skip: !browser, timeout: 90000 }, async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'virtualfirehouse-six-day-test-'));
  const mockPath = normalizePath(resolve('tests', 'two-day-shift-calendar-mock.js'));
  const server = await createServer({
    configFile: false,
    cacheDir: join(workspace, 'vite-cache'),
    esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: ['react', 'react/jsx-dev-runtime', 'react-dom/client', 'styled-components'] },
    server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'six-day-calendar-mocks',
      enforce: 'pre',
      resolveId(source, importer) {
        if (!importer || !normalizePath(importer).endsWith('/src/pages/Admin/Register/ShiftSystems.tsx')) return;
        if (source === '../../../lib/supabase') return mockPath;
        if (source === '../../../hooks/usePageImage') return '\0six-day-image';
        if (source === '../../../contexts/AuthContext') return '\0six-day-auth';
        if (source === 'react-router-dom') return '\0six-day-router';
        if (source === 'jspdf') return '\0six-day-pdf';
        if (source === 'html2canvas') return '\0six-day-canvas';
        if (source === '../../../utils/pdfReportHelper') return '\0six-day-helper';
      },
      load(id) {
        if (id === '\0six-day-image') return 'export const usePageImage = () => ({ imageUrl: null, loading: false });';
        if (id === '\0six-day-auth') return 'export const useAuth = () => ({ user: null, userProfile: null });';
        if (id === '\0six-day-router') return 'export const useNavigate = () => () => {};';
        if (id === '\0six-day-pdf') return 'export default class jsPDF {}';
        if (id === '\0six-day-canvas') return 'export default () => {};';
        if (id === '\0six-day-helper') return 'export const setupVFHStandardPDF = () => {};';
      },
      configureServer(vite) {
        vite.middlewares.use('/__six-day-test', (_request, response) => {
          response.setHeader('Content-Type', 'text/html');
          response.end('<!doctype html><html><body><div id="root"></div><script type="module" src="/tests/two-day-shift-calendar-browser.jsx"></script></body></html>');
        });
      }
    }]
  });
  try {
    await server.listen();
    const address = server.httpServer.address();
    const { stdout } = await exec(browser, [
      '--headless', '--disable-gpu', '--no-sandbox', '--no-first-run', '--disable-extensions', '--window-size=1600,900',
      `--user-data-dir=${join(workspace, 'browser')}`, '--virtual-time-budget=20000', '--dump-dom',
      `http://127.0.0.1:${address.port}/__six-day-test`
    ], { timeout: 70000, maxBuffer: 2 * 1024 * 1024 });
    assert.match(stdout, /data-result="pass"/, `Browser regression failed:\n${stdout}`);
  } finally {
    await server.close();
    await rm(workspace, { recursive: true, force: true });
  }
});
