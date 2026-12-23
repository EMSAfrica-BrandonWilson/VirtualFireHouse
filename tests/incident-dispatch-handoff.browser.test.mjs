import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { createServer, normalizePath } from 'vite';

const exec = promisify(execFile);
const browser = [process.env.BROWSER_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/chromium', '/usr/bin/google-chrome'].find(path => path && existsSync(path));

test('incident handoff and read-only workflow browser regressions', { skip: !browser, timeout: 150000 }, async () => {
  const workspace = await mkdtemp(join(process.cwd(), '.dispatch-test-'));
  const server = await createServer({
    configFile: false,
    cacheDir: join(workspace, 'vite-cache'),
    esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: ['react', 'react/jsx-dev-runtime', 'react-dom/client', 'styled-components', 'pdfjs-dist'] },
    server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'dispatch-handoff-mocks',
      enforce: 'pre',
      resolveId(source, importer) {
        if (importer && /\/src\/components\/PDFViewer\/PDFJSViewer\.tsx$/.test(normalizePath(importer))) {
          if (source === 'react-router-dom') return '\0dispatch-test-router';
          if (source === '../../lib/supabase') return '\0dispatch-test-db';
          if (source === '../../hooks/useAccountRole') return '\0dispatch-test-role';
        }
        if (!importer || !/\/src\/pages\/Control\/(?:IncidentCall(?:Taking|Dispatching)|RespondingResources|IncidentNarrative|IncidentCasualtiesAndFatalities|IncidentPropertyInformation|IncidentDamageLossReporting|IncidentEquipmentUsed|IncidentRouteFinder|IncidentWeatherInformation|IncidentMultiMediaFiles|IncidentRecordLockStatus|IncidentReport)\.tsx$/.test(normalizePath(importer))) return;
        if (source === '../../lib/supabase') return '\0dispatch-test-db';
        if (source === '../../lib/utils') return '\0dispatch-test-utils';
        if (source === '../../utils/companyLogo') return '\0dispatch-test-logo';
        if (source === '../../contexts/AuthContext') return '\0dispatch-test-auth';
        if (source === '../../hooks/usePageImage') return '\0dispatch-test-image';
        if (source === '../../hooks/useAccountRole') return '\0dispatch-test-role';
        if (source === 'react-router-dom') return '\0dispatch-test-router';
      },
      load(id) {
        if (id === '\0dispatch-test-role') return 'export const useAccountRole = () => window.testRoleState || ({ userId: "test-user", role: window.testRole || "user", loading: false, refreshing: false, error: null });';
        if (id === '\0dispatch-test-image') return 'export const usePageImage = () => ({ imageUrl: null, loading: false });';
        if (id === '\0dispatch-test-logo') return 'export const getCompanyLogo = async () => "";';
        if (id === '\0dispatch-test-auth') return 'export const useAuth = () => ({ getDisplayName: () => "Test User" });';
        if (id === '\0dispatch-test-utils') return 'export const recordIncidentAudit = async () => {}; export const formatDateTimeReadable = value => String(value); export const formatDateTime = value => value.toISOString();';
        if (id === '\0dispatch-test-router') return 'const navigate = (path, options) => { window.testNavigation = path; if (options?.replace && window.testLocation) window.testLocation = { pathname: path, state: options.state }; }; export const useNavigate = () => navigate; export const useLocation = () => window.testLocation || ({ pathname: "/control/emergency-incident-logging/call-taking", state: null });';
        if (id === '\0dispatch-test-db') return `
          export const supabase = { from(table) {
            let inserted = false;
            let insertedRows = [];
            let reading = false;
            const q = { select() { reading = true; return this }, in() { return this }, order() { return this }, eq() { return this }, neq() { return this }, limit() { return this }, delete() { window.testWriteCount = (window.testWriteCount || 0) + 1; return this },
              single() { return Promise.resolve({ data: null, error: null }); },
              maybeSingle() {
                if (window.testReportData && table.startsWith('03_ecc_03_')) { const result = { data: window.testReportData[table] ?? null, error: window.testReportError === table ? { message: 'read failed' } : null }; return window.testReportHold ? window.testReportHold.then(() => result) : Promise.resolve(result); }
                let data = null, error = null;
                if (table === '03_ecc_03_05_Casualties_&_Fatalities') { data = window.testGuestCasualties; error = window.testGuestCasualtiesError; }
                if (table === '03_ecc_03_03_Responding_Resources') { data = window.testGuestResources; error = window.testGuestResourcesError; }
                if (table === '03_ecc_03_04_Incident_Narrative') { data = window.testGuestNarrative; error = window.testGuestNarrativeError; }
                if (table === '03_ecc_03_08_Property_Information') { data = window.testGuestPropertyParent; error = window.testGuestPropertyParentError; }
                if (table === '03_ecc_03_10_Weather_Information') { data = window.testGuestWeather; error = window.testGuestWeatherError; }
                if (table === '03_ecc_03_01_Incident_Call_Taking') { data = window.testGuestCall; error = window.testGuestCallError; }
                if (table === '03_ecc_03_13_Record_Lock_Status') { data = window.testGuestLock; error = window.testGuestLockError; }
                const result = { data: data || null, error: error || null };
                return new Promise(resolve => setTimeout(() => resolve(result), window.testGuestReadDelay || 0));
              },
              insert(rows) { window.testWriteCount = (window.testWriteCount || 0) + 1; inserted = true; insertedRows = rows; if (table === '03_ecc_03_01_Incident_Call_Taking') window.testCall = rows[0]; if (table === '03_ecc_03_08_Property_Information_Items') window.testProperties = rows; if (table === '03_ecc_03_06_Damage_Loss_Reporting_Items') window.testLosses = rows; if (table === '03_ecc_03_07_Equipment_Used') window.testEquipment = rows; if (table === '03_ecc_03_09_Incident_Route_Finder') window.testRoute = rows[0]; if (table === '03_ecc_03_10_Weather_Information') window.testWeather = rows[0]; if (table === '03_ecc_03_11_Multi_Media_Files') window.testMedia = rows; return this },
              upsert(rows) { window.testWriteCount = (window.testWriteCount || 0) + 1; if (table === '03_ecc_03_03_Responding_Resources') window.testResources = rows[0]; if (table === '03_ecc_03_04_Incident_Narrative') window.testNarrative = rows[0]; return this },
              then(resolve) {
                if (reading && window.testReportData && table.startsWith('03_ecc_03_')) { const result = { data: window.testReportData[table] ?? [], error: window.testReportError === table ? { message: 'read failed' } : null }; return (window.testReportHold || Promise.resolve()).then(() => result).then(resolve); }
                let data = [];
                if (!inserted && table === '03_ecc_03_01_Incident_Call_Taking' && window.testCall) data = [window.testCall];
                if (table === '03_ecc_03_02_Incident_Call_Dispatching' && window.testDispatch) data = [window.testDispatch];
                if (table === '02_admin_staff_1_registration') data = [{ staff_id: '1', first_name: 'Test', last_name: 'Dispatcher' }];
                if (table === '02_admin_register_fd3_stations') data = [{ id: 'station-1', fire_station_name: 'Station One', fire_station_building_number: '10', fire_station_street_name: 'Fire Road', fire_station_suburb: 'Central', fire_station_city: 'Test City' }];
                if (table === '03_ecc_03_03_Responding_Resources' && window.testResources && !window.testNoResources) data = [window.testResources];
                if (table === '03_ecc_02_duty_roster_01_station_assignments') data = [{ call_sign: 'Engine 1', vehicle_type: 'Engine', station_assignment: 'Station One' }];
                if (table === '03_ecc_03_11_Multi_Media_Files' && inserted) data = insertedRows.map((row, i) => ({ ...row, id: i + 1, uploaded_at: '2026-12-21T18:00:00Z' }));
                let error = (table === '03_ecc_03_02_Incident_Call_Dispatching' && window.testDispatchError) || (table === '03_ecc_03_03_Responding_Resources' && window.testResourceError) ? { message: 'Lookup failed' } : null;
                if (reading && table === '03_ecc_03_08_Property_Information_Items') { data = window.testGuestPropertyItems ?? []; error = window.testGuestPropertyItemsError || null; }
                if (reading && table === '03_ecc_03_06_Damage_Loss_Reporting_Items') { data = window.testGuestLossItems ?? []; error = window.testGuestLossError || null; }
                if (reading && table === '03_ecc_03_07_Equipment_Used') { data = window.testGuestEquipment ?? []; error = window.testGuestEquipmentError || null; }
                if (reading && table === '03_ecc_03_09_Incident_Route_Finder' && window.testGuestRoutes !== undefined) { data = window.testGuestRoutes; error = window.testGuestRoutesError || null; }
                if (reading && !inserted && table === '03_ecc_03_11_Multi_Media_Files' && window.testGuestMedia !== undefined) { data = window.testGuestMedia; error = window.testGuestMediaError || null; }
                if (reading && (table === '03_ecc_03_08_Property_Information_Items' || table === '03_ecc_03_06_Damage_Loss_Reporting_Items' || table === '03_ecc_03_07_Equipment_Used' || (table === '03_ecc_03_09_Incident_Route_Finder' && window.testGuestRoutes !== undefined) || (table === '03_ecc_03_11_Multi_Media_Files' && window.testGuestMedia !== undefined))) return new Promise(done => setTimeout(() => done({ data, error }), window.testGuestReadDelay || 0)).then(resolve);
                if (table === '03_ecc_03_03_Responding_Resources' && window.testDelayResources) return new Promise(done => setTimeout(() => done({ data, error }), 200)).then(resolve);
                return Promise.resolve({ data, error }).then(resolve);
              }
            }; return q;
          }, functions: { invoke(name, options) { if (name === 'casualties-crud') window.testCasualties = options.body; return Promise.resolve({ error: null }); } },
          auth: { getUser: async () => ({ data: { user: { id: 'test-user' } } }) },
          storage: { from: () => ({ upload: async (path, file) => { window.testUploads = [...(window.testUploads || []), { path, name: file.name }]; return { error: null }; }, remove: async paths => { window.testRemoved = paths; return { error: null }; }, download: async path => { window.testDownload = path; return window.testDownloadError ? { data: null, error: { message: 'download failed' } } : { data: new Blob(['media']), error: null }; }, getPublicUrl: path => ({ data: { publicUrl: 'https://example.test/' + path } }) }) },
          channel: () => ({ on() { return this }, subscribe() { return this } }), removeChannel: () => {} };
        `;
      },
      transform(code, id) {
        if (/\/src\/components\/PDFViewer\/PDFJSViewer\.tsx$/.test(normalizePath(id))) return code.replace('https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js', '/__test_pdf_worker');
      },
      configureServer(vite) {
        vite.middlewares.use('/__test_ping', (_request, response) => { response.end('ok'); });
        vite.middlewares.use('/__test_pdf_worker', (_request, response) => {
          response.setHeader('Content-Type', 'application/javascript');
          response.end(readFileSync(join(process.cwd(), 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.min.js')));
        });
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
        `--user-data-dir=${join(workspace, `browser-${width}`)}`, '--virtual-time-budget=120000', '--dump-dom',
        `http://127.0.0.1:${address.port}/__dispatch-test`
      ], { timeout: 70000, maxBuffer: 2 * 1024 * 1024 });
      const error = stdout.match(/data-error="([\s\S]*?)"/);
      assert.ok(/data-result="pass"/.test(stdout), `Browser regression failed at ${width}px: ${error?.[1] || stdout.slice(0, 3000)}`);
    }
  } finally {
    await server.close();
    await rm(workspace, { recursive: true, force: true });
  }
});
