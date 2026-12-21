import React from 'react';
import { createRoot } from 'react-dom/client';
import * as pdfjs from 'pdfjs-dist/build/pdf';
import * as pdfWorker from 'pdfjs-dist/build/pdf.worker';
import { ShiftSystems } from '../src/pages/Admin/Register/ShiftSystems';

window.pdfjsWorker = pdfWorker;
localStorage.setItem('defaultShiftSystem:guest', '(2x12hrs) Day / (2x12hrs) Night / 48hrs Off]');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function assert(value, message) { if (!value) throw new Error(message); }
async function until(predicate, message) {
  for (let i = 0; i < 500; i++) { if (predicate()) return; await wait(20); }
  throw new Error(message);
}

async function run() {
  const root = createRoot(document.getElementById('root'));
  root.render(React.createElement(ShiftSystems));
  await until(() => document.querySelector('[title^="Green Shift - Day"]'), 'Calendar did not load');
  const originalWidth = document.querySelector('[data-calendar-container]').getBoundingClientRect().width;
  assert(originalWidth < 1120, 'Test must use a narrow viewport');
  [...document.querySelectorAll('button')].find(button => button.textContent.includes('Print Schedule to PDF')).click();
  await until(() => window.pdfNavigation, `PDF was not generated: ${document.body.textContent}`);
  document.body.dataset.stage = 'pdf-generated';
  assert(window.pdfCapture.headers.length === 7, 'Capture did not contain seven day headers');
  for (const cell of window.pdfCellLayouts) {
    const sorted = [...cell.badges].sort((a, b) => a.top - b.top);
    for (const [index, badge] of sorted.entries()) {
      assert(badge.top >= cell.headerBottom - 0.5 && badge.bottom <= cell.bottom + 0.5 && badge.left >= cell.left - 0.5 && badge.right <= cell.right + 0.5, `${badge.name} extends outside its available cell area`);
      if (index > 0) assert(badge.top >= sorted[index - 1].bottom, `${badge.name} overlaps another shift label`);
    }
  }
  const uri = sessionStorage.getItem('pdf_shift-calendar-test');
  assert(uri, 'PDF output missing');
  const encoded = uri.split(',')[1];
  const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
  const documentPdf = await pdfjs.getDocument({ data: bytes }).promise;
  document.body.dataset.stage = 'pdf-loaded';
  const page = await documentPdf.getPage(1);
  const viewport = page.getViewport({ scale: 2 });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const context = canvas.getContext('2d');
  await page.render({ canvasContext: context, viewport }).promise;
  const capture = window.pdfCapture;
  const yStart = 45;
  const scale = Math.min((297 - 20) / capture.width, (210 - yStart - 10) / capture.height);
  const xStart = (297 - capture.width * scale) / 2;
  assert(capture.width * scale >= 250, 'Calendar does not use enough of the page width');
  assert(capture.headers[0].y * scale + yStart < 47, 'Calendar is too far from the report heading');
  assert(!window.pdfHeadingPresent, 'Duplicate calendar heading was included');
  assert(window.pdfBadgeLabels.length > 0 && window.pdfBadgeLabels.every(label => !/\s+-\s+(day|night)$/i.test(label)), 'PDF labels still contain day/night suffixes');
  const pixelAt = point => {
    const px = Math.round((xStart + point.x * scale) * 72 / 25.4 * 2);
    const py = Math.round((yStart + point.y * scale) * 72 / 25.4 * 2);
    return context.getImageData(px, py, 1, 1).data;
  };
  for (const header of capture.headers) {
    const [red, green, blue] = pixelAt(header);
    assert(blue > 110 && blue > red * 1.4 && green > red * 1.4, `${header.name} header is missing from the generated PDF`);
  }
  assert(capture.badges.length >= 8, 'Expected Friday and Saturday shift badges were not captured');
  const badgeSize = capture.badges[0];
  for (const badge of capture.badges) {
    assert(Math.abs(badge.width - badgeSize.width) < 1 && Math.abs(badge.height - badgeSize.height) < 1, 'PDF shift labels have inconsistent dimensions');
    const pixel = pixelAt(badge);
    assert(badge.color.every((channel, i) => Math.abs(channel - pixel[i]) < 70), `${badge.name} badge is missing from the generated PDF`);
  }
  root.unmount();
}
run().then(() => { document.body.dataset.result = 'pass'; }).catch(error => {
  document.body.dataset.result = 'fail';
  document.body.dataset.error = error.stack || String(error);
});
