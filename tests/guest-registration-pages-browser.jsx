import React from 'react';
import { createRoot } from 'react-dom/client';
import { VehicleEnhanced } from '../src/pages/Admin/Register/VehicleEnhanced';
import { Equipment } from '../src/pages/Admin/Register/Equipment';
import { LeaveRecording } from '../src/pages/Admin/HR/LeaveRecording';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(predicate, message) {
  for (let i = 0; i < 200; i++) {
    if (predicate()) return;
    await wait(20);
  }
  throw new Error(message);
}
function assert(value, message) { if (!value) throw new Error(message); }
const button = text => [...document.querySelectorAll('button')].find(item => item.textContent.trim() === text);
const pages = [
  { component: VehicleEnhanced, title: 'Vehicle Registration Form', action: 'Register New Vehicle' },
  { component: Equipment, title: 'Equipment Registration Form', action: 'Add New Equipment' },
  { component: LeaveRecording, title: 'Leave Recording', action: 'Add' }
];

async function run() {
  for (const page of pages) {
    for (const state of [
      { role: 'guest' }, { role: 'pending' }, { role: null, loading: true },
      { role: 'user', error: 'verification failed' }, { role: 'user', refreshing: true }, { role: 'user' }
    ]) {
      const writable = state.role === 'user' && !state.error && !state.refreshing;
      window.roleState = { loading: false, refreshing: false, error: null, ...state };
      window.writes = 0;
      const root = createRoot(document.getElementById('root'));
      root.render(React.createElement(page.component));
      await until(() => document.body.textContent.includes(page.title) || document.querySelector('[role=status]'), 'Page failed to render');
      assert(Boolean(button(page.action)) === writable, `${page.action} visibility incorrect for ${JSON.stringify(state)}`);
      assert(writable || document.body.textContent.includes('Read-only access'), 'Missing read-only message');
      assert(window.writes === 0, 'Initial page load wrote data');
      if (writable) {
        button(page.action).click();
        await wait(100);
        window.roleState = { role: 'guest', loading: false, refreshing: false, error: null };
        root.render(React.createElement(page.component));
        await until(() => document.body.textContent.includes('Read-only access'), 'Role downgrade did not hide form');
        assert(!button(page.action), 'Mutation controls remain after downgrade');
      }
      root.unmount();
    }
  }
  window.roleState = { role: 'user', loading: false, refreshing: false, error: null };
  window.writes = 0;
  let release;
  window.holdDuplicate = new Promise(resolve => { release = resolve; });
  const root = createRoot(document.getElementById('root'));
  root.render(React.createElement(Equipment));
  await until(() => button('Add New Equipment'), 'Equipment page missing');
  button('Add New Equipment').click();
  await until(() => document.querySelector('#equipment_name') && !document.querySelector('#equipment_name').disabled, 'Equipment form not enabled');
  const input = document.querySelector('#equipment_name');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Test equipment');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('#equipment-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await until(() => window.duplicateStarted, 'Equipment submission did not start');
  window.roleState = { role: 'guest', loading: false, refreshing: false, error: null };
  root.render(React.createElement(Equipment));
  await until(() => document.body.textContent.includes('Read-only access'), 'Equipment downgrade not applied');
  release();
  await wait(100);
  assert(window.writes === 0, 'In-flight equipment submission wrote after role downgrade');
  root.unmount();

  window.holdDuplicate = null;
  window.roleState = { role: 'user', loading: false, refreshing: false, error: null };
  const userRoot = createRoot(document.getElementById('root'));
  userRoot.render(React.createElement(Equipment));
  await until(() => button('Add New Equipment'), 'Equipment page missing for user');
  button('Add New Equipment').click();
  await until(() => document.querySelector('#equipment_name') && !document.querySelector('#equipment_name').disabled, 'User equipment form not enabled');
  const userInput = document.querySelector('#equipment_name');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(userInput, 'Test equipment');
  userInput.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('#equipment-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await until(() => window.writes === 1, 'User equipment submission did not write');
  userRoot.unmount();
}
run().then(() => { document.body.dataset.result = 'pass'; }).catch(error => {
  document.body.dataset.result = 'fail';
  document.body.dataset.error = error.stack || String(error);
});
