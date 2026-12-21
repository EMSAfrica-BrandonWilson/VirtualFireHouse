import React from 'react';
import { createRoot } from 'react-dom/client';
import { IncidentCallTaking } from '../src/pages/Control/IncidentCallTaking';
import { IncidentCallDispatching } from '../src/pages/Control/IncidentCallDispatching';
import { RespondingResources } from '../src/pages/Control/RespondingResources';
import { IncidentNarrative } from '../src/pages/Control/IncidentNarrative';
import { IncidentCasualtiesAndFatalities } from '../src/pages/Control/IncidentCasualtiesAndFatalities';
import { IncidentPropertyInformation } from '../src/pages/Control/IncidentPropertyInformation';
import { IncidentDamageLossReporting } from '../src/pages/Control/IncidentDamageLossReporting';
import { IncidentEquipmentUsed } from '../src/pages/Control/IncidentEquipmentUsed';
import { IncidentRouteFinder } from '../src/pages/Control/IncidentRouteFinder';
import { IncidentWeatherInformation } from '../src/pages/Control/IncidentWeatherInformation';
import { IncidentMultiMediaFiles } from '../src/pages/Control/IncidentMultiMediaFiles';
import { IncidentRecordLockStatus } from '../src/pages/Control/IncidentRecordLockStatus';
import { IncidentReport } from '../src/pages/Control/IncidentReport';
import { IncidentRecordModificationHistory } from '../src/pages/Control/IncidentRecordModificationHistory';

const pages = [
  ['call-taking-title', IncidentCallTaking], ['dispatching-title', IncidentCallDispatching],
  ['resources-title', RespondingResources], ['narrative-title', IncidentNarrative],
  ['casualties-title', IncidentCasualtiesAndFatalities], ['property-title', IncidentPropertyInformation],
  ['damage-loss-title', IncidentDamageLossReporting], ['equipment-title', IncidentEquipmentUsed],
  ['route-finder-title', IncidentRouteFinder], ['weather-info-title', IncidentWeatherInformation],
  ['media-title', IncidentMultiMediaFiles], ['lock-status-title', IncidentRecordLockStatus],
  ['incident-report-title', IncidentReport], ['history-title', IncidentRecordModificationHistory]
];
const number = '2026-12-21 13:45:00 0001';
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function assert(value, message) { if (!value) throw new Error(message); }

async function run() {
  const container = document.getElementById('root');
  const root = createRoot(container);
  for (const [id, Page] of pages) {
    localStorage.clear();
    localStorage.setItem('vfh_current_incident_number', number);
    if (id === 'call-taking-title') localStorage.setItem('vfh_call_taking_form', JSON.stringify({ incidentNumber: number }));
    container.style.width = '1300px';
    root.render(React.createElement(Page));
    let heading;
    for (let i = 0; i < 150; i++) {
      heading = document.getElementById(id);
      if (heading && heading.parentElement.querySelector('[title="Emergency Incident Number"]')) break;
      await wait(20);
    }
    assert(heading, `${id}: missing heading`);
    const display = heading.parentElement.querySelector('[title="Emergency Incident Number"]');
    assert(display && display.textContent.trim() === number, `${id}: incorrect or missing incident number`);
    const row = heading.parentElement;
    const titleBox = heading.getBoundingClientRect();
    const numberBox = display.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    const dividerBox = row.nextElementSibling.getBoundingClientRect();
    const style = getComputedStyle(display);
    assert(style.color === 'rgb(220, 53, 69)' && Number(style.fontWeight) >= 700 && parseFloat(style.fontSize) >= 24, `${id}: incorrect text styling`);
    assert(Math.abs(numberBox.right - rowBox.right) < 1 && numberBox.left > titleBox.right && numberBox.top < titleBox.bottom, `${id}: number is not inline and right aligned`);
    assert(dividerBox.top - rowBox.bottom <= 15, `${id}: divider is too far from the title`);
    assert(![...container.querySelectorAll('input')].some(input => input.value === number), `${id}: duplicate incident number input`);
    container.style.width = '375px';
    const narrowRow = row.getBoundingClientRect();
    const narrowNumber = display.getBoundingClientRect();
    assert(narrowNumber.left >= narrowRow.left - 1 && narrowNumber.right <= narrowRow.right + 1, `${id}: number overflows the narrow header`);
  }
  root.unmount();
}
run().then(() => { document.body.dataset.result = 'pass'; }).catch(error => {
  document.body.dataset.result = 'fail';
  document.body.dataset.error = error.stack || String(error);
});
