import React from 'react';
import { createRoot } from 'react-dom/client';
import { ShiftSystemDefinition } from '../src/pages/Admin/Register/ShiftSystemDefinition';
import { mock } from './shift-system-delete-mock';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(predicate, message) {
  for (let i = 0; i < 150; i++) { if (predicate()) return; await wait(20); }
  throw new Error(message);
}
function assert(value, message) { if (!value) throw new Error(message); }
function button(text) { return [...document.querySelectorAll('button')].find(item => item.textContent === text); }

async function run() {
  const root = createRoot(document.getElementById('root'));
  root.render(React.createElement(ShiftSystemDefinition));
  await until(() => button('Delete Shift System') && !button('Delete Shift System').disabled, 'Default system did not load');
  let confirmation = '';
  window.confirm = message => { confirmation = message; return false; };
  button('Delete Shift System').click();
  assert(confirmation.includes('Default Shift') && confirmation.includes('default system'), 'Default warning missing');
  assert(mock.deletes.length === 0, 'Cancellation deleted a system');

  button('Edit').click();
  await until(() => button('Delete Shift System').disabled, 'Delete enabled during editing');
  button('Add New Shift').click();
  assert(mock.deletes.length === 0, 'Edit caused a delete');
  root.unmount();
  const nextRoot = createRoot(document.getElementById('root'));
  nextRoot.render(React.createElement(ShiftSystemDefinition));
  await until(() => button('Other Shift') && !button('Other Shift').disabled, 'Registered systems did not load');
  button('Other Shift').click();
  await until(() => document.querySelector('#systemNameSelect')?.value === 'Other Shift' && !button('Delete Shift System').disabled, 'Selected system did not load');
  button('Edit').click();
  await until(() => !button('Save Shift System').disabled, 'Edit did not unlock the form');
  button('Save Shift System').click();
  await until(() => document.body.textContent.includes('saved successfully'), 'Edited system was not saved');
  assert(mock.saved.active === false, 'Saving activated a selectable-only system');
  await until(() => !button('Delete Shift System').disabled, 'Saved system did not reload');
  window.confirm = () => true;
  mock.result = 'error';
  button('Delete Shift System').click();
  await until(() => document.body.textContent.includes('Delete denied'), 'Delete error not displayed');
  assert(document.querySelector('#systemNameSelect').value === 'Other Shift', 'Error cleared selection');
  mock.result = 'empty';
  button('Delete Shift System').click();
  await until(() => document.body.textContent.includes('deletion could not be verified'), 'Empty delete not reported');
  mock.result = 'success';
  button('Delete Shift System').click();
  await until(() => document.body.textContent.includes('deleted successfully'), 'Successful delete not reported');
  assert(mock.deletes.every(id => id === 2), 'Deletion targeted the wrong system');
  assert(document.querySelector('#systemNameSelect').value === '', 'Selection not cleared');
  assert(!button('Other Shift') && button('Default Shift'), 'Registered list not refreshed');
  assert(button('Delete Shift System').disabled, 'Delete enabled without a selected system');
  nextRoot.unmount();
}

run().then(() => { document.body.dataset.result = 'pass'; }).catch(error => {
  document.body.dataset.result = 'fail';
  document.body.dataset.error = error.stack || String(error);
});
