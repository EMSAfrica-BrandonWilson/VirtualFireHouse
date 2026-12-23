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
import { PDFJSViewer } from '../src/components/PDFViewer/PDFJSViewer';
import { getGuestPdf, pdfOwner, synchronizePdfOwner } from '../src/lib/pdfAccess';
import { FormGlobalStyles } from '../src/components/forms/FormDesignSystem';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function assert(value, message) { if (!value) throw new Error(message); }
async function until(predicate, message, attempts = 200) {
  for (let i = 0; i < attempts; i++) { if (predicate()) return; await wait(20); }
  throw new Error(message);
}
const button = text => [...document.querySelectorAll('button')].find(item => item.textContent === text);

async function run() {
  const number = '2026-12-21 13:45:00 0001';
  localStorage.clear();
  localStorage.setItem('vfh_call_taking_form', JSON.stringify({
    incidentNumber: number, incidentDate: '2026-12-21', incidentTime: '13:45', shiftOnDuty: 'Blue',
    callTaker: 'Test Dispatcher', callName: 'Caller', callerNumber: '123', incidentCategory: 'Emergency',
    incidentSubCategory: '', streetNo: '', streetName: 'Main', suburb: 'Central', secondCaller: '', secondCallerNumber: ''
  }));
  const container = document.getElementById('root');
  let root = createRoot(container);
  const render = Component => root.render(React.createElement(React.Fragment, null, React.createElement(FormGlobalStyles), React.createElement(Component)));
  render(IncidentCallTaking);
  await until(() => button('Dispatch Incident') && !button('Dispatch Incident').disabled, 'Call taking was not activated');
  button('Dispatch Incident').click();
  await until(() => window.testNavigation === '/control/emergency-incident-logging/dispatching', 'Call-taking save did not navigate to dispatching');
  assert(window.testCall?.incident_number === number, 'Call-taking save used the wrong incident');
  render(IncidentCallDispatching);
  await until(() => document.getElementById('assignedStation') && !document.getElementById('assignedStation').disabled, 'Dispatch fields did not activate');
  const panel = document.querySelector('.form-design');
  const title = [...panel.querySelectorAll('h2')].find(item => item.textContent === 'Dispatch Details');
  const titleStyle = getComputedStyle(title);
  assert(titleStyle.borderBottomWidth === '2px' && titleStyle.borderBottomColor === 'rgb(255, 153, 0)', 'Form heading is missing its orange line');
  assert(getComputedStyle(panel).backgroundColor === 'rgb(248, 249, 252)', 'Dispatch form is missing the standard panel design');
  assert(!button('Initiate Dispatch'), 'Initiate Dispatch button is still present');
  const dispatcher = document.getElementById('dispatcher');
  const dispatcherLabel = document.querySelector('label[for="dispatcher"]');
  assert(!dispatcher.disabled && dispatcher.parentElement === dispatcherLabel.parentElement, 'Dispatcher is not active or its label is missing');
  const labelBox = dispatcherLabel.getBoundingClientRect();
  const selectBox = dispatcher.getBoundingClientRect();
  assert(labelBox.bottom <= selectBox.top, 'Dispatcher label is not above the dropdown');
  const timeLabel = document.querySelector('label[for="assignedVehicle"]');
  assert(getComputedStyle(timeLabel).whiteSpace === 'nowrap', 'Dispatched Time label can wrap');
  const fields = document.querySelector('[aria-label="Dispatch fields"]');
  const details = document.querySelector('[aria-labelledby="dispatched-stations-title"]');
  const fieldControls = [dispatcher, document.getElementById('assignedStation'), document.getElementById('selectedVehicleCallSign'), document.getElementById('assignedVehicle'), button('Add Dispatch')];
  assert(fieldControls.every(control => fields.contains(control)), 'A dispatch control is outside the left column');
  for (let i = 1; i < fieldControls.length; i++) {
    assert(fieldControls[i - 1].getBoundingClientRect().bottom <= fieldControls[i].getBoundingClientRect().top, 'Dispatch controls are not stacked');
  }
  const fieldsBox = fields.getBoundingClientRect();
  const detailsBox = details.getBoundingClientRect();
  const stationsTitle = document.getElementById('dispatched-stations-title');
  const stationsTitleStyle = getComputedStyle(stationsTitle);
  assert(stationsTitleStyle.borderBottomWidth === '2px' && stationsTitleStyle.borderBottomColor === 'rgb(255, 153, 0)', 'Stations heading is missing its orange line');
  if (window.innerWidth > 768) {
    assert(fieldsBox.right <= detailsBox.left && Math.abs(fieldsBox.top - detailsBox.top) < 1, 'Dispatch columns are not side by side');
    assert(Math.abs(title.getBoundingClientRect().top - stationsTitle.getBoundingClientRect().top) < 1, 'Dispatch headings are not on the same line');
  } else {
    assert(fieldsBox.bottom <= detailsBox.top, 'Dispatch columns do not stack on narrow screens');
  }
  const savedForm = JSON.parse(localStorage.getItem(`vfh_dispatching_form:${number}`));
  assert(savedForm.dispatchDate && savedForm.dispatchTime, 'Dispatch date and time were not initialized');
  await until(() => [...document.querySelectorAll('#assignedStation option')].some(option => option.value === 'station-1'), 'Station choices did not load');
  const station = document.getElementById('assignedStation');
  station.value = 'station-1';
  station.dispatchEvent(new Event('change', { bubbles: true }));
  await until(() => document.getElementById('assignedVehicle').value, 'Selecting a station did not set the dispatched time');
  const vehicle = document.getElementById('selectedVehicleCallSign');
  await until(() => [...vehicle.options].some(option => option.value === 'Engine 1'), 'Dispatched vehicle did not load');
  vehicle.value = 'Engine 1';
  vehicle.dispatchEvent(new Event('change', { bubbles: true }));
  await until(() => button('Add Dispatch') && !button('Add Dispatch').disabled, 'Add Dispatch did not activate');
  await until(() => JSON.parse(localStorage.getItem(`vfh_dispatching_form:${number}`)).selectedVehicleCallSign === 'Engine 1', 'Vehicle selection was not saved');
  button('Add Dispatch').click();
  await until(() => details.textContent.includes('Station One'), 'Dispatch was not added to the details column');
  const proceed = button('Proceed to Responding Resources');
  assert(!proceed.disabled, 'Dispatch cannot proceed after adding a station');
  assert(proceed.getBoundingClientRect().top >= Math.max(fields.getBoundingClientRect().bottom, details.getBoundingClientRect().bottom), 'Proceed button is not below both columns');
  root.unmount();

  localStorage.setItem(`vfh_dispatching_form:${number}`, JSON.stringify({ dispatcher: 'Test Dispatcher', dispatchDate: '2026-12-20', dispatchTime: '06:12' }));
  localStorage.setItem(`vfh_dispatched_stations:${number}`, JSON.stringify([{ id: 'station-1', name: 'Station One', time: '06:13', vehicle: 'Engine 1' }]));
  root = createRoot(container);
  render(IncidentCallDispatching);
  await until(() => document.getElementById('assignedStation') && !document.getElementById('assignedStation').disabled, 'Existing dispatch did not activate');
  await until(() => container.textContent.includes('Station One'), 'Saved dispatched station was lost');
  const restored = JSON.parse(localStorage.getItem(`vfh_dispatching_form:${number}`));
  assert(restored.dispatchDate === '2026-12-20' && restored.dispatchTime === '06:12', 'Existing dispatch time was overwritten');
  assert(button('Proceed to Responding Resources') && !button('Proceed to Responding Resources').disabled, 'Saved dispatch cannot continue');
  root.unmount();

  window.testCall = null;
  root = createRoot(container);
  render(IncidentCallDispatching);
  await until(() => container.textContent.includes('Complete and dispatch the incident from call taking'), 'Pending incident was not rejected');
  assert(document.getElementById('assignedStation').disabled && document.getElementById('dispatcher').disabled, 'Pending incident activated dispatch fields');
  root.unmount();

  localStorage.removeItem(`vfh_responding_vehicles:${number}`);
  window.testDispatch = { dispatched_stations: [{ station_id: 'station-1', station_name: 'Station One' }] };
  root = createRoot(container);
  render(RespondingResources);
  await until(() => document.getElementById('assignedStation') && !document.getElementById('assignedStation').disabled, 'Resources did not activate after saved dispatch');
  assert(!button('Initiate Resources'), 'Initiate Resources button is still present');
  const resourceFields = document.querySelector('[aria-label="Resource fields"]');
  const resources = document.querySelector('[aria-labelledby="responding-vehicles-title"]');
  const resourceHeading = [...resourceFields.querySelectorAll('h2')].find(item => item.textContent === 'Resource Details');
  const vehiclesHeading = document.getElementById('responding-vehicles-title');
  assert(resourceFields.closest('.form-design') && resources.closest('.form-design') === resourceFields.closest('.form-design'), 'Resources are not in the shared form panel');
  for (const heading of [resourceHeading, vehiclesHeading]) {
    const style = getComputedStyle(heading);
    assert(style.borderBottomWidth === '2px' && style.borderBottomColor === 'rgb(255, 153, 0)', 'Resource heading is missing its orange line');
  }
  if (window.innerWidth > 768) {
    assert(resourceFields.getBoundingClientRect().right <= resources.getBoundingClientRect().left && Math.abs(resourceHeading.getBoundingClientRect().top - vehiclesHeading.getBoundingClientRect().top) < 1, 'Resource headings are not aligned in columns');
  } else {
    assert(resourceFields.getBoundingClientRect().bottom <= resources.getBoundingClientRect().top, 'Resource columns do not stack on narrow screens');
  }
  const resourceStation = document.getElementById('assignedStation');
  const resourceVehicle = document.getElementById('assignedVehicle');
  assert(!resourceVehicle.disabled && [...resourceStation.options].some(option => option.value === 'station-1'), 'Resource fields did not activate or load');
  resourceStation.value = 'station-1';
  resourceStation.dispatchEvent(new Event('change', { bubbles: true }));
  await until(() => [...resourceVehicle.options].some(option => option.value === 'Engine 1'), 'Resource vehicle did not load');
  resourceVehicle.value = 'Engine 1';
  resourceVehicle.dispatchEvent(new Event('change', { bubbles: true }));
  await until(() => !button('Add Responding Vehicle').disabled, 'Add responding vehicle did not activate');
  assert(resourceStation.getBoundingClientRect().bottom <= resourceVehicle.getBoundingClientRect().top && resourceVehicle.getBoundingClientRect().bottom <= button('Add Responding Vehicle').getBoundingClientRect().top, 'Resource fields are not stacked');
  button('Add Responding Vehicle').click();
  await until(() => resources.textContent.includes('Engine 1'), 'Responding vehicle was not added to the right column');
  const save = button('Save & Continue to Incident Narrative');
  assert(!save.disabled && save.getBoundingClientRect().top >= Math.max(resourceFields.getBoundingClientRect().bottom, resources.getBoundingClientRect().bottom), 'Resource save action is not active below both columns');
  button('Remove').click();
  await until(() => save.disabled && resources.textContent.includes('No responding vehicles'), 'Responding vehicle could not be removed');
  resourceVehicle.value = 'Engine 1';
  resourceVehicle.dispatchEvent(new Event('change', { bubbles: true }));
  await until(() => !button('Add Responding Vehicle').disabled, 'Vehicle could not be selected again');
  button('Add Responding Vehicle').click();
  await until(() => !save.disabled, 'Vehicle could not be re-added');
  save.click();
  await until(() => window.testNavigation === '/control/emergency-incident-logging/narrative', 'Resources did not save and navigate');
  assert(window.testResources?.incident_number === number && window.testResources.responding_vehicles[0].vehicle_value === 'Engine 1', 'Saved resources were incorrect');
  root.unmount();

  window.testDispatch = null;
  root = createRoot(container);
  render(RespondingResources);
  await until(() => container.textContent.includes('Save the incident dispatch before assigning responding resources.'), 'Missing dispatch was not reported');
  assert(document.getElementById('assignedStation').disabled, 'Resources activated without a saved dispatch');
  root.unmount();

  window.testDispatchError = true;
  root = createRoot(container);
  render(RespondingResources);
  await until(() => container.textContent.includes('Unable to load dispatch details.'), 'Dispatch lookup error was not reported');
  assert(document.getElementById('assignedStation').disabled, 'Resources activated after a dispatch lookup error');
  root.unmount();

  localStorage.removeItem(`vfh_incident_narrative:${number}`);
  localStorage.removeItem(`vfh_incident_narrative_oic:${number}`);
  root = createRoot(container);
  render(IncidentNarrative);
  await until(() => document.getElementById('oicName'), 'Narrative form did not render');
  const narrativeFields = document.querySelector('[aria-label="Narrative fields"]');
  const narrativeMessages = document.querySelector('[aria-labelledby="narrative-messages-title"]');
  const narrativeHeading = narrativeFields.querySelector('h2');
  const messagesHeading = document.getElementById('narrative-messages-title');
  assert(narrativeFields.closest('.form-design') && narrativeMessages.closest('.form-design') === narrativeFields.closest('.form-design'), 'Narrative is not in the shared form panel');
  for (const heading of [narrativeHeading, messagesHeading]) {
    const style = getComputedStyle(heading);
    assert(style.borderBottomWidth === '2px' && style.borderBottomColor === 'rgb(255, 153, 0)', 'Narrative heading is missing its orange line');
  }
  if (window.innerWidth > 768) {
    assert(narrativeFields.getBoundingClientRect().right <= narrativeMessages.getBoundingClientRect().left && Math.abs(narrativeHeading.getBoundingClientRect().top - messagesHeading.getBoundingClientRect().top) < 1, 'Narrative headings are not aligned in columns');
  } else {
    assert(narrativeFields.getBoundingClientRect().bottom <= narrativeMessages.getBoundingClientRect().top, 'Narrative columns do not stack on narrow screens');
  }
  const oic = document.getElementById('oicName');
  const message = document.getElementById('messageText');
  assert(oic.getBoundingClientRect().bottom <= message.getBoundingClientRect().top && message.getBoundingClientRect().bottom <= button('Add Message').getBoundingClientRect().top, 'Narrative fields are not stacked');
  const setInput = (element, value) => {
    const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
  };
  setInput(oic, 'Officer One');
  setInput(message, 'Incident update');
  await until(() => !button('Add Message').disabled, 'Add Message did not activate');
  button('Add Message').click();
  await until(() => narrativeMessages.textContent.includes('Incident update'), 'Message was not added to the right column');
  const narrativeSave = button('Save & Continue to Casualties & Fatalities');
  assert(narrativeSave.getBoundingClientRect().top >= Math.max(narrativeFields.getBoundingClientRect().bottom, narrativeMessages.getBoundingClientRect().bottom), 'Narrative save action is not below both columns');
  button('Remove').click();
  await until(() => narrativeMessages.textContent.includes('No messages captured yet.'), 'Message could not be removed');
  setInput(message, 'Incident update');
  await until(() => !button('Add Message').disabled, 'Message could not be entered again');
  button('Add Message').click();
  await until(() => narrativeMessages.textContent.includes('Incident update'), 'Message could not be re-added');
  narrativeSave.click();
  await until(() => window.testNavigation === '/control/emergency-incident-logging/casualties', 'Narrative did not save and navigate');
  assert(window.testNarrative?.incident_number === number && window.testNarrative.messages[0].text === 'Incident update', 'Saved narrative was incorrect');
  root.unmount();

  localStorage.removeItem(`vfh_casualties:${number}`);
  root = createRoot(container);
  render(IncidentCasualtiesAndFatalities);
  await until(() => document.getElementById('type') && container.textContent.includes(number), 'Casualty form did not render');
  const casualtyFields = document.querySelector('[aria-label="Casualty fields"]');
  const casualtyRecords = document.querySelector('[aria-labelledby="casualty-records-title"]');
  const casualtyHeading = casualtyFields.querySelector('h2');
  const recordsHeading = document.getElementById('casualty-records-title');
  assert(casualtyFields.closest('.form-design') && casualtyRecords.closest('.form-design') === casualtyFields.closest('.form-design'), 'Casualty form is not in the shared panel');
  for (const heading of [casualtyHeading, recordsHeading]) {
    const style = getComputedStyle(heading);
    assert(style.borderBottomWidth === '2px' && style.borderBottomColor === 'rgb(255, 153, 0)', 'Casualty heading is missing its orange line');
  }
  if (window.innerWidth > 768) {
    assert(casualtyFields.getBoundingClientRect().right <= casualtyRecords.getBoundingClientRect().left && Math.abs(casualtyHeading.getBoundingClientRect().top - recordsHeading.getBoundingClientRect().top) < 1, 'Casualty headings are not aligned in columns');
  } else {
    assert(casualtyFields.getBoundingClientRect().bottom <= casualtyRecords.getBoundingClientRect().top, 'Casualty columns do not stack on narrow screens');
  }
  const casualtyControls = ['type', 'gender', 'ageGroup', 'description'].map(id => document.getElementById(id));
  casualtyControls.push(button('Add'));
  for (let i = 1; i < casualtyControls.length; i++) {
    assert(casualtyControls[i - 1].getBoundingClientRect().bottom <= casualtyControls[i].getBoundingClientRect().top, 'Casualty fields are not stacked');
  }
  for (const [id, value] of [['type', 'Casualty'], ['gender', 'Female'], ['ageGroup', 'Adult']]) {
    const select = document.getElementById(id);
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }
  setInput(document.getElementById('description'), 'Test details');
  await wait(50);
  button('Add').click();
  await until(() => casualtyRecords.textContent.includes('Test details'), 'Casualty was not added to the right column');
  const casualtySave = button('Save & Continue to Property Information');
  assert(casualtySave.getBoundingClientRect().top >= Math.max(casualtyFields.getBoundingClientRect().bottom, casualtyRecords.getBoundingClientRect().bottom), 'Casualty save action is not below both columns');
  casualtySave.click();
  await until(() => window.testNavigation === '/control/emergency-incident-logging/property-information', 'Casualties did not save and navigate');
  assert(window.testCasualties?.incident_number === number && window.testCasualties.entries[0].description === 'Test details', 'Saved casualty was incorrect');
  button('Remove').click();
  await until(() => casualtyRecords.textContent.includes('No casualties or fatalities added yet.'), 'Casualty could not be removed');
  root.unmount();

  localStorage.removeItem(`vfh_property_info:${number}`);
  localStorage.removeItem(`vfh_property_info_list:${number}`);
  root = createRoot(container);
  render(IncidentPropertyInformation);
  await until(() => document.getElementById('ownerName') && container.textContent.includes(number), 'Property form did not render');
  const propertyFields = document.querySelector('[aria-label="Property fields"]');
  const propertyRecords = document.querySelector('[aria-labelledby="properties-added"]');
  const propertyHeading = propertyFields.querySelector('h2');
  const propertiesHeading = document.getElementById('properties-added');
  assert(propertyFields.closest('.form-design') && propertyFields.closest('.form-design') === propertyRecords.closest('.form-design'), 'Property form is not in the shared panel');
  for (const heading of [propertyHeading, propertiesHeading]) {
    const style = getComputedStyle(heading);
    assert(style.borderBottomWidth === '2px' && style.borderBottomColor === 'rgb(255, 153, 0)', 'Property heading is missing its orange line');
  }
  if (window.innerWidth > 768) {
    assert(propertyFields.getBoundingClientRect().right <= propertyRecords.getBoundingClientRect().left && Math.abs(propertyHeading.getBoundingClientRect().top - propertiesHeading.getBoundingClientRect().top) < 1, 'Property headings are not aligned in columns');
  } else {
    assert(propertyFields.getBoundingClientRect().bottom <= propertyRecords.getBoundingClientRect().top, 'Property columns do not stack on narrow screens');
  }
  const propertyControls = ['ownerName', 'ownerContact', 'occupantName', 'occupantContact', 'legalDescription', 'propertyType'].map(id => document.getElementById(id));
  propertyControls.push(button('Add Property'));
  for (let i = 1; i < propertyControls.length; i++) {
    assert(propertyControls[i - 1].getBoundingClientRect().bottom <= propertyControls[i].getBoundingClientRect().top, 'Property fields are not stacked');
  }
  const optionButtons = [...propertyFields.querySelectorAll('button')].filter(item => item.textContent === 'Options');
  for (const [index, title] of [[0, 'Manage Legal Description Options'], [1, 'Manage Property Type Options']]) {
    optionButtons[index].click();
    await until(() => [...document.querySelectorAll('h2')].some(item => item.textContent === title && getComputedStyle(item.parentElement.parentElement.parentElement).display !== 'none'), `Options dialog did not open: ${title}`);
    const heading = [...document.querySelectorAll('h2')].find(item => item.textContent === title);
    const overlay = heading.parentElement.parentElement.parentElement;
    [...overlay.querySelectorAll('button')].find(item => item.textContent === 'Close').click();
    await until(() => getComputedStyle(overlay).display === 'none', `Options dialog did not close: ${title}`);
  }
  setInput(document.getElementById('ownerName'), 'Test Owner');
  const propertyType = document.getElementById('propertyType');
  propertyType.value = 'Apartment Building';
  propertyType.dispatchEvent(new Event('change', { bubbles: true }));
  await wait(50);
  button('Add Property').click();
  await until(() => propertyRecords.textContent.includes('Test Owner'), 'Property was not added to the right column');
  const propertySave = button('Save & Continue to Damage / Loss Reporting');
  assert(propertySave.getBoundingClientRect().top >= Math.max(propertyFields.getBoundingClientRect().bottom, propertyRecords.getBoundingClientRect().bottom), 'Property save action is not below both columns');
  propertySave.click();
  await until(() => window.testNavigation === '/control/emergency-incident-logging/damage-loss', 'Property did not save and navigate');
  assert(window.testProperties?.[0].incident_number === number && window.testProperties[0].owner_name === 'Test Owner', 'Saved property was incorrect');
  button('Remove').click();
  await until(() => propertyRecords.textContent.includes('No properties added yet.'), 'Property could not be removed');
  root.unmount();

  localStorage.removeItem(`vfh_damage_loss:${number}`);
  localStorage.removeItem(`vfh_damage_loss_list:${number}`);
  root = createRoot(container);
  render(IncidentDamageLossReporting);
  await until(() => document.getElementById('structureLoss') && container.textContent.includes(number), 'Damage/loss form did not render');
  const lossFields = document.querySelector('[aria-label="Damage and loss fields"]');
  const lossRecords = document.querySelector('[aria-labelledby="records-added"]');
  const lossHeading = lossFields.querySelector('h2');
  const lossRecordsHeading = document.getElementById('records-added');
  assert(lossFields.closest('.form-design') && lossFields.closest('.form-design') === lossRecords.closest('.form-design'), 'Damage/loss form is not in the shared panel');
  for (const heading of [lossHeading, lossRecordsHeading]) {
    const style = getComputedStyle(heading);
    assert(style.borderBottomWidth === '2px' && style.borderBottomColor === 'rgb(255, 153, 0)', 'Damage/loss heading is missing its orange line');
  }
  if (window.innerWidth > 768) {
    assert(lossFields.getBoundingClientRect().right <= lossRecords.getBoundingClientRect().left && Math.abs(lossHeading.getBoundingClientRect().top - lossRecordsHeading.getBoundingClientRect().top) < 1, 'Damage/loss headings are not aligned in columns');
  } else {
    assert(lossFields.getBoundingClientRect().bottom <= lossRecords.getBoundingClientRect().top, 'Damage/loss columns do not stack on narrow screens');
  }
  const lossControls = ['structureLoss', 'contentsLoss', 'otherLoss', 'salvageValue', 'totalEstimatedLoss', 'possibleCause', 'areaOfOrigin', 'disclaimer'].map(id => document.getElementById(id));
  lossControls.push(button('Add Record'));
  for (let i = 1; i < lossControls.length; i++) {
    assert(lossControls[i - 1].getBoundingClientRect().bottom <= lossControls[i].getBoundingClientRect().top, 'Damage/loss fields are not stacked');
  }
  assert(document.getElementById('disclaimer').readOnly && document.getElementById('disclaimer').value.includes('insurance company'), 'Disclaimer is missing or editable');
  setInput(document.getElementById('structureLoss'), '100');
  setInput(document.getElementById('contentsLoss'), '30');
  setInput(document.getElementById('salvageValue'), '10');
  setInput(document.getElementById('possibleCause'), 'Test cause');
  await until(() => document.getElementById('totalEstimatedLoss').value === '120.00', 'Estimated loss calculation changed');
  button('Add Record').click();
  await until(() => lossRecords.textContent.includes('120.00'), 'Loss record was not added to the right column');
  const lossSave = button('Save & Continue to Equipment Used');
  assert(lossSave.getBoundingClientRect().top >= Math.max(lossFields.getBoundingClientRect().bottom, lossRecords.getBoundingClientRect().bottom), 'Damage/loss save action is not below both columns');
  lossSave.click();
  await until(() => window.testNavigation === '/control/emergency-incident-logging/equipment-used', 'Damage/loss did not save and navigate');
  assert(window.testLosses?.[0].incident_number === number && window.testLosses[0].structure_loss === 100 && window.testLosses[0].possible_cause === 'Test cause', 'Saved loss record was incorrect');
  button('Remove').click();
  await until(() => lossRecords.textContent.includes('No records added yet.'), 'Loss record could not be removed');
  root.unmount();

  localStorage.removeItem(`vfh_equipment_used:${number}`);
  root = createRoot(container);
  render(IncidentEquipmentUsed);
  await until(() => document.getElementById('vehiclesUsed') && container.textContent.includes(number), 'Equipment form did not render');
  const equipmentFields = document.querySelector('[aria-label="Equipment fields"]');
  const equipmentItems = document.querySelector('[aria-labelledby="equipment-items-title"]');
  const equipmentHeading = equipmentFields.querySelector('h2');
  const itemsHeading = document.getElementById('equipment-items-title');
  assert(equipmentFields.closest('.form-design') && equipmentFields.closest('.form-design') === equipmentItems.closest('.form-design'), 'Equipment form is not in the shared panel');
  for (const heading of [equipmentHeading, itemsHeading]) {
    const style = getComputedStyle(heading);
    assert(style.borderBottomWidth === '2px' && style.borderBottomColor === 'rgb(255, 153, 0)', 'Equipment heading is missing its orange line');
  }
  if (window.innerWidth > 768) {
    assert(equipmentFields.getBoundingClientRect().right <= equipmentItems.getBoundingClientRect().left && Math.abs(equipmentHeading.getBoundingClientRect().top - itemsHeading.getBoundingClientRect().top) < 1, 'Equipment headings are not aligned in columns');
  } else {
    assert(equipmentFields.getBoundingClientRect().bottom <= equipmentItems.getBoundingClientRect().top, 'Equipment columns do not stack on narrow screens');
  }
  const vehicleBox = document.getElementById('vehiclesUsed').getBoundingClientRect();
  const addVehicleBox = button('Add Vehicle').getBoundingClientRect();
  assert(vehicleBox.right <= addVehicleBox.left && vehicleBox.top < addVehicleBox.bottom && vehicleBox.bottom > addVehicleBox.top, 'Add Vehicle is not inline with the vehicle dropdown');
  const equipmentControls = [document.getElementById('vehiclesUsed'), ...['equipmentUsed', 'quantity', 'timeUsed', 'perUnitRate', 'costOfUse', 'totalCost'].map(id => document.getElementById(id)), button('Add Equipment')];
  for (let i = 1; i < equipmentControls.length; i++) {
    assert(equipmentControls[i - 1].getBoundingClientRect().bottom <= equipmentControls[i].getBoundingClientRect().top, 'Equipment fields are not stacked');
  }
  button('Options').click();
  const equipmentModalTitle = [...document.querySelectorAll('h2')].find(item => item.textContent === 'Manage Equipment Used Options');
  const equipmentOverlay = equipmentModalTitle.parentElement.parentElement.parentElement;
  await until(() => getComputedStyle(equipmentOverlay).display !== 'none', 'Equipment options did not open');
  [...equipmentOverlay.querySelectorAll('button')].find(item => item.textContent === 'Close').click();
  await until(() => getComputedStyle(equipmentOverlay).display === 'none', 'Equipment options did not close');
  const vehicleSelect = document.getElementById('vehiclesUsed');
  vehicleSelect.value = 'Engine 1';
  vehicleSelect.dispatchEvent(new Event('change', { bubbles: true }));
  await wait(50);
  button('Add Vehicle').click();
  await until(() => equipmentItems.textContent.includes('Engine 1'), 'Vehicle was not added to the right column');
  const equipmentSelect = document.getElementById('equipmentUsed');
  equipmentSelect.value = 'Rescue Saw';
  equipmentSelect.dispatchEvent(new Event('change', { bubbles: true }));
  setInput(document.getElementById('quantity'), '2');
  setInput(document.getElementById('perUnitRate'), '12.5');
  await until(() => document.getElementById('costOfUse').value === '25.00', 'Equipment cost calculation changed');
  button('Add Equipment').click();
  await until(() => equipmentItems.textContent.includes('Rescue Saw') && document.getElementById('totalCost').value === '25.00', 'Equipment or total cost was not added');
  const equipmentSave = button('Save & Continue to Incident Route Finder');
  assert(equipmentSave.getBoundingClientRect().top >= Math.max(equipmentFields.getBoundingClientRect().bottom, equipmentItems.getBoundingClientRect().bottom), 'Equipment save action is not below both columns');
  equipmentSave.click();
  await until(() => window.testNavigation === '/control/emergency-incident-logging/route-finder', 'Equipment did not save and navigate');
  assert(window.testEquipment?.length === 2 && window.testEquipment[1].item_name === 'Rescue Saw' && window.testEquipment[1].quantity === 2, 'Saved equipment was incorrect');
  [...equipmentItems.querySelectorAll('button')][1].click();
  await until(() => !equipmentItems.textContent.includes('Rescue Saw') && document.getElementById('totalCost').value === '0.00', 'Equipment could not be removed');
  root.unmount();

  localStorage.removeItem(`vfh_route_directions_${number}`);
  window.testResources.responding_vehicles.push({ station_id: 'station-2', station_name: 'Station Two' });
  const originalFetch = window.fetch;
  window.fetch = async url => {
    if (url.includes('limit=7')) return { json: async () => [{ display_name: 'Station Road' }] };
    if (url.includes('nominatim.openstreetmap.org')) return { json: async () => [{ lat: '-26', lon: '28' }] };
    if (url.includes('router.project-osrm.org')) return { json: async () => ({ code: 'Ok', routes: [{ distance: 1200, duration: 180, legs: [{ steps: [{ maneuver: { type: 'turn', modifier: 'left' }, name: 'Main Road', distance: 500, duration: 60 }] }] }] }) };
    throw new Error('Unexpected request in route test');
  };
  root = createRoot(container);
  render(IncidentRouteFinder);
  await until(() => document.getElementById('fromAddress') && container.textContent.includes(number), 'Route finder did not render');
  const routeFields = document.querySelector('[aria-label="Route fields"]');
  const routeDirections = document.querySelector('[aria-labelledby="route-directions-title"]');
  const routeHeading = routeFields.querySelector('h2');
  const directionsHeading = document.getElementById('route-directions-title');
  assert(routeFields.closest('.form-design') && routeFields.closest('.form-design') === routeDirections.closest('.form-design'), 'Route form is not in the shared panel');
  for (const heading of [routeHeading, directionsHeading]) {
    const style = getComputedStyle(heading);
    assert(style.borderBottomWidth === '2px' && style.borderBottomColor === 'rgb(255, 153, 0)', 'Route heading is missing its orange line');
  }
  if (window.innerWidth > 768) {
    assert(routeFields.getBoundingClientRect().right <= routeDirections.getBoundingClientRect().left && Math.abs(routeHeading.getBoundingClientRect().top - directionsHeading.getBoundingClientRect().top) < 1, 'Route headings are not aligned in columns');
  } else {
    assert(routeFields.getBoundingClientRect().bottom <= routeDirections.getBoundingClientRect().top, 'Route columns do not stack on narrow screens');
  }
  const from = document.getElementById('fromAddress');
  const to = document.getElementById('toAddress');
  const find = button('Find Quickest Route');
  await until(() => from.value === '10 Fire Road, Central, Test City', 'Origin did not default to the responding station address');
  assert(container.textContent.includes('first responding station: Station One'), 'Default origin station was not identified');
  assert(from.getBoundingClientRect().bottom <= to.getBoundingClientRect().top && to.getBoundingClientRect().bottom <= find.getBoundingClientRect().top, 'Route fields and action are not stacked');
  setInput(from, '');
  await wait(50);
  find.click();
  await until(() => routeDirections.textContent.includes('Please enter both addresses'), 'Missing address validation was not shown');
  from.focus();
  setInput(from, 'Station');
  await until(() => button('Station Road'), 'Address suggestions did not appear');
  button('Station Road').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  await until(() => from.value === 'Station Road', 'Address suggestion could not be selected');
  from.blur();
  setInput(to, 'Incident Road');
  await wait(50);
  find.click();
  await until(() => routeDirections.textContent.includes('Turn left onto Main Road'), 'Route directions did not load in the right column');
  assert(routeDirections.textContent.includes('1.2 km') && routeDirections.textContent.includes('3 min'), 'Route summary was incorrect');
  assert(container.textContent.includes('Saved Routes for This Incident'), 'Saved routes section is missing');
  const routeSave = button('Save & Continue to Weather Information');
  assert(routeSave.getBoundingClientRect().top >= Math.max(routeFields.getBoundingClientRect().bottom, routeDirections.getBoundingClientRect().bottom), 'Route save action is not below both columns');
  routeSave.click();
  await until(() => window.testNavigation === '/control/emergency-incident-logging/weather', 'Route did not save and navigate');
  assert(window.testRoute?.incident_number === number && window.testRoute.address_from === 'Station Road' && window.testRoute.address_to === 'Incident Road', 'Saved route was incorrect');
  root.unmount();

  root = createRoot(container);
  render(IncidentRouteFinder);
  await until(() => document.getElementById('fromAddress')?.value === 'Station Road', 'Saved route origin was replaced by the station default');
  root.unmount();
  localStorage.removeItem(`vfh_route_directions_${number}`);
  window.testNoResources = true;
  root = createRoot(container);
  render(IncidentRouteFinder);
  await until(() => container.textContent.includes('No responding station was found'), 'Missing responding station was not reported');
  assert(document.getElementById('fromAddress').value === '', 'Missing station populated a misleading origin');
  root.unmount();
  window.testNoResources = false;
  window.testResourceError = true;
  root = createRoot(container);
  render(IncidentRouteFinder);
  await until(() => container.textContent.includes('Unable to load the responding station location'), 'Station lookup failure was not reported');
  root.unmount();
  window.testResourceError = false;
  window.testDelayResources = true;
  root = createRoot(container);
  render(IncidentRouteFinder);
  await until(() => document.getElementById('fromAddress'), 'Route form did not render for delayed lookup');
  setInput(document.getElementById('fromAddress'), 'Manual origin');
  await wait(400);
  assert(document.getElementById('fromAddress').value === 'Manual origin', 'Late station lookup overwrote manual input');
  root.unmount();

  window.testCall = { incident_number: number, suburb: 'Central', street_name: 'Main' };
  let airFailure = false;
  let missingLocation = false;
  window.fetch = async url => {
    const parsed = new URL(url);
    if (parsed.hostname === 'geocoding-api.open-meteo.com') {
      assert(parsed.searchParams.get('name') === 'Central' && !url.includes('Main'), 'Geocoding sent more than the incident suburb');
      if (missingLocation) return { ok: true, json: async () => ({}) };
      return { ok: true, json: async () => ({ results: [{ id: 1, name: 'Central', admin1: 'Province', country: 'Country', latitude: -26, longitude: 28 }, { id: 2, name: 'Central', admin1: 'Other', country: 'Country', latitude: -27, longitude: 29 }] }) };
    }
    if (parsed.hostname === 'api.open-meteo.com') return { ok: true, json: async () => ({ current: { time: '2026-12-21T18:00', interval: 900, temperature_2m: 28, relative_humidity_2m: 24, wind_speed_10m: 15, wind_direction_10m: 270, wind_gusts_10m: 30, precipitation: 0 } }) };
    if (parsed.hostname === 'air-quality-api.open-meteo.com') {
      if (airFailure) return { ok: false, status: 503 };
      return { ok: true, json: async () => ({ current: { time: '2026-12-21T18:00', us_aqi: 80, pm2_5: 12, pm10: 20, ozone: 40 } }) };
    }
    throw new Error('Unexpected request in weather test');
  };
  root = createRoot(container);
  render(IncidentWeatherInformation);
  await until(() => document.getElementById('weather-temperature')?.value === '28' && document.getElementById('weather-aqi').value === '80', 'Current conditions were not populated');
  const locationGrid = document.querySelector('[aria-label="Current weather location search"]');
  const locationHeading = locationGrid.children[0];
  const locationSearch = locationGrid.children[1];
  const weatherLeft = document.querySelector('[aria-labelledby="weather-conditions-title"]');
  const weatherRight = document.querySelector('[aria-labelledby="fire-air-quality-title"]');
  assert(locationHeading.textContent.includes('Current Incident Weather') && locationSearch.contains(document.getElementById('weather-search')) && locationSearch.contains(button('Find Weather Location')), 'Weather location search is not beside the heading');
  const searchHeading = document.getElementById('weather-search-title');
  assert(searchHeading?.tagName === 'H2' && searchHeading.textContent === 'Find a nearby Suburb or City' && document.getElementById('weather-search').getAttribute('aria-labelledby') === searchHeading.id, 'Location search heading or input label is missing');
  assert(getComputedStyle(searchHeading).borderBottomWidth === '2px' && getComputedStyle(searchHeading).borderBottomColor === 'rgb(255, 153, 0)', 'Location heading is missing its orange line');
  assert(locationHeading.textContent.includes('Weather model time:') && locationHeading.textContent.includes('Air quality model time:') && locationSearch.contains(button('Refresh Current Conditions')), 'Weather status or refresh is outside the expected column');
  assert(locationSearch.contains(document.getElementById('weather-location')) && locationSearch.textContent.includes('Multiple matches found'), 'Location confirmation is outside the search column');
  assert(weatherLeft.contains(document.getElementById('weather-temperature')) && weatherRight.contains(document.getElementById('weather-risk')) && weatherRight.contains(document.getElementById('weather-precipitation')), 'Weather controls are not in the expected columns');
  if (window.innerWidth > 768) {
    assert(locationHeading.getBoundingClientRect().right <= locationSearch.getBoundingClientRect().left && Math.abs(locationHeading.getBoundingClientRect().top - locationSearch.getBoundingClientRect().top) < 1, 'Weather heading and location search are not aligned side by side');
    assert(weatherLeft.getBoundingClientRect().right <= weatherRight.getBoundingClientRect().left && Math.abs(weatherLeft.getBoundingClientRect().top - weatherRight.getBoundingClientRect().top) < 1, 'Weather columns are not aligned side by side');
  } else {
    assert(locationHeading.getBoundingClientRect().bottom <= locationSearch.getBoundingClientRect().top, 'Weather heading and location search do not stack on narrow screens');
    assert(weatherLeft.getBoundingClientRect().bottom <= weatherRight.getBoundingClientRect().top, 'Weather columns do not stack on narrow screens');
  }
  assert(button('Save & Continue').getBoundingClientRect().top >= Math.max(weatherLeft.getBoundingClientRect().bottom, weatherRight.getBoundingClientRect().bottom), 'Weather save action is not below both columns');
  assert(document.getElementById('weather-humidity').value === '24' && document.getElementById('weather-windGusts').value === '30' && document.getElementById('weather-precipitation').value === '0' && container.textContent.includes('Model interval: 15 minutes'), 'Fire-relevant conditions or model interval are incorrect');
  assert(document.getElementById('weather-pollutants').value.includes('PM2.5: 12') && container.textContent.includes('Multiple matches found'), 'Pollutants or location warning missing');
  assert(!document.getElementById('weather-risk').value, 'Fire risk must not be inferred automatically');
  missingLocation = true;
  button('Find Weather Location').click();
  await until(() => container.textContent.includes('No matching weather location could be loaded'), 'Missing locality was not reported');
  assert(locationSearch.textContent.includes('No matching weather location could be loaded'), 'Location error is outside the search column');
  assert(document.getElementById('weather-temperature').value === '', 'Failed location search retained stale weather');
  missingLocation = false;
  button('Find Weather Location').click();
  await until(() => document.getElementById('weather-temperature').value === '28' && !button('Refresh Current Conditions').disabled, 'Location lookup could not be retried');
  setInput(document.getElementById('weather-temperature'), '31');
  const risk = document.getElementById('weather-risk');
  risk.value = 'Low'; risk.dispatchEvent(new Event('change', { bubbles: true }));
  airFailure = true;
  button('Refresh Current Conditions').click();
  await until(() => container.textContent.includes('Current air quality could not be loaded') && !button('Refresh Current Conditions').disabled, 'Air quality failure was not reported');
  assert(locationHeading.textContent.includes('Current air quality could not be loaded'), 'Air quality error is outside the overview');
  assert(document.getElementById('weather-temperature').value === '31' && document.getElementById('weather-aqi').value === '', 'Refresh overwrote edits or retained stale air quality');
  window.alert = () => {};
  button('Save & Continue').click();
  await until(() => window.testNavigation === '/control/emergency-incident-logging/media', 'Weather did not save and navigate');
  assert(window.testWeather.temperature === '31°C' && window.testWeather.fire_risk_index === 'Low' && window.testWeather.weather_jsonb.humidity_percent === '24' && window.testWeather.weather_jsonb.wind_gusts_kmh === '30' && window.testWeather.weather_jsonb.weather_interval_seconds === 900, 'Saved weather details were incorrect');
  assert(window.testWeather.weather_jsonb.edited_fields.includes('temperature') && window.testWeather.weather_jsonb.air_quality_time_utc === null, 'Weather provenance was incorrect');
  root.unmount();
  window.fetch = originalFetch;

  root = createRoot(container);
  render(IncidentMultiMediaFiles);
  await until(() => document.getElementById('incident-media-upload') && container.textContent.includes(number), 'Media page did not render');
  const mediaFiles = document.querySelector('[aria-labelledby="media-files-title"]');
  const mediaPreview = document.querySelector('[aria-labelledby="media-preview-title"]');
  assert(mediaFiles.closest('.form-design') === mediaPreview.closest('.form-design'), 'Media columns do not share the form panel');
  for (const heading of [document.getElementById('media-files-title'), document.getElementById('media-preview-title')]) {
    const style = getComputedStyle(heading);
    assert(style.borderBottomWidth === '2px' && style.borderBottomColor === 'rgb(255, 153, 0)', 'Media heading is missing its orange line');
  }
  if (window.innerWidth > 768) {
    assert(mediaFiles.getBoundingClientRect().right <= mediaPreview.getBoundingClientRect().left && Math.abs(mediaFiles.getBoundingClientRect().top - mediaPreview.getBoundingClientRect().top) < 1, 'Media columns are not aligned');
  } else {
    assert(mediaFiles.getBoundingClientRect().bottom <= mediaPreview.getBoundingClientRect().top, 'Media columns do not stack');
  }
  const continueMedia = button('Save & Continue to Record Lock Status');
  assert(continueMedia.getBoundingClientRect().top >= Math.max(mediaFiles.getBoundingClientRect().bottom, mediaPreview.getBoundingClientRect().bottom), 'Media actions are not below both columns');
  const fileInput = document.getElementById('incident-media-upload');
  const selectMedia = name => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['image'], name, { type: 'image/png' }));
    fileInput.files = transfer.files;
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
  };
  selectMedia('photo.png');
  await until(() => !button('Upload').disabled, 'Media selection did not enable upload');
  button('Upload').click();
  await until(() => mediaFiles.textContent.includes('photo.png') && button('Open'), 'Media upload did not stage the file');
  button('Open').click();
  await until(() => mediaPreview.querySelector('img[alt="photo.png"]'), 'Media preview did not open');
  window.confirm = () => true;
  button('Delete').click();
  await until(() => !mediaFiles.textContent.includes('photo.png') && mediaPreview.textContent.includes('Select a file to preview'), 'Media deletion did not clear the preview');
  assert(window.testRemoved?.length === 1, 'Staged media was not removed from storage');
  selectMedia('saved.png');
  await until(() => !button('Upload').disabled, 'Second media selection did not enable upload');
  button('Upload').click();
  await until(() => mediaFiles.textContent.includes('saved.png') && !button('Save Files').disabled, 'Second media file did not stage');
  button('Save Files').click();
  await until(() => mediaFiles.textContent.includes('Files saved successfully') && button('Save Files').disabled, 'Media files were not committed');
  assert(window.testMedia?.[0]?.file_name === 'saved.png' && window.testMedia[0].incident_number === number, 'Committed media details were incorrect');
  continueMedia.click();
  await until(() => window.testNavigation === '/control/emergency-incident-logging/lock-status', 'Media continuation failed');
  root.unmount();

  window.testRole = 'guest';
  localStorage.setItem('vfh_current_incident_number', number);
  window.testCall = { incident_number: number };
  window.testDispatchError = false;
  window.testDispatch = { dispatched_stations: [{ station_id: 'station-1', station_name: 'Saved Station', dispatched_time: '10:00' }] };
  const draft = JSON.stringify([{ id: 'draft', name: 'Private Draft', time: '11:00' }]);
  localStorage.setItem(`vfh_dispatched_stations:${number}`, draft);
  root = createRoot(container);
  render(IncidentCallDispatching);
  await until(() => container.textContent.includes('Saved Station'), 'Guest did not see saved dispatch');
  assert(!container.textContent.includes('Private Draft') && localStorage.getItem(`vfh_dispatched_stations:${number}`) === draft, 'Guest read or overwrote a local dispatch draft');
  assert(document.getElementById('assignedStation').disabled && !button('Add Dispatch') && !button('Remove'), 'Guest can edit dispatch');
  button('View Responding Resources').click();
  assert(window.testNavigation === '/control/emergency-incident-logging/resources', 'Guest could not navigate without saving dispatch');
  root.unmount();

  window.testGuestCasualties = { entries: [{ type: 'Casualty', gender: 'Female', ageGroup: 'Adult', description: 'Saved record' }] };
  const casualtyDraft = JSON.stringify([{ type: 'Fatality', gender: 'Male', ageGroup: 'Child', description: 'Private draft' }]);
  localStorage.setItem(`vfh_casualties:${number}`, casualtyDraft);
  root = createRoot(container);
  render(IncidentCasualtiesAndFatalities);
  await until(() => container.textContent.includes('Saved record'), 'Guest did not see saved casualties');
  assert(!container.textContent.includes('Private draft') && localStorage.getItem(`vfh_casualties:${number}`) === casualtyDraft, 'Guest read or overwrote a casualty draft');
  assert(!button('Add') && !button('Remove') && !button('Save & Continue to Property Information'), 'Guest can edit casualties');
  button('View Property Information').click();
  assert(window.testNavigation === '/control/emergency-incident-logging/property-information', 'Guest could not navigate without saving casualties');
  root.unmount();

  const narrativeDraft = JSON.stringify([{ oic: 'Draft Officer', text: 'Private narrative draft', time: '10:00' }]);
  const resourceDraft = JSON.stringify([{ station_id: 'draft', station_name: 'Draft Station', vehicle_value: 'draft', vehicle_label: 'Private resource draft', time: '10:01' }]);
  localStorage.setItem(`vfh_incident_narrative:${number}`, narrativeDraft);
  localStorage.setItem(`vfh_incident_narrative_oic:${number}`, 'Draft Officer');
  localStorage.setItem(`vfh_responding_vehicles:${number}`, resourceDraft);
  const loadingRole = { userId: 'test-user', role: null, loading: true, refreshing: false, error: null };
  const userRole = { userId: 'test-user', role: 'user', loading: false, refreshing: false, error: null };
  const guestRole = { userId: 'test-user', role: 'guest', loading: false, refreshing: false, error: null };
  const roleError = { userId: 'test-user', role: null, loading: false, refreshing: false, error: 'Role lookup failed' };
  window.testGuestReadDelay = 150;

  window.testRoleState = loadingRole;
  root = createRoot(container);
  render(IncidentNarrative);
  await until(() => container.textContent.includes('read-only access'), 'Narrative did not fail closed while loading role');
  assert(!container.textContent.includes('Private narrative draft') && !button('Add Message'), 'Narrative exposed draft or editing while role was unresolved');
  assert(localStorage.getItem(`vfh_incident_narrative:${number}`) === narrativeDraft && localStorage.getItem(`vfh_incident_narrative_oic:${number}`) === 'Draft Officer', 'Narrative changed a draft while role was loading');
  window.testRoleState = userRole;
  render(IncidentNarrative);
  await until(() => document.getElementById('oicName')?.value === 'Draft Officer' && container.textContent.includes('Private narrative draft'), 'Narrative draft was not hydrated after role resolution');
  await wait(100);
  assert(localStorage.getItem(`vfh_incident_narrative:${number}`) === narrativeDraft && localStorage.getItem(`vfh_incident_narrative_oic:${number}`) === 'Draft Officer', 'Role resolution overwrote the narrative draft');
  window.testRoleState = roleError;
  render(IncidentNarrative);
  await until(() => !document.getElementById('oicName'), 'Narrative remained editable after role failure');
  assert(!container.textContent.includes('Private narrative draft'), 'Narrative exposed draft after role failure');
  window.testGuestNarrativeError = { message: 'read failed' };
  window.testRoleState = guestRole;
  render(IncidentNarrative);
  await until(() => container.textContent.includes('Loading incident narrative'), 'Narrative guest read did not start');
  assert(!container.textContent.includes('Private narrative draft'), 'Narrative exposed draft during guest read');
  await until(() => container.textContent.includes('Unable to load the incident narrative'), 'Narrative read failure was not reported');
  assert(!container.textContent.includes('Private narrative draft') && !button('Remove'), 'Narrative exposed draft after guest read failed');
  window.testRoleState = loadingRole;
  render(IncidentNarrative);
  await until(() => !container.textContent.includes('Unable to load the incident narrative'), 'Narrative guest read state did not clear');
  window.testGuestNarrativeError = null;
  window.testGuestNarrative = { oic_name: 'Incident Commander', messages: [{ oic: 'Saved Officer', text: 'Saved narrative', time: '12:00' }] };
  window.testRoleState = guestRole;
  render(IncidentNarrative);
  await until(() => container.textContent.includes('Saved narrative'), 'Guest did not see saved narrative');
  assert(container.textContent.includes('Incident Commander'), 'Guest did not see the saved officer in charge');
  assert(!container.textContent.includes('Private narrative draft') && !button('Add Message') && !button('Remove') && !button('Save & Continue to Casualties & Fatalities'), 'Guest narrative exposed a draft or write controls');
  assert(localStorage.getItem(`vfh_incident_narrative:${number}`) === narrativeDraft && localStorage.getItem(`vfh_incident_narrative_oic:${number}`) === 'Draft Officer', 'Guest changed narrative drafts');
  button('View Casualties & Fatalities').click();
  assert(window.testNavigation === '/control/emergency-incident-logging/casualties', 'Guest narrative navigation failed');
  root.unmount();

  window.testRoleState = loadingRole;
  root = createRoot(container);
  render(RespondingResources);
  await until(() => container.textContent.includes('read-only access'), 'Resources did not fail closed while loading role');
  assert(!container.textContent.includes('Private resource draft') && !button('Add Responding Vehicle'), 'Resources exposed draft or editing while role was unresolved');
  window.testRoleState = userRole;
  render(RespondingResources);
  await until(() => container.textContent.includes('Private resource draft'), 'Resource draft was not hydrated after role resolution');
  assert(localStorage.getItem(`vfh_responding_vehicles:${number}`) === resourceDraft, 'Role resolution changed the resource draft');
  window.testRoleState = roleError;
  render(RespondingResources);
  await until(() => !button('Add Responding Vehicle'), 'Resources remained editable after role failure');
  assert(!container.textContent.includes('Private resource draft'), 'Resources exposed draft after role failure');
  window.testGuestResourcesError = { message: 'read failed' };
  window.testRoleState = guestRole;
  render(RespondingResources);
  await until(() => container.textContent.includes('Loading responding resources'), 'Guest resource read did not start');
  assert(!container.textContent.includes('Private resource draft'), 'Resources exposed draft during guest read');
  await until(() => container.textContent.includes('Unable to load responding resources'), 'Resource read failure was not reported');
  assert(!container.textContent.includes('Private resource draft') && !button('Remove'), 'Resources exposed draft after read failure');
  window.testRoleState = loadingRole;
  render(RespondingResources);
  await until(() => !container.textContent.includes('Unable to load responding resources'), 'Guest resource read state did not clear');
  window.testGuestResourcesError = null;
  const savedVehicle = { station_id: 'saved', station_name: 'Saved Station', vehicle_value: 'saved', vehicle_label: 'Saved Engine', time: '12:30' };
  window.testGuestResources = { responding_vehicles: [savedVehicle, { station_id: 'other', station_name: 'Other', vehicle_value: 'other', vehicle_label: 'Other Engine' }] };
  window.testRoleState = guestRole;
  render(RespondingResources);
  await until(() => container.textContent.includes('Saved Engine') && container.textContent.includes('Other Engine'), 'Guest did not see all saved resources');
  assert(!container.textContent.includes('Private resource draft') && !button('Add Responding Vehicle') && !button('Remove') && !button('Save & Continue to Incident Narrative'), 'Guest resources exposed a draft or write controls');
  assert(localStorage.getItem(`vfh_responding_vehicles:${number}`) === resourceDraft, 'Guest changed the resource draft');
  button('View Incident Narrative').click();
  assert(window.testNavigation === '/control/emergency-incident-logging/narrative', 'Guest resource navigation failed');

  for (const invalid of [{ station_id: 'bad' }, { ...savedVehicle, time: { value: '12:30' } }]) {
    window.testRoleState = loadingRole;
    render(RespondingResources);
    await until(() => !container.textContent.includes('Saved Engine'), 'Old guest resource result remained visible after role change');
    window.testGuestResources = { responding_vehicles: [savedVehicle, invalid] };
    window.testRoleState = guestRole;
    render(RespondingResources);
    await until(() => container.textContent.includes('Saved responding resources have an unexpected format'), 'Malformed resources were not reported');
    assert(!container.textContent.includes('Saved Engine') && !container.textContent.includes('Private resource draft'), 'Malformed resource response showed partial or draft data');
  }
  assert(localStorage.getItem(`vfh_responding_vehicles:${number}`) === resourceDraft, 'Malformed resource read changed the draft');
  root.unmount();

  const propertyDraft = JSON.stringify({ ownerName: 'Private property field', ownerContact: '123', occupantName: '', occupantContact: '', legalDescription: '', propertyType: '', legalOptions: ['Lot/Block'], typeOptions: ['Apartment Building'] });
  const propertyListDraft = JSON.stringify([{ ownerName: 'Private property list', ownerContact: '', occupantName: '', occupantContact: '', legalDescription: '', propertyType: '' }]);
  const lossDraft = JSON.stringify({ structureLoss: '777', contentsLoss: '', otherLoss: '', salvageValue: '', possibleCause: 'Private loss field', areaOfOrigin: '' });
  const lossListDraft = JSON.stringify([{ structureLoss: '999', contentsLoss: '', otherLoss: '', salvageValue: '', possibleCause: 'Private loss list', areaOfOrigin: '' }]);
  const propertyKey = `vfh_property_info:${number}`;
  const propertyListKey = `vfh_property_info_list:${number}`;
  const lossKey = `vfh_damage_loss:${number}`;
  const lossListKey = `vfh_damage_loss_list:${number}`;
  localStorage.setItem(propertyKey, propertyDraft);
  localStorage.setItem(propertyListKey, propertyListDraft);
  localStorage.setItem(lossKey, lossDraft);
  localStorage.setItem(lossListKey, lossListDraft);
  const savedProperty = { owner_name: 'Saved parent owner', owner_contact: '555', occupant_name: 'Saved occupant', occupant_contact: '444', legal_description: 'Saved legal', property_type: 'Saved type' };
  const savedPropertyItem = { ...savedProperty, owner_name: 'Saved property item' };
  const savedLoss = { structure_loss: 100, contents_loss: '20.50', other_loss: null, salvage_value: 5, possible_cause: 'Saved cause', area_of_origin: 'Saved origin' };
  window.testGuestPropertyParent = savedProperty;
  window.testGuestPropertyItems = [savedPropertyItem];
  window.testGuestLossItems = [savedLoss];
  const writes = window.testWriteCount;

  window.testRoleState = loadingRole;
  root = createRoot(container);
  render(IncidentPropertyInformation);
  await until(() => container.textContent.includes('read-only access'), 'Property did not fail closed while role loaded');
  assert(!container.textContent.includes('Private property') && !button('Add Property'), 'Property showed a draft or edit control while role loaded');
  window.testRoleState = userRole;
  render(IncidentPropertyInformation);
  await until(() => document.getElementById('ownerName')?.value === 'Private property field' && container.textContent.includes('Private property list'), 'Property draft did not hydrate for user');
  await wait(100);
  assert(localStorage.getItem(propertyKey) === propertyDraft && localStorage.getItem(propertyListKey) === propertyListDraft, 'Property hydration overwrote drafts');
  setInput(document.getElementById('ownerName'), 'Updated owner');
  await until(() => JSON.parse(localStorage.getItem(propertyKey)).ownerName === 'Updated owner', 'Property editor stopped persisting edits');
  localStorage.setItem(propertyKey, propertyDraft);
  window.testRoleState = guestRole;
  render(IncidentPropertyInformation);
  await until(() => container.textContent.includes('Loading property information'), 'Guest property load did not begin');
  assert(!container.textContent.includes('Private property'), 'Guest saw property draft while loading');
  await until(() => container.textContent.includes('Saved property item'), 'Saved property item did not load');
  assert(container.textContent.includes('Saved parent owner') && container.textContent.includes('Saved occupant') && container.textContent.includes('555'), 'Saved property details are incomplete');
  assert(!button('Add Property') && !button('Remove') && !button('Options') && !button('Save & Continue to Damage / Loss Reporting'), 'Guest has property write controls');
  button('View Damage / Loss Reporting').click();
  assert(window.testNavigation === '/control/emergency-incident-logging/damage-loss', 'Property guest navigation failed');
  for (const failedField of ['testGuestPropertyParentError', 'testGuestPropertyItemsError']) {
    window.testRoleState = roleError;
    render(IncidentPropertyInformation);
    await until(() => !container.textContent.includes('Saved property item'), 'Property data remained visible after role error');
    window[failedField] = { message: 'read failed' };
    window.testRoleState = guestRole;
    render(IncidentPropertyInformation);
    await until(() => container.textContent.includes('Unable to load property information'), 'Property read failure was not reported');
    assert(!container.textContent.includes('Private property') && !container.textContent.includes('Saved parent owner'), 'Failed property read exposed draft or partial data');
    window[failedField] = null;
  }
  window.testRoleState = loadingRole;
  render(IncidentPropertyInformation);
  await until(() => !container.textContent.includes('Unable to load property information'), 'Property failure state persisted after role change');
  window.testGuestPropertyItems = [savedPropertyItem, { owner_name: 'invalid' }];
  window.testRoleState = guestRole;
  render(IncidentPropertyInformation);
  await until(() => container.textContent.includes('Unable to load property information'), 'Malformed property response was not reported');
  assert(!container.textContent.includes('Saved property item'), 'Malformed property response displayed partial records');
  assert(localStorage.getItem(propertyKey) === propertyDraft && localStorage.getItem(propertyListKey) === propertyListDraft, 'Guest property reads changed drafts');
  root.unmount();

  window.testRoleState = loadingRole;
  root = createRoot(container);
  render(IncidentDamageLossReporting);
  await until(() => container.textContent.includes('read-only access'), 'Loss did not fail closed while role loaded');
  assert(!container.textContent.includes('Private loss') && !button('Add Record'), 'Loss showed a draft or edit control while role loaded');
  window.testRoleState = userRole;
  render(IncidentDamageLossReporting);
  await until(() => document.getElementById('possibleCause')?.value === 'Private loss field' && container.textContent.includes('999'), 'Loss draft did not hydrate for user');
  await wait(100);
  assert(localStorage.getItem(lossKey) === lossDraft && localStorage.getItem(lossListKey) === lossListDraft, 'Loss hydration overwrote drafts');
  setInput(document.getElementById('possibleCause'), 'Updated cause');
  await until(() => JSON.parse(localStorage.getItem(lossKey)).possibleCause === 'Updated cause', 'Loss editor stopped persisting edits');
  localStorage.setItem(lossKey, lossDraft);
  window.testRoleState = guestRole;
  render(IncidentDamageLossReporting);
  await until(() => container.textContent.includes('Loading damage and loss records'), 'Guest loss load did not begin');
  assert(!container.textContent.includes('Private loss') && !container.textContent.includes('999'), 'Guest saw loss draft while loading');
  await until(() => container.textContent.includes('Saved cause'), 'Saved loss record did not load');
  assert(container.textContent.includes('Saved origin') && container.textContent.includes('115.50'), 'Saved loss details or total are incorrect');
  assert(!button('Add Record') && !button('Remove') && !button('Save & Continue to Equipment Used'), 'Guest has loss write controls');
  button('View Equipment Used').click();
  assert(window.testNavigation === '/control/emergency-incident-logging/equipment-used', 'Loss guest navigation failed');
  window.testRoleState = roleError;
  render(IncidentDamageLossReporting);
  await until(() => !container.textContent.includes('Saved cause'), 'Loss data remained visible after role error');
  window.testGuestLossError = { message: 'read failed' };
  window.testRoleState = guestRole;
  render(IncidentDamageLossReporting);
  await until(() => container.textContent.includes('Unable to load damage and loss records'), 'Loss read failure was not reported');
  assert(!container.textContent.includes('999') && !container.textContent.includes('Saved cause'), 'Failed loss read exposed stale data');
  window.testRoleState = loadingRole;
  render(IncidentDamageLossReporting);
  await until(() => !container.textContent.includes('Unable to load damage and loss records'), 'Loss failure state persisted after role change');
  window.testGuestLossError = null;
  window.testGuestLossItems = [savedLoss, { ...savedLoss, structure_loss: {} }];
  window.testRoleState = guestRole;
  render(IncidentDamageLossReporting);
  await until(() => container.textContent.includes('Unable to load damage and loss records'), 'Malformed loss response was not reported');
  assert(!container.textContent.includes('Saved cause'), 'Malformed loss response displayed partial records');
  assert(localStorage.getItem(lossKey) === lossDraft && localStorage.getItem(lossListKey) === lossListDraft, 'Guest loss reads changed drafts');
  assert(window.testWriteCount === writes, 'Guest property or loss view issued a write');
  root.unmount();

  const equipmentKey = `vfh_equipment_used:${number}`;
  const equipmentDraft = JSON.stringify({ equipmentUsed: 'Rescue Saw', equipmentOptions: ['Rescue Saw'], vehiclesUsed: '', vehiclesOptions: ['Engine 1'], quantity: '2', timeUsed: '10:00', perUnitRate: '5', costOfUse: '10.00', items: [{ type: 'Equipment', name: 'Private draft equipment', quantity: '2', costOfUse: '10.00' }] });
  localStorage.setItem(equipmentKey, equipmentDraft);
  window.testGuestEquipment = [{ item_type: 'Vehicle', item_name: 'Saved Engine', quantity: null, time_used: null, per_unit_rate: null, cost_of_use: 0 }, { item_type: 'Equipment', item_name: 'Saved Saw', quantity: 2, time_used: '10:00', per_unit_rate: 5, cost_of_use: 10 }];
  window.testRoleState = loadingRole;
  root = createRoot(container);
  render(IncidentEquipmentUsed);
  await until(() => container.textContent.includes('read-only access'), 'Equipment role loading did not fail closed');
  assert(!container.textContent.includes('Private draft equipment') && !button('Add Equipment'), 'Equipment draft or editing exposed while loading');
  window.testRoleState = userRole;
  render(IncidentEquipmentUsed);
  await until(() => container.textContent.includes('Private draft equipment') && document.getElementById('quantity')?.value === '2', 'Equipment draft did not hydrate');
  await wait(100);
  assert(localStorage.getItem(equipmentKey) === equipmentDraft, 'Equipment hydration overwrote draft');
  setInput(document.getElementById('quantity'), '3');
  await until(() => JSON.parse(localStorage.getItem(equipmentKey)).quantity === '3' && document.getElementById('costOfUse').value === '15.00', 'Equipment editing or cost calculation failed');
  localStorage.setItem(equipmentKey, equipmentDraft);
  const equipmentWrites = window.testWriteCount;
  window.testRoleState = guestRole;
  render(IncidentEquipmentUsed);
  await until(() => container.textContent.includes('Loading equipment records'), 'Guest equipment read did not start');
  assert(!container.textContent.includes('Private draft equipment'), 'Guest saw equipment draft during load');
  await until(() => container.textContent.includes('Saved Saw'), 'Guest did not see saved equipment');
  assert(container.textContent.includes('Saved Engine') && container.textContent.includes('10.00') && !button('Remove') && !button('Add Vehicle') && !button('Options'), 'Guest equipment view is incomplete or editable');
  button('View Incident Route Finder').click();
  assert(window.testNavigation === '/control/emergency-incident-logging/route-finder', 'Guest equipment navigation failed');
  window.testRoleState = roleError;
  render(IncidentEquipmentUsed);
  await until(() => !container.textContent.includes('Saved Saw'), 'Equipment result remained after role error');
  window.testGuestEquipmentError = { message: 'read failed' };
  window.testRoleState = guestRole;
  render(IncidentEquipmentUsed);
  await until(() => container.textContent.includes('Unable to load equipment records'), 'Equipment read error was not shown');
  assert(!container.textContent.includes('Private draft equipment') && !container.textContent.includes('Saved Saw'), 'Failed equipment read exposed stale data');
  window.testRoleState = loadingRole;
  render(IncidentEquipmentUsed);
  await until(() => !container.textContent.includes('Unable to load equipment records'), 'Equipment failure state persisted');
  window.testGuestEquipmentError = null;
  window.testGuestEquipment = [];
  window.testRoleState = guestRole;
  render(IncidentEquipmentUsed);
  await until(() => container.textContent.includes('No saved equipment or vehicles'), 'Empty equipment records were not reported');
  window.testRoleState = loadingRole;
  render(IncidentEquipmentUsed);
  await until(() => !container.textContent.includes('No saved equipment or vehicles'), 'Empty equipment state persisted after role change');
  window.testGuestEquipmentError = null;
  window.testGuestEquipment = [{ item_type: 'Equipment', item_name: 'Valid Saw', quantity: 2, time_used: null, per_unit_rate: 5, cost_of_use: 10 }, { item_type: 'Equipment', item_name: 'Invalid', quantity: {}, time_used: null, per_unit_rate: 5, cost_of_use: 10 }];
  window.testRoleState = guestRole;
  render(IncidentEquipmentUsed);
  await until(() => container.textContent.includes('Unable to load equipment records'), 'Malformed equipment response was not reported');
  assert(!container.textContent.includes('Valid Saw') && localStorage.getItem(equipmentKey) === equipmentDraft, 'Malformed equipment read exposed partial data or changed draft');
  assert(window.testWriteCount === equipmentWrites, 'Guest equipment view issued a write');
  root.unmount();

  let guestFetches = 0;
  let guestAirFailure = false;
  window.fetch = async url => {
    guestFetches++;
    const parsed = new URL(url);
    if (parsed.hostname === 'geocoding-api.open-meteo.com') return { ok: true, json: async () => ({ results: [{ id: 1, name: 'Central', country: 'Country', latitude: -26, longitude: 28 }] }) };
    if (parsed.hostname === 'api.open-meteo.com') return { ok: true, json: async () => ({ current: { time: '2026-12-21T18:00', interval: 900, temperature_2m: 28, relative_humidity_2m: 24, wind_speed_10m: 15, wind_direction_10m: 270, wind_gusts_10m: 30, precipitation: 0 } }) };
    if (parsed.hostname === 'air-quality-api.open-meteo.com') {
      if (guestAirFailure) return { ok: false, status: 503 };
      return { ok: true, json: async () => ({ current: { time: '2026-12-21T18:00', us_aqi: 80, pm2_5: 12, pm10: 20, ozone: 40 } }) };
    }
    throw new Error('Unexpected weather request');
  };
  window.testGuestWeather = { created_at: '2026-12-21T12:00:00Z', temperature: '21°C', fire_risk_index: 'High', air_quality_index: '50', pollutants_forecast: 'Saved pollutants', weather_text: 'Saved weather note', fire_risk_explanation: null, weather_jsonb: { temperature_raw: '21', humidity_percent: '40', wind_speed_kmh: '8', source: 'Saved source', location: { name: 'Saved locality' } } };
  window.testCall = { incident_number: number, suburb: 'Central' };
  window.testRoleState = loadingRole;
  root = createRoot(container);
  render(IncidentWeatherInformation);
  await until(() => container.textContent.includes('read-only access'), 'Weather role loading did not fail closed');
  assert(!document.getElementById('weather-temperature') && !button('Save & Continue') && guestFetches === 0, 'Unresolved weather role exposed editing or initiated lookup');
  window.testRoleState = userRole;
  render(IncidentWeatherInformation);
  await until(() => document.getElementById('weather-temperature')?.value === '28', 'Ordinary weather editor did not load');
  setInput(document.getElementById('weather-temperature'), '37');
  await until(() => document.getElementById('weather-temperature').value === '37', 'Ordinary weather editing failed');
  const weatherWrites = window.testWriteCount;
  window.testRoleState = guestRole;
  render(IncidentWeatherInformation);
  await until(() => container.textContent.includes('Loading saved weather'), 'Guest weather read did not start');
  assert(!document.getElementById('weather-temperature') && !button('Save & Continue'), 'Guest weather exposed editor');
  await until(() => container.textContent.includes('Saved locality'), 'Guest did not see saved weather');
  assert(container.textContent.includes('Saved source') && container.textContent.includes('Saved pollutants') && !container.textContent.includes('37'), 'Guest weather displayed incorrect saved data or draft');
  const fetchCount = guestFetches;
  setInput(document.getElementById('guest-weather-search'), 'Central');
  await until(() => !button('Find Weather Location').disabled, 'Guest weather search not available');
  button('Find Weather Location').click();
  await until(() => button('Refresh Current Conditions'), 'Guest could not browse weather locations');
  button('Refresh Current Conditions').click();
  await until(() => container.textContent.includes('US AQI: 80'), 'Guest could not browse current conditions');
  assert(guestFetches > fetchCount && container.textContent.includes('gusts: 30') && container.textContent.includes('PM2.5: 12'), 'Guest weather lookup omitted conditions');
  guestAirFailure = true;
  button('Refresh Current Conditions').click();
  await until(() => container.textContent.includes('Current air quality could not be loaded'), 'Guest weather partial lookup failure was not shown');
  assert(container.textContent.includes('Temperature: 28') && !container.textContent.includes('US AQI: 80'), 'Guest weather partial failure lost valid weather or retained stale air data');
  button('View Multimedia Files').click();
  assert(window.testNavigation === '/control/emergency-incident-logging/media', 'Guest weather navigation failed');
  window.testRoleState = userRole;
  render(IncidentWeatherInformation);
  await until(() => document.getElementById('weather-temperature')?.value === '37', 'Weather editor lost unsaved input across role transition');
  window.testRoleState = roleError;
  render(IncidentWeatherInformation);
  await until(() => !document.getElementById('weather-temperature'), 'Weather editor remained visible after role error');
  window.testGuestWeatherError = { message: 'read failed' };
  window.testRoleState = guestRole;
  render(IncidentWeatherInformation);
  await until(() => container.textContent.includes('Unable to load saved weather'), 'Weather read failure not shown');
  assert(!container.textContent.includes('Saved locality') && !container.textContent.includes('37'), 'Failed weather read exposed stale data');
  window.testRoleState = loadingRole;
  render(IncidentWeatherInformation);
  await until(() => !container.textContent.includes('Unable to load saved weather'), 'Weather failure state persisted');
  window.testGuestWeatherError = null;
  window.testGuestWeather = null;
  window.testRoleState = guestRole;
  render(IncidentWeatherInformation);
  await until(() => container.textContent.includes('No saved weather information'), 'Empty weather record was not reported');
  window.testRoleState = loadingRole;
  render(IncidentWeatherInformation);
  await until(() => !container.textContent.includes('No saved weather information'), 'Empty weather state persisted after role change');
  window.testGuestWeather = { created_at: '2026-12-21T12:00:00Z', temperature: '21°C', fire_risk_index: null, air_quality_index: null, pollutants_forecast: null, weather_text: null, fire_risk_explanation: null, weather_jsonb: { humidity_percent: {} } };
  window.testRoleState = guestRole;
  render(IncidentWeatherInformation);
  await until(() => container.textContent.includes('Unable to load saved weather'), 'Malformed weather response was not reported');
  assert(window.testWriteCount === weatherWrites, 'Guest weather view issued a write');
  root.unmount();
  window.fetch = originalFetch;

  const routeKey = `vfh_route_directions_${number}`;
  const favoriteKey = `vfh_route_favorites_${number}`;
  const routeDraft = JSON.stringify({ fromAddress: 'Private draft origin', toAddress: 'Private draft destination', directions: [{ text: 'Private draft directions', distance: '1 km', duration: '1 min' }], routeSummary: { distance: '1 km', duration: '1 min' } });
  const favoriteDraft = JSON.stringify({ '11': true });
  localStorage.setItem(routeKey, routeDraft);
  localStorage.setItem(favoriteKey, favoriteDraft);
  const savedRoute = { id: 11, address_from: 'Saved origin', address_to: 'Saved destination', directions: [{ text: 'Saved direction', distance: '2 km', duration: '3 min' }], route_distance: '2 km', route_duration: '3 min', created_at: '2026-12-21T12:00:00Z', is_favorite: false };
  window.testGuestRoutes = [savedRoute];
  window.testRoleState = loadingRole;
  root = createRoot(container);
  render(IncidentRouteFinder);
  await until(() => container.textContent.includes('read-only access'), 'Route unresolved role did not fail closed');
  assert(!container.textContent.includes('Private draft') && !document.getElementById('fromAddress'), 'Route exposed editor draft while role unresolved');
  window.testRoleState = userRole;
  render(IncidentRouteFinder);
  await until(() => document.getElementById('fromAddress')?.value === 'Private draft origin', 'Route editor draft was not restored');
  assert(localStorage.getItem(routeKey) === routeDraft && localStorage.getItem(favoriteKey) === favoriteDraft, 'Route loading modified drafts');
  setInput(document.getElementById('fromAddress'), 'Unsaved editor origin');
  await until(() => document.getElementById('fromAddress').value === 'Unsaved editor origin', 'Route editor input failed');
  const finishEditorGeocodes = [];
  window.fetch = url => url.includes('nominatim')
    ? new Promise(resolve => { finishEditorGeocodes.push(() => resolve({ json: async () => [{ lat: '-26', lon: '28' }] })); })
    : Promise.resolve({ json: async () => ({ code: 'Ok', routes: [{ distance: 100, duration: 60, legs: [{ steps: [] }] }] }) });
  button('Find Quickest Route').click();
  await until(() => finishEditorGeocodes.length === 2, 'Delayed editor route lookup did not start');
  const routeWrites = window.testWriteCount;
  window.testRoleState = guestRole;
  render(IncidentRouteFinder);
  await until(() => document.getElementById('guest-from-address') && container.textContent.includes('Loading saved routes'), 'Guest route read did not start');
  assert(!container.textContent.includes('Private draft') && !container.textContent.includes('Unsaved editor origin'), 'Guest saw route draft');
  finishEditorGeocodes.forEach(finish => finish());
  await until(() => container.textContent.includes('Saved destination'), 'Guest did not see saved route');
  assert(!button('Favorite') && !button('Unfavorite') && !button('Delete') && !button('Save & Continue to Weather Information') && !container.textContent.includes('★ Favorite'), 'Guest route exposed write controls or local favorites');
  button('Load').click();
  await until(() => container.textContent.includes('Saved direction'), 'Guest could not load saved route');
  assert(document.getElementById('guest-from-address').value === 'Saved origin', 'Guest loaded wrong route');
  window.fetch = async url => {
    if (url.includes('limit=7')) return { ok: true, json: async () => [{ display_name: 'Guest Station Road' }] };
    if (url.includes('nominatim.openstreetmap.org')) return { ok: true, json: async () => [{ lat: '-26', lon: '28' }] };
    if (url.includes('router.project-osrm.org')) return { ok: true, json: async () => ({ code: 'Ok', routes: [{ distance: 1200, duration: 180, legs: [{ steps: [{ maneuver: { type: 'turn', modifier: 'left' }, name: 'Main Road', distance: 500, duration: 60 }] }] }] }) };
    throw new Error('Unexpected guest route request');
  };
  const guestFrom = document.getElementById('guest-from-address');
  guestFrom.focus();
  setInput(guestFrom, 'Station');
  await until(() => button('Guest Station Road'), 'Guest address suggestions failed');
  button('Guest Station Road').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  await until(() => guestFrom.value === 'Guest Station Road', 'Guest could not select address suggestion');
  button('Find Quickest Route').click();
  await until(() => container.textContent.includes('Turn left onto Main Road'), 'Guest could not browse directions');
  assert(localStorage.getItem(routeKey) === routeDraft && localStorage.getItem(favoriteKey) === favoriteDraft && window.testWriteCount === routeWrites, 'Guest route browsing changed drafts or wrote records');
  button('View Weather Information').click();
  assert(window.testNavigation === '/control/emergency-incident-logging/weather', 'Guest route navigation failed');
  window.testRoleState = userRole;
  render(IncidentRouteFinder);
  await until(() => document.getElementById('fromAddress')?.value === 'Unsaved editor origin', 'Route editor state was lost after role transition');
  let editorSuggestionRequests = 0;
  window.fetch = async () => { editorSuggestionRequests += 1; return { ok: true, json: async () => [] }; };
  const editorFrom = document.getElementById('fromAddress');
  editorFrom.focus();
  setInput(editorFrom, 'Private pending suggestion');
  await until(() => editorFrom.value === 'Private pending suggestion', 'Editor suggestion input failed');
  window.testRoleState = roleError;
  render(IncidentRouteFinder);
  await until(() => !document.getElementById('fromAddress'), 'Route editor remained visible after role error');
  await new Promise(resolve => setTimeout(resolve, 350));
  assert(editorSuggestionRequests === 0, 'Editor draft suggestion was requested after role became unresolved');
  window.testGuestRoutesError = { message: 'read failed' };
  window.testRoleState = guestRole;
  render(IncidentRouteFinder);
  await until(() => container.textContent.includes('Unable to load saved routes'), 'Route read failure not shown');
  assert(!container.textContent.includes('Saved origin') && !container.textContent.includes('Private draft'), 'Route error exposed stale data');
  window.testRoleState = loadingRole;
  render(IncidentRouteFinder);
  await until(() => !container.textContent.includes('Unable to load saved routes'), 'Route error persisted after transition');
  window.testGuestRoutesError = null;
  window.testGuestRoutes = [savedRoute, { ...savedRoute, id: 12, directions: [null] }];
  window.testRoleState = guestRole;
  render(IncidentRouteFinder);
  await until(() => container.textContent.includes('Unable to load saved routes'), 'Malformed route was not reported');
  assert(!container.textContent.includes('Saved origin'), 'Malformed route displayed partial data');
  root.unmount();
  window.fetch = originalFetch;

  window.testGuestMedia = [{ id: 25, file_name: 'saved-photo.png', file_path: 'incident/saved-photo.png', file_size: 4, mime_type: 'image/png' }];
  window.testRoleState = loadingRole;
  root = createRoot(container);
  render(IncidentMultiMediaFiles);
  await until(() => container.textContent.includes('read-only access'), 'Media unresolved role did not fail closed');
  assert(!document.getElementById('incident-media-upload') && !button('Upload'), 'Media editor exposed during role resolution');
  window.testRoleState = userRole;
  render(IncidentMultiMediaFiles);
  await until(() => document.getElementById('incident-media-upload') && container.textContent.includes('saved-photo.png'), 'Media editor did not load persisted items');
  const transferDraft = new DataTransfer();
  transferDraft.items.add(new File(['draft'], 'private-stage.png', { type: 'image/png' }));
  document.getElementById('incident-media-upload').files = transferDraft.files;
  document.getElementById('incident-media-upload').dispatchEvent(new Event('change', { bubbles: true }));
  await until(() => button('Upload') && !button('Upload').disabled, 'Media editor selection failed');
  button('Upload').click();
  await until(() => container.textContent.includes('private-stage.png'), 'Media editor staging failed');
  const mediaWrites = window.testWriteCount;
  const uploadCount = window.testUploads.length;
  const removedBefore = window.testRemoved;
  window.testRoleState = guestRole;
  render(IncidentMultiMediaFiles);
  await until(() => container.textContent.includes('Loading media files'), 'Guest media read did not start');
  assert(!container.textContent.includes('private-stage.png') && !document.getElementById('incident-media-upload'), 'Guest media exposed staged draft or upload');
  await until(() => container.textContent.includes('saved-photo.png'), 'Guest did not see persisted media');
  assert(!container.textContent.includes('private-stage.png') && !button('Delete') && !button('Upload') && !button('Save Files'), 'Guest media exposed staged draft or write controls');
  button('Open').click();
  await until(() => document.querySelector('img[alt="saved-photo.png"]'), 'Guest media preview did not open');
  window.testDownloadError = true;
  button('Download').click();
  await until(() => container.textContent.includes('Unable to download this media file'), 'Guest media download error not reported');
  assert(window.testDownload === 'incident/saved-photo.png', 'Guest media download targeted wrong file');
  window.testDownloadError = false;
  const clickAnchor = HTMLAnchorElement.prototype.click;
  let downloaded = '';
  HTMLAnchorElement.prototype.click = function () { downloaded = this.download; };
  button('Download').click();
  await until(() => downloaded === 'saved-photo.png', 'Guest media download did not succeed');
  HTMLAnchorElement.prototype.click = clickAnchor;
  button('View Record Lock Status').click();
  assert(window.testNavigation === '/control/emergency-incident-logging/lock-status', 'Guest media navigation failed');
  assert(window.testWriteCount === mediaWrites && window.testUploads.length === uploadCount && window.testRemoved === removedBefore, 'Guest media view performed a write');
  window.testRoleState = userRole;
  render(IncidentMultiMediaFiles);
  await until(() => container.textContent.includes('private-stage.png'), 'Staged media was lost after role transition');
  window.testRoleState = roleError;
  render(IncidentMultiMediaFiles);
  await until(() => !container.textContent.includes('private-stage.png'), 'Media draft visible after role error');
  window.testGuestMediaError = { message: 'read failed' };
  window.testRoleState = guestRole;
  render(IncidentMultiMediaFiles);
  await until(() => container.textContent.includes('Unable to load media files'), 'Guest media read error not shown');
  assert(!container.textContent.includes('private-stage.png') && !container.textContent.includes('saved-photo.png'), 'Media read error exposed stale data');
  window.testRoleState = loadingRole;
  render(IncidentMultiMediaFiles);
  await until(() => !container.textContent.includes('Unable to load media files'), 'Media error persisted after transition');
  window.testGuestMediaError = null;
  window.testGuestMedia = [{ id: 1, file_name: 'valid.png', file_path: 'valid.png', file_size: 1, mime_type: 'image/png' }, { id: 2, file_name: 'invalid.png', file_path: {}, file_size: 1, mime_type: 'image/png' }];
  window.testRoleState = guestRole;
  render(IncidentMultiMediaFiles);
  await until(() => container.textContent.includes('Unable to load media files'), 'Malformed media response was not reported');
  assert(!container.textContent.includes('valid.png') && window.testWriteCount === mediaWrites, 'Malformed media displayed partial data or wrote records');
  root.unmount();

  const callDraft = { incidentNumber: number, incidentDate: '2026-12-21', incidentTime: '13:45', shiftOnDuty: 'Blue', callTaker: 'Test Dispatcher', callName: 'Private caller', callerNumber: '123', incidentCategory: 'Emergency', incidentSubCategory: '', streetNo: '', streetName: 'Main', suburb: 'Central', secondCaller: '', secondCallerNumber: '' };
  localStorage.setItem('vfh_call_taking_form', JSON.stringify(callDraft));
  localStorage.setItem('vfh_current_incident_number', number);
  window.testGuestCall = { incident_number: number, incident_date: '2026-12-21', incident_time: '13:45', shift_on_duty: 'Red', call_taker_name: 'Saved operator', caller_name: 'Saved caller', caller_number: '456', second_caller_name: null, second_caller_number: null, incident_category: 'Emergency', incident_sub_category: null, street_no: null, street_name: 'Saved street', suburb: 'Central' };
  window.testRoleState = loadingRole;
  root = createRoot(container);
  render(IncidentCallTaking);
  await until(() => container.textContent.includes('read-only access'), 'Call taking did not fail closed');
  assert(!container.textContent.includes('Private caller') && !document.getElementById('callName'), 'Call draft visible while role loading');
  window.testRoleState = userRole;
  render(IncidentCallTaking);
  await until(() => document.getElementById('callName')?.value === 'Private caller', 'Call editor did not restore draft');
  setInput(document.getElementById('callName'), 'Edited private caller');
  await until(() => JSON.parse(localStorage.getItem('vfh_call_taking_form')).callName === 'Edited private caller', 'Call editor did not save draft');
  const savedCallDraft = localStorage.getItem('vfh_call_taking_form');
  const callWrites = window.testWriteCount;
  window.testRoleState = guestRole;
  render(IncidentCallTaking);
  await until(() => container.textContent.includes('Loading call details'), 'Guest call read did not start');
  assert(!container.textContent.includes('Edited private caller') && !button('Dispatch Incident'), 'Guest saw call draft or write controls');
  await until(() => container.textContent.includes('Saved caller'), 'Saved call details not shown');
  assert(container.textContent.includes('Saved operator') && !button('Cancel Incident'), 'Guest call details or controls incorrect');
  button('View Incident Dispatching').click();
  assert(window.testNavigation === '/control/emergency-incident-logging/dispatching', 'Guest call navigation failed');
  window.testRoleState = roleError;
  render(IncidentCallTaking);
  await until(() => !container.textContent.includes('Saved caller'), 'Call data remained after role error');
  window.testGuestCallError = { message: 'read failed' };
  window.testRoleState = guestRole;
  render(IncidentCallTaking);
  await until(() => container.textContent.includes('Unable to load call details'), 'Call read error not shown');
  assert(!container.textContent.includes('Saved caller') && !container.textContent.includes('Edited private caller'), 'Call failure exposed stale data');
  window.testGuestCallError = null;
  window.testRoleState = loadingRole;
  render(IncidentCallTaking);
  await until(() => container.textContent.includes('read-only access'), 'Call role did not reset');
  const selectedNumber = '2026-12-21 13:50:00 0002';
  window.testLocation = { pathname: '/control/emergency-incident-logging/call-taking', state: { selectedIncident: { incidentNumber: selectedNumber, incidentDate: '2026-12-21', incidentTime: '13:50' } } };
  window.testGuestCall = { ...window.testGuestCall, incident_number: selectedNumber, caller_name: 'Selected caller' };
  window.testRoleState = guestRole;
  render(IncidentCallTaking);
  await until(() => container.textContent.includes('Selected caller'), 'Guest selection did not load selected call');
  assert(localStorage.getItem('vfh_current_incident_number') === selectedNumber && localStorage.getItem('vfh_call_taking_form') === savedCallDraft, 'Guest selection changed the editor draft or failed to select');
  window.testGuestCall = { ...window.testGuestCall, caller_name: { invalid: true } };
  window.testRoleState = loadingRole;
  render(IncidentCallTaking);
  await until(() => container.textContent.includes('read-only access'), 'Call role did not reset for malformed data');
  window.testRoleState = guestRole;
  render(IncidentCallTaking);
  await until(() => container.textContent.includes('Unable to load call details'), 'Malformed call record was not reported');
  assert(window.testWriteCount === callWrites && localStorage.getItem('vfh_call_taking_form') === savedCallDraft, 'Guest call view modified data');
  assert(window.testLocation?.state === null, 'Guest selection state was not consumed');
  window.testRoleState = userRole;
  render(IncidentCallTaking);
  await until(() => document.getElementById('callName')?.value === 'Edited private caller', 'Call editor draft lost after guest visit');
  assert(localStorage.getItem('vfh_call_taking_form') === savedCallDraft, 'Guest selection overwrote the editor draft after role transition');
  window.testLocation = null;
  root.unmount();

  localStorage.setItem('vfh_current_incident_number', number);
  const lockKey = `vfh_lock_status_${number}`;
  const lockDraft = JSON.stringify({ incidentNumber: number, dispatcherConfirm: true, dispatcherMeta: 'Private lock draft', dispatcherDisabled: true, oicDisabled: false, adminDisabled: true, saveDisabled: true });
  localStorage.setItem(lockKey, lockDraft);
  window.testGuestLock = { dispatcher_confirmed: true, dispatcher_confirmed_by: 'Saved dispatcher', dispatcher_confirmed_at: '2026-12-21T13:45:00Z', oic_confirmed: false, oic_confirmed_by: null, oic_confirmed_at: null, admin_confirmed: false, admin_confirmed_by: null, admin_confirmed_at: null };
  window.testRoleState = loadingRole;
  root = createRoot(container);
  render(IncidentRecordLockStatus);
  await until(() => container.textContent.includes('read-only access'), 'Lock role did not fail closed');
  assert(!container.textContent.includes('Private lock draft') && localStorage.getItem(lockKey) === lockDraft, 'Lock draft exposed or overwritten during loading');
  window.testRoleState = guestRole;
  render(IncidentRecordLockStatus);
  await until(() => container.textContent.includes('Saved dispatcher'), 'Guest saved lock status not shown');
  assert(!container.textContent.includes('Private lock draft') && !container.querySelector('input[type=checkbox]') && !button('Save & Continue to the Incident Report'), 'Guest lock page exposed draft or write controls');
  button('View Incident Report').click();
  assert(window.testNavigation === '/control/emergency-incident-logging/report', 'Guest lock report navigation failed');
  window.testRoleState = roleError;
  render(IncidentRecordLockStatus);
  await until(() => !container.textContent.includes('Saved dispatcher'), 'Lock data persisted after role error');
  window.testGuestLockError = { message: 'read failed' };
  window.testRoleState = guestRole;
  render(IncidentRecordLockStatus);
  await until(() => container.textContent.includes('Unable to load record lock status'), 'Lock read error not shown');
  assert(!container.textContent.includes('Saved dispatcher') && !container.textContent.includes('Private lock draft'), 'Lock error exposed stale data');
  window.testGuestLockError = null;
  window.testGuestLock = { ...window.testGuestLock, admin_confirmed_at: 'invalid' };
  window.testRoleState = loadingRole;
  render(IncidentRecordLockStatus);
  await until(() => container.textContent.includes('read-only access'), 'Lock role did not reset for malformed data');
  window.testRoleState = guestRole;
  render(IncidentRecordLockStatus);
  await until(() => container.textContent.includes('Unable to load record lock status'), 'Malformed lock record was not reported');
  assert(!container.textContent.includes('Saved dispatcher'), 'Malformed lock record displayed partial data');
  window.testRoleState = userRole;
  render(IncidentRecordLockStatus);
  await until(() => container.textContent.includes('Private lock draft'), 'Lock editor draft not restored');
  await wait(200);
  assert(container.textContent.includes('Private lock draft'), 'Persisted lock status overwrote the editor draft');
  window.testGuestLock = null;
  const checkboxes = container.querySelectorAll('input[type=checkbox]');
  assert(checkboxes[0].checked && !checkboxes[1].disabled, 'Lock editor state not restored');
  checkboxes[1].click();
  await until(() => container.textContent.includes('Confirm OIC Reconciliation Readiness'), 'Lock editor could not open confirmation');
  window.testRoleState = guestRole;
  render(IncidentRecordLockStatus);
  await until(() => container.textContent.includes('No saved record lock status'), 'Empty lock status not displayed');
  assert(!container.textContent.includes('Private lock draft') && !button('Confirm'), 'Lock editor controls leaked to guest');
  window.testRoleState = userRole;
  render(IncidentRecordLockStatus);
  await until(() => container.querySelectorAll('input[type=checkbox]')[1]?.checked, 'Unsaved lock confirmation lost on role transition');
  assert(localStorage.getItem(lockKey) === lockDraft && window.testWriteCount === callWrites, 'Guest lock view modified draft or records');
  const confirmDialog = title => [...container.querySelectorAll('h3')].find(item => item.textContent === title).parentElement;
  [...confirmDialog('Confirm OIC Reconciliation Readiness').querySelectorAll('button')].find(item => item.textContent === 'Confirm').click();
  await until(() => !container.querySelectorAll('input[type=checkbox]')[2].disabled, 'Lock editor did not confirm OIC');
  container.querySelectorAll('input[type=checkbox]')[2].click();
  [...confirmDialog('Confirm Admin Archival').querySelectorAll('button')].find(item => item.textContent === 'Confirm').click();
  await until(() => !button('Save & Continue to the Incident Report').disabled, 'Lock editor could not complete confirmations');
  const completedDraft = JSON.parse(localStorage.getItem(lockKey));
  assert(completedDraft.oicConfirm && completedDraft.adminConfirm && completedDraft.oicBy === 'Test User' && completedDraft.adminBy === 'Test User', 'Lock confirmation draft was saved with stale state');
  button('Save & Continue to the Incident Report').click();
  await until(() => window.testNavigation === '/control/emergency-incident-logging/report' && window.testWriteCount === callWrites + 1 && localStorage.getItem(lockKey) === null, 'Lock editor could not save, clear draft and navigate');
  root.unmount();

  document.body.dataset.stage = 'report-start';
  const drafts = {
    vfh_call_taking_form: JSON.stringify({ callName: 'PrivateCallDraft' }),
    [`vfh_dispatching_form:${number}`]: JSON.stringify({ dispatcher: 'PrivateDispatchDraft' }),
    [`vfh_dispatched_stations:${number}`]: JSON.stringify([{ name: 'PrivateStationDraft' }]),
    [`vfh_responding_vehicles:${number}`]: JSON.stringify([{ vehicle_value: 'PrivateResourceDraft' }]),
    [`vfh_incident_narrative:${number}`]: JSON.stringify([{ text: 'PrivateNarrativeDraft' }]),
    [`vfh_incident_narrative_oic:${number}`]: 'PrivateOicDraft',
    [`vfh_casualties:${number}`]: JSON.stringify([{ description: 'PrivateCasualtyDraft' }]),
    [`vfh_property_info:${number}`]: JSON.stringify({ ownerName: 'PrivatePropertyDraft' }),
    [`vfh_property_info_list:${number}`]: JSON.stringify([{ ownerName: 'PrivatePropertyListDraft' }]),
    [`vfh_damage_loss:${number}`]: JSON.stringify({ possibleCause: 'PrivateLossDraft' }),
    [`vfh_damage_loss_list:${number}`]: JSON.stringify([{ possibleCause: 'PrivateLossListDraft' }]),
    [`vfh_equipment_used:${number}`]: JSON.stringify({ items: [{ name: 'PrivateEquipmentDraft' }] }),
    [`vfh_route_directions_${number}`]: JSON.stringify({ fromAddress: 'PrivateRouteDraft' }),
    [`vfh_lock_status_${number}`]: JSON.stringify({ dispatcherBy: 'PrivateLockDraft' }),
    vfh_current_incident_date: 'PrivateDateDraft'
  };
  Object.entries(drafts).forEach(([key, value]) => localStorage.setItem(key, value));
  localStorage.setItem('vfh_current_incident_number', number);
  window.testReportData = {
    '03_ecc_03_01_Incident_Call_Taking': { caller_name: 'SavedReportCaller', incident_date: null },
    '03_ecc_03_02_Incident_Call_Dispatching': { dispatcher_name: 'SavedReportDispatcher', dispatched_stations: [] },
    '03_ecc_03_03_Responding_Resources': { responding_vehicles: [{ vehicle_value: 'SavedReportEngine', arrival_time: '10:00' }] },
    '03_ecc_03_04_Incident_Narrative': { oic_name: 'SavedReportOic', messages: [{ oic: 'SavedReportOic', text: 'SavedReportMessage', time: '12:00' }] },
    '03_ecc_03_07_Equipment_Used': [{ item_name: 'SavedReportEquipment', quantity: 2, cost_of_use: 4 }],
    '03_ecc_03_10_Weather_Information': { temperature: 'SavedReportWeather' },
    '03_ecc_03_11_Multi_Media_Files': [{ file_name: 'SavedReportPhoto' }],
    '03_ecc_03_13_Record_Lock_Status': { dispatcher_confirmed_by: 'SavedReportLock', oic_confirmed_by: null }
  };
  const originalCreateObjectURL = URL.createObjectURL;
  const pdfs = [];
  URL.createObjectURL = blob => { pdfs.push(blob); return originalCreateObjectURL.call(URL, blob); };
  const reportWrites = window.testWriteCount;
  window.testRoleState = loadingRole;
  root = createRoot(container);
  render(IncidentReport);
  await until(() => container.textContent.includes('read-only access'), 'Report role did not fail closed');
  assert(!button('Generate Incident PDF'), 'Report generation was available before role resolution');
  window.testRoleState = guestRole;
  render(IncidentReport);
  await until(() => button('Generate Incident PDF') && !button('Generate Incident PDF').disabled, 'Guest report generation unavailable');
  assert(button('View Incident Reports') && !button('Save & Continue to Incident Reports'), 'Guest report navigation exposed editor action');
  button('Generate Incident PDF').click();
  await until(() => pdfs.length === 1, 'Guest report PDF was not generated');
  const guestPdf = await pdfs[0].text();
  assert(guestPdf.includes('SavedReportCaller') && guestPdf.includes('SavedReportDispatcher') && guestPdf.includes('SavedReportEngine') && guestPdf.includes('SavedReportMessage') && guestPdf.includes('SavedReportEquipment') && guestPdf.includes('SavedReportWeather') && guestPdf.includes('SavedReportPhoto') && guestPdf.includes('SavedReportLock'), 'Guest PDF omitted saved report data');
  assert(!guestPdf.includes('Private') && window.testNavigation.startsWith('/pdf-viewer/'), 'Guest PDF leaked local drafts or did not open viewer');
  assert(Object.entries(drafts).every(([key, value]) => localStorage.getItem(key) === value) && window.testWriteCount === reportWrites, 'Guest PDF changed drafts or wrote records');
  const guestPdfKey = decodeURIComponent(window.testNavigation.split('/').pop());
  const guestPdfUrl = getGuestPdf(guestPdfKey, 'test-user');
  assert(guestPdfKey.startsWith('pdf_guest_') && guestPdfUrl?.startsWith('blob:'), 'Guest report was not bound to the current account in memory');
  assert(getGuestPdf(guestPdfKey, 'other-user') === null, 'Another account can resolve the guest report');
  document.body.dataset.stage = 'report-viewer';
  window.testLocation = { pathname: window.testNavigation, state: null };
  window.testRole = 'guest';
  render(PDFJSViewer);
  for (let i = 0; i < 1000 && !(button('🖨️ Print') && !button('🖨️ Print').disabled); i++) {
    await fetch('/__test_ping', { cache: 'no-store' });
    await wait(20);
  }
  assert(button('🖨️ Print') && !button('🖨️ Print').disabled, `Guest PDF viewer failed: ${container.textContent}`);
  let printCalled = false;
  let printUrl = '';
  const printWindow = { onload: null, print: () => { printCalled = true; }, close: () => {} };
  const originalOpen = window.open;
  window.open = url => { printUrl = url; return printWindow; };
  button('🖨️ Print').click();
  assert(printUrl === guestPdfUrl && typeof printWindow.onload === 'function', 'Viewer print did not target the account-bound generated PDF');
  assert(!button('📧 Email'), 'Guest viewer exposed document email export');
  printWindow.onload();
  await until(() => printCalled, 'Viewer did not invoke printing');
  window.open = originalOpen;
  synchronizePdfOwner(pdfOwner('test-user', 'user'));
  assert(getGuestPdf(guestPdfKey, 'test-user') === null, 'Role change did not revoke registered guest PDFs');
  sessionStorage.setItem('pdf_previous_role_document', guestPdfUrl);
  synchronizePdfOwner(pdfOwner('test-user', 'guest'));
  assert(sessionStorage.getItem('pdf_previous_role_document') === null, 'Role change did not clear prior account PDF cache');
  const userPdfUrl = URL.createObjectURL(pdfs[0]);
  sessionStorage.setItem('pdf_user_previous_role', userPdfUrl);
  window.testRole = 'user';
  window.testLocation = { pathname: '/pdf-viewer/pdf_user_previous_role', state: null };
  render(PDFJSViewer);
  for (let i = 0; i < 1000 && !(button('🖨️ Print') && !button('🖨️ Print').disabled); i++) {
    await fetch('/__test_ping', { cache: 'no-store' });
    await wait(20);
  }
  assert(button('🖨️ Print') && !button('🖨️ Print').disabled, 'Existing authenticated PDF viewing was broken');
  window.testRole = 'guest';
  synchronizePdfOwner(pdfOwner('test-user', 'guest'));
  render(PDFJSViewer);
  await until(() => container.textContent.includes('not available to guest accounts'), 'Guest could open a cached PDF from the prior role');
  assert(!button('🖨️ Print') || button('🖨️ Print').disabled, 'Prior-role PDF remained printable after role change');
  window.testLocation = null;
  render(IncidentReport);
  await until(() => button('Generate Incident PDF') && !button('Generate Incident PDF').disabled, 'Report did not return from viewer');
  document.body.dataset.stage = 'report-failures';
  const reportPdfCount = pdfs.length;
  const failures = ['03_ecc_03_01_Incident_Call_Taking', '03_ecc_03_07_Equipment_Used', '03_ecc_03_10_Weather_Information'];
  for (const table of failures) {
    await until(() => button('Generate Incident PDF') && !button('Generate Incident PDF').disabled, 'Report did not finish generating');
    window.testReportError = table;
    button('Generate Incident PDF').click();
    await until(() => container.querySelector('[role=alert]')?.textContent.includes(table.includes('Weather') ? 'Weather Information' : table), `Report read error not surfaced for ${table}`);
    assert(pdfs.length === reportPdfCount, `Partial PDF generated for ${table}`);
  }
  window.testReportError = null;
  window.testReportData['03_ecc_03_07_Equipment_Used'] = [null];
  await until(() => button('Generate Incident PDF') && !button('Generate Incident PDF').disabled, 'Report did not finish after read error');
  button('Generate Incident PDF').click();
  await until(() => container.querySelector('[role=alert]')?.textContent.includes('03_ecc_03_07_Equipment_Used'), 'Malformed report list not reported');
  assert(pdfs.length === reportPdfCount, 'Malformed data produced partial PDF');
  window.testReportData['03_ecc_03_07_Equipment_Used'] = [];
  document.body.dataset.stage = 'report-guest-transition';
  let releaseReport;
  window.testReportHold = new Promise(resolve => { releaseReport = resolve; });
  await until(() => button('Generate Incident PDF') && !button('Generate Incident PDF').disabled, 'Report did not finish after malformed data');
  button('Generate Incident PDF').click();
  await until(() => button('Generating PDF...'), 'Delayed report did not begin');
  window.testRoleState = roleError;
  render(IncidentReport);
  await until(() => container.textContent.includes('read-only access'), 'Report did not hide during role error');
  releaseReport();
  window.testReportHold = null;
  await wait(100);
  assert(pdfs.length === reportPdfCount && !container.textContent.includes('Unable to load report data'), 'Stale guest report completed after role transition');
  window.testReportData = {};
  document.body.dataset.stage = 'report-editor';
  window.testRoleState = userRole;
  render(IncidentReport);
  await until(() => button('Generate Incident PDF') && !button('Generate Incident PDF').disabled, 'Editor report did not restore');
  button('Generate Incident PDF').click();
  await until(() => pdfs.length === reportPdfCount + 1, 'Editor report PDF not generated');
  const editorPdf = await pdfs[pdfs.length - 1].text();
  assert(editorPdf.includes('PrivateCallDraft') && editorPdf.includes('PrivateNarrativeDraft') && editorPdf.includes('PrivateLockDraft'), 'Editor report lost existing local fallback behavior');
  document.body.dataset.stage = 'report-editor-transition';
  window.testReportHold = new Promise(resolve => { releaseReport = resolve; });
  await until(() => button('Generate Incident PDF') && !button('Generate Incident PDF').disabled, 'Editor report did not finish');
  button('Generate Incident PDF').click();
  await until(() => button('Generating PDF...'), 'Delayed editor report did not begin');
  window.testRoleState = guestRole;
  render(IncidentReport);
  await until(() => button('View Incident Reports'), 'Guest role did not resolve during editor report');
  releaseReport();
  window.testReportHold = null;
  await wait(100);
  assert(pdfs.length === reportPdfCount + 1 && !container.textContent.includes('Private'), 'Editor report leaked after role transition');
  window.testReportData = null;
  URL.createObjectURL = originalCreateObjectURL;
  root.unmount();
}
run().then(() => { document.body.dataset.result = 'pass'; }).catch(error => {
  document.body.dataset.result = 'fail';
  document.body.dataset.error = error.stack || String(error);
});
