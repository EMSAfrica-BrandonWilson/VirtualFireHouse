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
import { FormGlobalStyles } from '../src/components/forms/FormDesignSystem';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function assert(value, message) { if (!value) throw new Error(message); }
async function until(predicate, message) {
  for (let i = 0; i < 200; i++) { if (predicate()) return; await wait(20); }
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
}
run().then(() => { document.body.dataset.result = 'pass'; }).catch(error => {
  document.body.dataset.result = 'fail';
  document.body.dataset.error = error.stack || String(error);
});
