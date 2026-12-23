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

test('vehicle pages keep read-only roles from editing or copying records', { skip: !browser, timeout: 90000 }, async () => {
  const workspace = await mkdtemp(join(process.cwd(), '.guest-vehicle-test-'));
  const server = await createServer({
    configFile: false,
    cacheDir: join(workspace, 'vite-cache'),
    esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: ['react', 'react/jsx-dev-runtime', 'react-dom/client', 'styled-components'] },
    server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'vehicle-role-mocks', enforce: 'pre',
      resolveId(source, importer) {
        if (!importer || !/\/src\/pages\/Control\/(VehicleStationAssignment|VehiclesOutOfService)\.tsx$/.test(normalizePath(importer))) return;
        if (source === '../../lib/supabase') return '\0vehicle-db';
        if (source === '../../hooks/useAccountRole') return '\0vehicle-role';
        if (source === '../../contexts/AuthContext') return '\0vehicle-auth';
        if (source === '../../hooks/usePageImage') return '\0vehicle-image';
        if (source === 'react-router-dom') return '\0vehicle-router';
        if (source === 'jspdf') return '\0vehicle-pdf';
        if (source === 'jspdf-autotable') return '\0vehicle-table';
        if (source === '../../utils/pdfReportHelper') return '\0vehicle-helper';
        if (source === '../../utils/companyLogo') return '\0vehicle-logo';
      },
      load(id) {
        if (id === '\0vehicle-role') return 'export const useAccountRole = () => window.roleState;';
        if (id === '\0vehicle-auth') return 'export const useAuth = () => ({ user: { id: "test" }, userProfile: null, loading: false });';
        if (id === '\0vehicle-image') return 'export const usePageImage = () => ({ imageUrl: null, loading: false });';
        if (id === '\0vehicle-router') return 'export const useNavigate = () => () => {};';
        if (id === '\0vehicle-pdf') return 'export default class jsPDF {}';
        if (id === '\0vehicle-table') return 'export default () => {};';
        if (id === '\0vehicle-helper') return 'export const setupVFHStandardPDF = () => {};';
        if (id === '\0vehicle-logo') return 'export const getCompanyLogo = () => null;';
        if (id === '\0vehicle-db') return `
          const today = new Date().toISOString().slice(0, 10);
          const old = '2020-01-01';
          const assignment = { id: 1, vehicle_id: 1, call_sign: 'F1', status: 'Out of Service', readiness: 'At Station', station_assignment: 'Main Fire Station', assignment_date: old, updated_at: old };
          const record = { id: 1, record_date: old, vehicles_data: [{ id: '1', call_sign: 'F1', vehicle_number: 'F1', reason_text: 'Previous maintenance' }] };
          export const supabase = { auth: { getSession: async () => ({ data: { session: null } }) }, functions: { invoke: async () => ({ data: {}, error: null }) }, from(table) {
            let date, lt = false, write = false, rows;
            const q = { select() { return this }, eq(_key, value) { date = value; return this }, lt() { lt = true; return this }, order() { return this }, limit() { return this },
              upsert(value) { window.writes++; write = true; rows = value; return this }, insert(value) { window.writes++; write = true; rows = value; return this }, update(value) { window.writes++; write = true; rows = value; return this },
              single() { return Promise.resolve(write ? { data: { ...record, ...rows }, error: null } : { data: null, error: { code: 'PGRST116' } }) },
              maybeSingle() { return Promise.resolve({ data: null, error: null }) },
              then(resolve) { let data = []; if (write) data = Array.isArray(rows) ? rows : [rows]; else if (table === '02_admin_register_fd4_vehicles') data = [{ id: '1', call_sign: 'F1' }]; else if (table === '03_ecc_02_duty_roster_01_station_assignments' && window.page === 'station' && (lt || date !== today)) data = [assignment]; else if (table === 'daily_vehicle_records' && lt) data = [record]; return Promise.resolve({ data, error: null }).then(resolve) }
            }; return q;
          } };
        `;
      },
      configureServer(vite) {
        vite.middlewares.use('/__guest_vehicles', (_req, res) => {
          res.setHeader('Content-Type', 'text/html');
          res.end('<!doctype html><html><body><div id="root"></div><script type="module" src="/tests/guest-vehicle-pages-browser.jsx"></script></body></html>');
        });
      }
    }]
  });
  try {
    await server.listen();
    const { stdout } = await exec(browser, ['--headless', '--disable-gpu', '--no-sandbox', '--no-first-run', '--disable-extensions', `--user-data-dir=${join(workspace, 'browser')}`, '--virtual-time-budget=30000', '--dump-dom', `http://127.0.0.1:${server.httpServer.address().port}/__guest_vehicles`], { timeout: 70000, maxBuffer: 2 * 1024 * 1024 });
    assert.match(stdout, /data-result="pass"/, `Browser regression failed:\n${stdout}`);
  } finally {
    await server.close();
    await rm(workspace, { recursive: true, force: true });
  }
});
