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

test('equipment and dropdown controls respect account roles', { skip: !browser, timeout: 90000 }, async () => {
  const workspace = await mkdtemp(join(process.cwd(), '.guest-equipment-dropdown-test-'));
  const server = await createServer({
    configFile: false, cacheDir: join(workspace, 'vite-cache'), esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: ['react', 'react/jsx-dev-runtime', 'react-dom/client', 'styled-components'] },
    server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'admin-list-mocks', enforce: 'pre',
      resolveId(source, importer) {
        if (!importer || !/\/src\/pages\/Admin\/(?:Register\/(?:EquipmentRegistered|StationRoomEquipment|VehicleDropdownManagement|EquipmentDropdownManagement)|HR\/LeaveRecords)\.tsx$/.test(normalizePath(importer))) return;
        if (source === '../../../lib/supabase') return '\0lists-db';
        if (source === '../../../lib/utils') return '\0lists-utils';
        if (source === '../../../hooks/useAccountRole') return '\0lists-role';
        if (source === '../../../contexts/AuthContext') return '\0lists-auth';
        if (source === '../../../hooks/useAdminCheck') return '\0lists-admin';
        if (source === '../../../hooks/usePageImage') return '\0lists-image';
        if (source === '../../../hooks/useDropdownCache') return '\0lists-dropdowns';
        if (source.includes('EquipmentOptionsModal') || source.includes('/UI/Toast')) return '\0lists-empty';
        if (source === 'react-router-dom') return '\0lists-router';
        if (source === 'jspdf') return '\0lists-pdf';
        if (source === 'jspdf-autotable') return '\0lists-table';
        if (source === '../../../utils/pdfReportHelper') return '\0lists-helper';
        if (source === '../../../utils/companyLogo') return '\0lists-logo';
      },
      load(id) {
        if (id === '\0lists-role') return 'export const useAccountRole = () => window.roleState;';
        if (id === '\0lists-utils') return 'export const formatSupabaseError = e => String(e); export const getCurrentLocalDate = () => new Date(); export const getStartOfDay = x => new Date(x); export const daysBetween = () => 1;';
        if (id === '\0lists-auth') return 'const user = { id: "test" }; export const useAuth = () => ({ user });';
        if (id === '\0lists-admin') return 'export const useAdminCheck = () => ({ isAdmin: !!window.admin, isSystemAdmin: false, loading: false });';
        if (id === '\0lists-image') return 'export const usePageImage = () => ({ imageUrl: null, loading: false });';
        if (id === '\0lists-router') return 'export const useNavigate = () => path => { window.navigation = path }; export const useLocation = () => ({ search: "" });';
        if (id === '\0lists-empty') return 'export default () => null;';
        if (id === '\0lists-pdf') return 'export default class jsPDF {}';
        if (id === '\0lists-table') return 'export default () => {};';
        if (id === '\0lists-helper') return 'export const setupVFHStandardPDF = () => {}; export const cleanupTrailingBlankPages = () => {}; export const applyFinalPageNumbers = () => {};';
        if (id === '\0lists-logo') return 'export const getPDFLogo = () => null;';
        if (id === '\0lists-dropdowns') return 'const d = { equipment_types: [], model_makes: [], manufacturers: [], location_departments: [] }; export const useEquipmentDropdowns = () => ({ dropdowns: d }); export const primeEquipmentDropdowns = async () => d; export const resolveOptionLabel = (_list, value) => ({ label: value });';
        if (id === '\0lists-db') return `
          const data = {
            '02_admin_register_fd4_vehicles': [{ id: 1, vehicle_callsign: 'F1', vehicle_type: 'Engine' }],
            '02_admin_register_fd80_equipment': [{ id: 1, equipment_name: 'Test Ladder' }],
            '02_admin_hr_04_leave_management': [{ id: 1, staff_id: 1, employee_name: 'Test Employee', employee_number: '123', employee_rank: 'Officer', leave_type: 'Annual Leave', first_leave_date: '2026-01-01', last_leave_date: '2026-01-02', total_leave_days: 2, file_url: 'certificate.pdf' }],
            fire_stations_vfh: [{ id: 1, fire_station_name: 'Station One' }],
            fire_station_rooms: [{ id: 'room-1', room_name: 'Engine Room' }],
            room_equipment: [{ id: 'eq-1', equipment_type_id: 'type-1', equipment_name: 'Hose', quantity: 2, condition_status: 'Good' }],
            equipment_types: [{ uuid_id: 'type-1', name: 'Hose', description: 'Gear' }],
            staff_basic_info: [{ staff_id: 1 }], user_roles: [{ role_name: 'administrator' }]
          };
          export const supabase = { auth: { getUser: async () => { if (window.holdAuth) { window.authStarted = true; await window.holdAuth; } return { data: { user: { id: 'test' } } }; } }, functions: { invoke: async (_name, options) => { if (options?.method && options.method !== 'GET') { window.writes++; if (window.holdWrite) { window.writeStarted = true; await window.holdWrite; } } return { data: { data: { callSigns: [{ id: 1, name: 'F1', active: true, created_at: '2026-01-01' }, { id: 2, name: 'F2', active: true, created_at: '2026-01-01' }], equipmentTypes: [{ id: 1, name: 'Ladder', active: true, created_at: '2026-01-01' }] } }, error: null }; } }, storage: { from: () => ({ upload: async () => { window.writes++; return { error: null }; }, getPublicUrl: () => ({ data: { publicUrl: '' } }) }) }, from(table) {
            let write = false; const q = { select() { return this }, order() { return this }, eq() { return this }, in() { return this }, limit() { return this },
              delete() { window.writes++; window.lastWrite = table + ':delete'; write = true; return this }, insert() { window.writes++; window.lastWrite = table + ':insert'; write = true; return this }, update() { window.writes++; window.lastWrite = table + ':update'; write = true; return this },
              single() { return Promise.resolve({ data: (data[table] || [])[0] || {}, error: null }) }, maybeSingle() { return this.single() },
              then(resolve) { return Promise.resolve({ data: write ? [] : data[table] || [], error: null }).then(resolve) }
            }; return q;
          } };
        `;
      },
      configureServer(vite) {
        vite.middlewares.use('/__guest_admin_lists', (_req, res) => {
          res.setHeader('Content-Type', 'text/html');
          res.end('<!doctype html><html><body><div id="root"></div><script>window.addEventListener("error", e => { document.body.dataset.result = "fail"; document.body.dataset.error = e.message; });</script><script type="module" src="/tests/guest-equipment-dropdown-browser.jsx"></script></body></html>');
        });
      }
    }]
  });
  try {
    await server.listen();
    const { stdout } = await exec(browser, ['--headless', '--disable-gpu', '--no-sandbox', '--no-first-run', '--disable-extensions', `--user-data-dir=${join(workspace, 'browser')}`, '--virtual-time-budget=30000', '--dump-dom', `http://127.0.0.1:${server.httpServer.address().port}/__guest_admin_lists`], { timeout: 70000, maxBuffer: 2 * 1024 * 1024 });
    assert.match(stdout, /data-result="pass"/, `Browser regression failed:\n${stdout}`);
  } finally {
    await server.close();
    await rm(workspace, { recursive: true, force: true });
  }
});
