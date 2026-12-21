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

test('PDF contains all seven day columns from a narrow viewport', { skip: !browser, timeout: 90000 }, async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'virtualfirehouse-calendar-pdf-'));
  const mockPath = normalizePath(resolve('tests', 'two-day-shift-calendar-mock.js'));
  const server = await createServer({
    configFile: false,
    cacheDir: join(workspace, 'vite-cache'),
    esbuild: { jsx: 'automatic' },
    optimizeDeps: { include: ['react', 'react/jsx-dev-runtime', 'react-dom/client', 'styled-components', 'jspdf', 'pdfjs-dist/build/pdf'] },
    server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'calendar-pdf-test',
      enforce: 'pre',
      resolveId(source, importer) {
        if (!importer || !normalizePath(importer).endsWith('/src/pages/Admin/Register/ShiftSystems.tsx')) return;
        if (source === '../../../lib/supabase') return mockPath;
        if (source === '../../../hooks/usePageImage') return '\0pdf-test-image';
        if (source === '../../../contexts/AuthContext') return '\0pdf-test-auth';
        if (source === 'react-router-dom') return '\0pdf-test-router';
        if (source === 'html2canvas') return '\0pdf-test-capture';
        if (source === '../../../utils/pdfReportHelper') return '\0pdf-test-helper';
      },
      load(id) {
        if (id === '\0pdf-test-image') return 'export const usePageImage = () => ({ imageUrl: null, loading: false });';
        if (id === '\0pdf-test-auth') return 'export const useAuth = () => ({ user: null, userProfile: null });';
        if (id === '\0pdf-test-router') return 'export const useNavigate = () => value => { window.pdfNavigation = value; };';
        if (id === '\0pdf-test-helper') return 'export const setupVFHStandardPDF = () => ({ tableStartY: 52, filename: "shift-calendar-test.pdf" });';
        if (id === '\0pdf-test-capture') return `import capture from '/node_modules/html2canvas/dist/html2canvas.esm.js';
export default (element, options) => capture(element, { ...options, onclone(doc, clone) {
  options.onclone(doc, clone);
  const bounds = clone.getBoundingClientRect();
  const grid = clone.querySelector('[data-calendar-grid]');
  window.pdfHeadingPresent = !!clone.querySelector('[data-calendar-heading]');
  window.pdfBadgeLabels = [...grid.querySelectorAll('[title]')].filter(el => el.title.includes('shift')).map(el => el.textContent);
  const cells = [...grid.children];
  const headers = cells.slice(0, 7).map(header => {
    const r = header.getBoundingClientRect();
    return { name: header.textContent, x: (r.left - bounds.left) + r.width / 2, y: (r.top - bounds.top) + 4 };
  });
  window.pdfCellLayouts = cells.slice(7).map(cell => {
    const rect = cell.getBoundingClientRect();
    const header = cell.firstElementChild.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, headerBottom: header.bottom,
      badges: [...cell.querySelectorAll('[title]')].filter(el => el.title.includes('shift')).map(el => {
        const box = el.getBoundingClientRect();
        return { name: el.title, top: box.top, bottom: box.bottom, left: box.left, right: box.right };
      }) };
  });
  const badges = cells.slice(7).flatMap((cell, index) => {
    if (index % 7 < 5) return [];
    return [...cell.querySelectorAll('[title]')].filter(badge => badge.title.includes('shift')).map(badge => {
      const r = badge.getBoundingClientRect();
      const color = doc.defaultView.getComputedStyle(badge).backgroundColor.match(/\\d+/g).slice(0, 3).map(Number);
      return { name: badge.title, x: r.left - bounds.left + 5, y: r.top - bounds.top + 5, width: r.width, height: r.height, color };
    });
  });
  window.pdfCapture = { width: bounds.width, height: bounds.height, headers, badges };
}});`;
      },
      configureServer(vite) {
        vite.middlewares.use('/__calendar-pdf-test', (_request, response) => {
          response.setHeader('Content-Type', 'text/html');
          response.end('<!doctype html><html><body><div id="root"></div><script type="module" src="/tests/shift-calendar-pdf-browser.jsx"></script></body></html>');
        });
      }
    }]
  });
  try {
    await server.listen();
    const address = server.httpServer.address();
    const { stdout } = await exec(browser, [
      '--headless', '--disable-gpu', '--no-sandbox', '--no-first-run', '--disable-extensions', '--window-size=700,900',
      `--user-data-dir=${join(workspace, 'browser')}`, '--virtual-time-budget=120000', '--dump-dom',
      `http://127.0.0.1:${address.port}/__calendar-pdf-test`
    ], { timeout: 70000, maxBuffer: 2 * 1024 * 1024 });
    const error = stdout.match(/data-error="([\s\S]*?)"/);
    const stage = stdout.match(/data-stage="([^"]*)"/);
    assert.ok(/data-result="pass"/.test(stdout), `Browser regression failed: ${error?.[1] || `unfinished at ${stage?.[1] || 'initialization'}`}`);
  } finally {
    await server.close();
    await rm(workspace, { recursive: true, force: true });
  }
});
