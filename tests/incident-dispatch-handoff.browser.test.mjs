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

test('call taking hands off to an active dispatch form', { skip: !browser, timeout: 90000 }, async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'virtualfirehouse-dispatch-test-'));
  const server = await createServer({
    configFile: false,
    cacheDir: join(workspace, 'vite-cache'),
    esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: ['react', 'react/jsx-dev-runtime', 'react-dom/client', 'styled-components'] },
    server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'dispatch-handoff-mocks',
      enforce: 'pre',
      resolveId(source, importer) {
        if (!importer || !/\/src\/pages\/Control\/(?:IncidentCall(?:Taking|Dispatching)|RespondingResources|IncidentNarrative|IncidentCasualtiesAndFatalities|IncidentPropertyInformation|IncidentDamageLossReporting|IncidentEquipmentUsed|IncidentRouteFinder|IncidentWeatherInformation|IncidentMultiMediaFiles)\.tsx$/.test(normalizePath(importer))) return;
        if (source === '../../lib/supabase') return '\0dispatch-test-db';
        if (source === '../../lib/utils') return '\0dispatch-test-utils';
        if (source === '../../hooks/usePageImage') return '\0dispatch-test-image';
        if (source === 'react-router-dom') return '\0dispatch-test-router';
      },
      load(id) {
        if (id === '\0dispatch-test-image') return 'export const usePageImage = () => ({ imageUrl: null, loading: false });';
        if (id === '\0dispatch-test-utils') return 'export const recordIncidentAudit = async () => {};';
        if (id === '\0dispatch-test-router') return 'const navigate = path => { window.testNavigation = path }; const location = { pathname: "/control/emergency-incident-logging/call-taking", state: null }; export const useNavigate = () => navigate; export const useLocation = () => location;';
        if (id === '\0dispatch-test-db') return `
          export const supabase = { from(table) {
            let inserted = false;
            let insertedRows = [];
            const q = { select() { return this }, in() { return this }, order() { return this }, eq() { return this }, neq() { return this }, limit() { return this }, delete() { return this },
              insert(rows) { inserted = true; insertedRows = rows; if (table === '03_ecc_03_01_Incident_Call_Taking') window.testCall = rows[0]; if (table === '03_ecc_03_08_Property_Information_Items') window.testProperties = rows; if (table === '03_ecc_03_06_Damage_Loss_Reporting_Items') window.testLosses = rows; if (table === '03_ecc_03_07_Equipment_Used') window.testEquipment = rows; if (table === '03_ecc_03_09_Incident_Route_Finder') window.testRoute = rows[0]; if (table === '03_ecc_03_10_Weather_Information') window.testWeather = rows[0]; if (table === '03_ecc_03_11_Multi_Media_Files') window.testMedia = rows; return this },
              upsert(rows) { if (table === '03_ecc_03_03_Responding_Resources') window.testResources = rows[0]; if (table === '03_ecc_03_04_Incident_Narrative') window.testNarrative = rows[0]; return this },
              then(resolve) {
                let data = [];
                if (!inserted && table === '03_ecc_03_01_Incident_Call_Taking' && window.testCall) data = [window.testCall];
                if (table === '03_ecc_03_02_Incident_Call_Dispatching' && window.testDispatch) data = [window.testDispatch];
                if (table === '02_admin_staff_1_registration') data = [{ staff_id: '1', first_name: 'Test', last_name: 'Dispatcher' }];
                if (table === '02_admin_register_fd3_stations') data = [{ id: 'station-1', fire_station_name: 'Station One', fire_station_building_number: '10', fire_station_street_name: 'Fire Road', fire_station_suburb: 'Central', fire_station_city: 'Test City' }];
                if (table === '03_ecc_03_03_Responding_Resources' && window.testResources && !window.testNoResources) data = [window.testResources];
                if (table === '03_ecc_02_duty_roster_01_station_assignments') data = [{ call_sign: 'Engine 1', vehicle_type: 'Engine', station_assignment: 'Station One' }];
                if (table === '03_ecc_03_11_Multi_Media_Files' && inserted) data = insertedRows.map((row, i) => ({ ...row, id: i + 1, uploaded_at: '2026-12-21T18:00:00Z' }));
                const error = (table === '03_ecc_03_02_Incident_Call_Dispatching' && window.testDispatchError) || (table === '03_ecc_03_03_Responding_Resources' && window.testResourceError) ? { message: 'Lookup failed' } : null;
                if (table === '03_ecc_03_03_Responding_Resources' && window.testDelayResources) return new Promise(done => setTimeout(() => done({ data, error }), 200)).then(resolve);
                return Promise.resolve({ data, error }).then(resolve);
              }
            }; return q;
          }, functions: { invoke(name, options) { if (name === 'casualties-crud') window.testCasualties = options.body; return Promise.resolve({ error: null }); } },
          auth: { getUser: async () => ({ data: { user: { id: 'test-user' } } }) },
          storage: { from: () => ({ upload: async (path, file) => { window.testUploads = [...(window.testUploads || []), { path, name: file.name }]; return { error: null }; }, remove: async paths => { window.testRemoved = paths; return { error: null }; }, getPublicUrl: path => ({ data: { publicUrl: 'https://example.test/' + path } }) }) },
          channel: () => ({ on() { return this }, subscribe() { return this } }), removeChannel: () => {} };
        `;
      },
      configureServer(vite) {
        vite.middlewares.use('/__dispatch-test', (_request, response) => {
          response.setHeader('Content-Type', 'text/html');
          response.end('<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div><script type="module" src="/tests/incident-dispatch-handoff-browser.jsx"></script></body></html>');
        });
      }
    }]
  });
  try {
    await server.listen();
    const address = server.httpServer.address();
    for (const width of [1600, 500]) {
      const { stdout } = await exec(browser, [
        '--headless', '--disable-gpu', '--no-sandbox', '--no-first-run', '--disable-extensions', `--window-size=${width},900`,
        `--user-data-dir=${join(workspace, `browser-${width}`)}`, '--virtual-time-budget=30000', '--dump-dom',
        `http://127.0.0.1:${address.port}/__dispatch-test`
      ], { timeout: 70000, maxBuffer: 2 * 1024 * 1024 });
      const error = stdout.match(/data-error="([\s\S]*?)"/);
      assert.ok(/data-result="pass"/.test(stdout), `Browser regression failed at ${width}px: ${error?.[1] || stdout.slice(0, 1000)}`);
    }
  } finally {
    await server.close();
    await rm(workspace, { recursive: true, force: true });
  }
});
