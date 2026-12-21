import test from 'node:test';
import assert from 'node:assert/strict';
import pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { setupVFHStandardPDF } from '../src/utils/pdfReportHelper.ts';

const data = { departmentName: 'Test', reportTitle: 'Landscape report', summaryText: 'Summary' };

test('landscape defaults use A4, actual-size print preferences, and equal table margins', async () => {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const setup = setupVFHStandardPDF({ doc, data });
  assert.equal(setup.tableConfig.margin.left, 10);
  assert.equal(setup.tableConfig.margin.right, 10);
  const headerCells = [];
  autoTable(doc, {
    ...setup.tableConfig,
    startY: setup.tableStartY,
    head: [['Vehicle', 'Staff']],
    body: Array.from({ length: 100 }, (_, index) => [`F${index}`, 'Crew']),
    didDrawCell: ({ cell, section, column, pageNumber }) => {
      if (section === 'head') headerCells.push({ pageNumber, column: column.index, x: cell.x, width: cell.width });
    }
  });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  assert.ok(Math.abs(width - 297) < 0.1 && Math.abs(height - 210) < 0.1);
  assert.ok(doc.getNumberOfPages() > 1);
  for (let page = 1; page <= doc.getNumberOfPages(); page++) {
    const first = headerCells.find(cell => cell.pageNumber === page && cell.column === 0);
    const last = headerCells.find(cell => cell.pageNumber === page && cell.column === 1);
    assert.ok(first && last);
    assert.ok(Math.abs(first.x - 10) < 0.01);
    assert.ok(Math.abs(width - last.x - last.width - 10) < 0.01);
  }
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(doc.output('arraybuffer')) }).promise;
  try {
    const preferences = await pdf.getViewerPreferences();
    assert.equal(preferences.PrintScaling, 'None');
    assert.equal(preferences.PickTrayByPDFSize, true);
  } finally {
    await pdf.destroy();
  }
});

test('portrait PDF defaults and print preferences remain unchanged', async () => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const setup = setupVFHStandardPDF({ doc, data });
  assert.equal(setup.tableConfig.margin.left, 5);
  assert.equal(setup.tableConfig.margin.right, 5);
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(doc.output('arraybuffer')) }).promise;
  try {
    const preferences = await pdf.getViewerPreferences();
    assert.ok(!preferences || !preferences.PrintScaling);
    assert.ok(!preferences || !preferences.PickTrayByPDFSize);
  } finally {
    await pdf.destroy();
  }
});
