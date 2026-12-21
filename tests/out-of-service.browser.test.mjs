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

test('loads the latest out-of-service vehicles on initial page load', { skip: !browser, timeout: 90000 }, async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'virtualfirehouse-vehicles-test-'));
  const mockPath = normalizePath(resolve('tests', 'out-of-service-mock.js'));
  const server = await createServer({
    configFile: false,
    cacheDir: join(workspace, 'vite-cache'),
    esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: ['react', 'react/jsx-dev-runtime', 'react-dom/client', 'styled-components'] },
    server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'vehicles-test-mocks',
      enforce: 'pre',
      resolveId(source, importer) {
        if (!importer || !normalizePath(importer).endsWith('/src/pages/Control/VehiclesOutOfService.tsx')) return;
        if (source === '../../lib/supabase') return mockPath;
        if (source === '../../contexts/AuthContext') return '\0vehicles-auth';
        if (source === 'react-router-dom') return '\0vehicles-router';
        if (source === 'jspdf') return '\0vehicles-jspdf';
        if (source === 'jspdf-autotable') return '\0vehicles-autotable';
        if (source === '../../utils/pdfReportHelper') return '\0vehicles-pdf-helper';
        if (source === '../../utils/companyLogo') return '\0vehicles-logo';
      },
      load(id) {
        if (id === '\0vehicles-auth') return 'export const useAuth = () => ({ user: { id: "test" }, userProfile: null, loading: false });';
        if (id === '\0vehicles-router') return 'export const useNavigate = () => () => {};';
        if (id === '\0vehicles-jspdf') return 'export default class jsPDF {}';
        if (id === '\0vehicles-autotable') return 'export default () => {};';
        if (id === '\0vehicles-pdf-helper') return 'export const setupVFHStandardPDF = () => {};';
        if (id === '\0vehicles-logo') return 'export const getCompanyLogo = () => null;';
      },
      configureServer(vite) {
        vite.middlewares.use('/__vehicles-test', (_request, response) => {
          response.setHeader('Content-Type', 'text/html');
          response.end('<!doctype html><html><body><div id="root"></div><script>window.addEventListener("error", e => { document.body.dataset.result = "fail"; document.body.dataset.error = e.message; });</script><script type="module" src="/tests/out-of-service-browser.jsx"></script></body></html>');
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
      `http://127.0.0.1:${address.port}/__vehicles-test`
    ], { timeout: 70000, maxBuffer: 2 * 1024 * 1024 });
    assert.match(stdout, /data-result="pass"/, `Browser regression failed:\n${stdout}`);
  } finally {
    await server.close();
    await rm(workspace, { recursive: true, force: true });
  }
});
