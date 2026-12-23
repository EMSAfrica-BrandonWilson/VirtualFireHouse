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

test('registration and leave pages enforce read-only account roles', { skip: !browser, timeout: 90000 }, async () => {
  const workspace = await mkdtemp(join(process.cwd(), '.guest-registration-test-'));
  const server = await createServer({
    configFile: false, cacheDir: join(workspace, 'vite-cache'),
    esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: ['react', 'react/jsx-dev-runtime', 'react-dom/client', 'styled-components'] },
    server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'registration-role-mocks', enforce: 'pre',
      resolveId(source, importer) {
        if (!importer || !/\/src\/pages\/Admin\/(?:Register\/(?:VehicleEnhanced|Equipment)|HR\/LeaveRecording)\.tsx$/.test(normalizePath(importer))) return;
        if (source === '../../../lib/supabase') return '\0registration-db';
        if (source === '../../../hooks/useAccountRole') return '\0registration-role';
        if (source === '../../../hooks/usePageImage') return '\0registration-image';
        if (source === '../../../hooks/useDropdownCache') return '\0registration-dropdowns';
        if (source === '../../../lib/utils') return '\0registration-utils';
        if (source === '../../../components/UI/Toast' || source.endsWith('OptionsModal')) return '\0registration-modal';
        if (source === 'react-router-dom') return '\0registration-router';
      },
      load(id) {
        if (id === '\0registration-role') return 'export const useAccountRole = () => window.roleState;';
        if (id === '\0registration-image') return 'export const usePageImage = () => ({ imageUrl: null, loading: false });';
        if (id === '\0registration-router') return 'export const useNavigate = () => () => {};';
        if (id === '\0registration-modal') return 'export default () => null;';
        if (id === '\0registration-utils') return 'export const formatSupabaseError = e => String(e);';
        if (id === '\0registration-dropdowns') return 'const d = { equipment_types: [], model_makes: [], manufacturers: [], location_departments: [] }; export const useEquipmentDropdowns = () => ({ dropdowns: d, loading: false }); export const primeEquipmentDropdowns = async () => d; export const resolveOptionLabel = (_list, value) => ({ label: value });';
        if (id === '\0registration-db') return `
          export const isSupabaseFallback = false;
          export const supabase = { auth: { getUser: async () => ({ data: { user: { id: 'test' } } }) }, functions: { invoke: async () => ({ data: { data: [] }, error: null }) }, storage: { from: () => ({ upload: async () => { window.writes++; return { error: null }; }, getPublicUrl: () => ({ data: { publicUrl: '' } }) }) }, from(table) {
            let duplicate = false, write = false;
            const q = { select() { return this }, order() { return this }, eq() { return this }, neq() { return this }, limit() { return this }, ilike() { duplicate = true; return this },
              insert() { window.writes++; write = true; return this }, update() { window.writes++; write = true; return this },
              single() { return Promise.resolve({ data: write ? {} : null, error: null }); }, maybeSingle() { return Promise.resolve({ data: null, error: null }); },
              then(resolve) { if (duplicate && window.holdDuplicate) { window.duplicateStarted = true; return window.holdDuplicate.then(() => ({ data: [], error: null })).then(resolve); } return Promise.resolve({ data: [], error: null }).then(resolve); }
            }; return q;
          } };
        `;
      },
      configureServer(vite) {
        vite.middlewares.use('/__guest_registration', (_req, res) => {
          res.setHeader('Content-Type', 'text/html');
          res.end('<!doctype html><html><body><div id="root"></div><script type="module" src="/tests/guest-registration-pages-browser.jsx"></script></body></html>');
        });
      }
    }]
  });
  try {
    await server.listen();
    const { stdout } = await exec(browser, ['--headless', '--disable-gpu', '--no-sandbox', '--no-first-run', '--disable-extensions', `--user-data-dir=${join(workspace, 'browser')}`, '--virtual-time-budget=30000', '--dump-dom', `http://127.0.0.1:${server.httpServer.address().port}/__guest_registration`], { timeout: 70000, maxBuffer: 2 * 1024 * 1024 });
    assert.match(stdout, /data-result="pass"/, `Browser regression failed:\n${stdout}`);
  } finally {
    await server.close();
    await rm(workspace, { recursive: true, force: true });
  }
});
