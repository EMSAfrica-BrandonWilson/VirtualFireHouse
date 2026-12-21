import React from 'react';
import { createRoot } from 'react-dom/client';
import { IncidentCallTaking } from '../src/pages/Control/IncidentCallTaking';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function assert(value, message) { if (!value) throw new Error(message); }
async function until(predicate, message) {
  for (let i = 0; i < 150; i++) { if (predicate()) return; await wait(20); }
  throw new Error(message);
}

async function run() {
  const number = '2026-12-21 13:45:00 0001';
  localStorage.setItem(`vfh_dispatching_form:${number}`, JSON.stringify({ dispatcher: 'Draft dispatcher' }));
  const container = document.getElementById('root');
  let root = createRoot(container);
  root.render(React.createElement(IncidentCallTaking));
  await until(() => document.querySelector('[title="Emergency Incident Number"]'), 'Selected incident number was not displayed');
  const heading = document.querySelector('#call-taking-title');
  const display = document.querySelector('[title="Emergency Incident Number"]');
  assert(display.textContent.trim() === number, 'Wrong incident number displayed');
  assert(display.parentElement === heading.parentElement, 'Incident number is not inline with the heading');
  assert(!document.querySelector('input[name="incidentNumber"]'), 'Incident number still has an input field');
  assert(![...document.querySelectorAll('label')].some(label => label.textContent === 'Emergency Incident Number'), 'Incident number still has a visible label');
  const style = getComputedStyle(display);
  assert(style.color === 'rgb(220, 53, 69)' && Number(style.fontWeight) >= 700, 'Incident number is not bold red text');
  assert(parseFloat(style.fontSize) >= 24, 'Incident number font is too small');
  const titleBox = heading.getBoundingClientRect();
  const numberBox = display.getBoundingClientRect();
  const rowBox = display.parentElement.getBoundingClientRect();
  const dividerBox = display.parentElement.nextElementSibling.getBoundingClientRect();
  assert(dividerBox.top - rowBox.bottom <= 15, 'Divider is too far below the title row');
  assert(Math.abs(numberBox.right - rowBox.right) < 1 && numberBox.left > titleBox.right && numberBox.top < titleBox.bottom, 'Incident number is not right aligned on the title row');
  assert(JSON.parse(localStorage.getItem('vfh_call_taking_form')).incidentNumber === number, 'Selected incident number was not persisted');
  assert(![...document.querySelectorAll('button')].find(button => button.textContent === 'Dispatch Incident').disabled, 'Selected incident was not activated');
  await until(() => ![...document.querySelectorAll('button')].find(button => button.textContent === 'Cancel Incident').disabled, 'Selected pending incident could not be cancelled');
  root.unmount();
  root = createRoot(container);
  root.render(React.createElement(IncidentCallTaking));
  await until(() => document.querySelector('[title="Emergency Incident Number"]'), 'Saved incident number was not restored');
  await until(() => ![...document.querySelectorAll('button')].find(button => button.textContent === 'Cancel Incident').disabled, 'Restored pending incident could not be cancelled');
  const cancel = [...document.querySelectorAll('button')].find(button => button.textContent === 'Cancel Incident');
  cancel.click();
  await until(() => document.querySelector('input[name="cancelReason"]'), 'Cancellation confirmation was not opened');
  window.alert = () => {};
  const delayResponse = document.querySelector('input[name="cancelReason"][value="Delay Response"]');
  assert(delayResponse && delayResponse.closest('label').textContent.trim() === 'Delay Response', 'Delay Response reason is missing');
  delayResponse.click();
  await until(() => [...document.querySelectorAll('button')].some(button => button.textContent === 'Confirm Delay' && !button.disabled), 'Delay reason was not selected');
  assert(container.textContent.includes('form drafts will remain available'), 'Delay confirmation does not describe the outcome');
  [...document.querySelectorAll('button')].find(button => button.textContent === 'Confirm Delay').click();
  await until(() => window.testCancellation && !document.querySelector('input[name="cancelReason"]'), 'Delay was not recorded');
  assert(window.testCancellation.incident_number === number && window.testCancellation.cancel_reason === 'Delay Response', 'Delay recorded the wrong incident or reason');
  assert(!document.querySelector('[title="Emergency Incident Number"]') && !localStorage.getItem('vfh_current_incident_number'), 'Delay did not clear the active incident');
  assert(localStorage.getItem(`vfh_dispatching_form:${number}`), 'Delay cleared the incident draft');
  assert(JSON.parse(localStorage.getItem(`vfh_call_taking_form:${number}`)).incidentNumber === number, 'Delay did not preserve the call-taking draft');
  assert([...document.querySelectorAll('button')].find(button => button.textContent === 'Cancel Incident').disabled, 'Cancel button remained active after delay');
  assert([...document.querySelectorAll('button')].find(button => button.textContent === 'Dispatch Incident').disabled, 'Dispatch button remained active after delay');
  root.unmount();

  root = createRoot(container);
  root.render(React.createElement(IncidentCallTaking));
  await until(() => document.getElementById('call-taking-title'), 'Call-taking page did not reload');
  assert(!document.querySelector('[title="Emergency Incident Number"]'), 'Delayed incident was restored without selection');
  root.unmount();
  window.selectTestIncident();
  root = createRoot(container);
  root.render(React.createElement(IncidentCallTaking));
  await until(() => [...document.querySelectorAll('button')].some(button => button.textContent === 'Cancel Incident' && !button.disabled), 'Delayed incident could not be selected again');
  [...document.querySelectorAll('button')].find(button => button.textContent === 'Cancel Incident').click();
  await until(() => document.querySelector('input[name="cancelReason"][value="Operator Error"]'), 'Cancellation confirmation was not reopened');
  document.querySelector('input[name="cancelReason"][value="Operator Error"]').click();
  await until(() => [...document.querySelectorAll('button')].some(button => button.textContent === 'Confirm Cancellation' && !button.disabled), 'Cancellation reason was not selected');
  [...document.querySelectorAll('button')].find(button => button.textContent === 'Confirm Cancellation').click();
  await until(() => window.testCancellation?.cancel_reason === 'Operator Error' && !document.querySelector('[title="Emergency Incident Number"]'), 'Cancellation did not complete');
  assert(!localStorage.getItem('vfh_current_incident_number') && !localStorage.getItem(`vfh_dispatching_form:${number}`), 'Cancellation did not clear incident drafts');
  assert([...document.querySelectorAll('button')].find(button => button.textContent === 'Cancel Incident').disabled, 'Cancel button remained enabled after cancellation');
  root.unmount();
  window.testCancellation = null;

  localStorage.setItem('vfh_call_taking_form', JSON.stringify({ incidentNumber: number }));
  window.testBlockedTable = '03_ecc_03_02_Incident_Call_Dispatching';
  root = createRoot(container);
  root.render(React.createElement(IncidentCallTaking));
  await until(() => container.textContent.includes('Cancellation is unavailable'), 'Progressed incident was not identified');
  assert([...document.querySelectorAll('button')].find(button => button.textContent === 'Cancel Incident').disabled, 'Progressed incident cancellation was enabled');
  root.unmount();

  window.testBlockedTable = '';
  window.testFailedTable = '03_ecc_03_01_Incident_Call_Taking';
  root = createRoot(container);
  root.render(React.createElement(IncidentCallTaking));
  await until(() => document.querySelector('[role="alert"]')?.textContent.includes('Could not verify incident status'), 'Status lookup failure was not displayed');
  assert([...document.querySelectorAll('button')].find(button => button.textContent === 'Cancel Incident').disabled, 'Cancellation was enabled after a failed lookup');
  root.unmount();
}
run().then(() => { document.body.dataset.result = 'pass'; }).catch(error => {
  document.body.dataset.result = 'fail';
  document.body.dataset.error = error.stack || String(error);
});
