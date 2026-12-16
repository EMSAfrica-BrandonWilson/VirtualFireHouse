import test from 'node:test';
import assert from 'node:assert/strict';
import pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import { jsPDF } from 'jspdf';
import { addStandardizedHeader } from '../src/utils/pdfReportHelper.ts';
import { getActiveApplicationHeaderName, getActiveApplicationHeaderSubtitle, getApplicationHeaderName, getApplicationHeaderSubtitle, setActiveApplicationHeaderName } from '../src/utils/applicationHeader.ts';
import { createDocumentRecordsPdf } from '../src/pages/Admin/Register/Staff/documentRecordsPdf.ts';
import { createTrainingRecordsPdf } from '../src/pages/Admin/Register/Staff/trainingRecordsPdf.ts';

const staff = { name: 'Test Person', employeeNumber: 'E-123' };
const currentUser = { profile: null };

async function pdfPages(doc) {
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(doc.output('arraybuffer')), useSystemFonts: true }).promise;
  const pages = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(content.items.map(item => item.str).join(' '));
  }
  await pdf.destroy();
  return pages;
}

test('application and PDF names track configured, updated and default header state', async () => {
  const training = [{ course_name: 'Training', training_provider: null, start_date: null, end_date: null, certification_obtained: null, certificate_number: null }];
  try {
    const states = [
      { departmentName: 'North Fire Service', departmentType: 'Airport Rescue & Firefighting Services' },
      { departmentName: 'South Fire Service', departmentType: 'Municipal Fire Services' },
      { departmentName: 'South Fire Service', departmentType: '  ' },
      { departmentName: '', departmentType: 'Ignored when name is missing' }
    ];
    for (const state of states) {
      setActiveApplicationHeaderName(state);
      assert.equal(getActiveApplicationHeaderName(), getApplicationHeaderName(state));
      assert.equal(getActiveApplicationHeaderSubtitle(), getApplicationHeaderSubtitle(state));
      const pages = await pdfPages(createTrainingRecordsPdf(training, staff, '', currentUser));
      assert.ok(pages[0].includes(getApplicationHeaderName(state)));
      assert.ok(pages[0].includes(getApplicationHeaderSubtitle(state)));
      assert.ok(!pages[0].includes('Virtual Fire House'));
      assert.ok(!pages[0].includes('Staff Registration'));
    }
    assert.equal(getApplicationHeaderSubtitle(states[2]), 'Fire & Rescue Services');
    assert.equal(getApplicationHeaderSubtitle(states[3]), 'King Fahd International Airport');
  } finally {
    setActiveApplicationHeaderName({ departmentName: '' });
  }
});

test('long fire service names fit between the page margins and logo', () => {
  const name = 'International Airport Emergency Fire and Rescue Service Department';
  for (const orientation of ['portrait', 'landscape']) {
    const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
    const originalText = doc.text.bind(doc);
    let renderedWidth = 0;
    doc.text = (...args) => {
      if (args[0] === name) renderedWidth = doc.getTextWidth(name);
      return originalText(...args);
    };
    addStandardizedHeader({ doc, data: { departmentName: name, departmentType: 'Fire Service', reportTitle: 'Test', summaryText: '' } });
    const width = doc.internal.pageSize.getWidth();
    const logoWidth = orientation === 'portrait' ? Math.min(50 * 0.7, width * 0.18) : 50;
    assert.ok(renderedWidth > 0 && renderedWidth <= width - 2 * (14 + logoWidth + 3) + 0.001);
  }
});

test('configured application name and subtitle appear on every page of both staff reports', async () => {
  setActiveApplicationHeaderName({ departmentName: 'North Fire Service', departmentType: 'Airport Rescue & Firefighting Services' });
  try {
    const documents = Array.from({ length: 100 }, (_, index) => ({ document_type: 'Certificate', document_number: `D-${index}` }));
    const training = Array.from({ length: 100 }, (_, index) => ({ course_name: `Course ${index}`, training_provider: null, start_date: null, end_date: null, certification_obtained: null, certificate_number: null }));
    const docs = [
      createDocumentRecordsPdf(documents, [{ id: 1, name: 'Certificate', field_type: 'custom' }], staff, '', currentUser),
      createTrainingRecordsPdf(training, staff, '', currentUser)
    ];
    for (const doc of docs) {
      const pages = await pdfPages(doc);
      assert.ok(pages.length > 1);
      for (const page of pages) {
        assert.ok(page.includes('North Fire Service'));
        assert.ok(page.includes('Airport Rescue & Firefighting Services'));
      }
    }
  } finally {
    setActiveApplicationHeaderName({ departmentName: '' });
  }
});
