import React from 'react';
import { createRoot } from 'react-dom/client';
import { VehiclesRegistered } from '../src/pages/Admin/Register/VehiclesRegistered';
import { LeaveRecords } from '../src/pages/Admin/HR/LeaveRecords';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(predicate, message) {
  for (let i = 0; i < 250; i++) {
    if (predicate()) return;
    await wait(20);
  }
  throw new Error(message);
}
function assert(value, message) { if (!value) throw new Error(message); }
const button = text => [...document.querySelectorAll('button')].find(item => item.textContent.trim() === text);
const pages = [
  { component: VehiclesRegistered, text: 'F1', deleteButton: true },
  { component: LeaveRecords, text: 'Test Employee', certificate: true }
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
      await until(() => document.body.textContent.includes(page.text), `Missing data: ${page.text}`);
      assert(Boolean(button('Edit')) === writable, `${page.text} edit visibility incorrect for ${JSON.stringify(state)}`);
      if (page.deleteButton) assert(Boolean(button('Delete')) === writable, `${page.text} delete visibility incorrect`);
      if (page.certificate) assert(Boolean(button('View Certificate')), 'Certificate viewing disappeared');
      assert(window.writes === 0, 'Initial page load wrote data');
      if (writable) {
        if (page.deleteButton) {
          button('Delete').click();
          await until(() => Boolean(button('Cancel')), 'Delete confirmation missing');
        } else {
          button('Edit').click();
          await until(() => Boolean(button('Save')), 'Edit form missing');
        }
        window.roleState = { role: 'guest', loading: false, refreshing: false, error: null };
        root.render(React.createElement(page.component));
        await until(() => !button('Delete') && !button('Save') && !button('Edit'), 'Role downgrade did not close mutation UI');
        assert(window.writes === 0, 'Downgrade caused a write');
      }
      root.unmount();
    }
  }
  const root = createRoot(document.getElementById('root'));
  window.writes = 0;
  window.roleState = { role: 'user', loading: false, refreshing: false, error: null };
  root.render(React.createElement(VehiclesRegistered));
  await until(() => button('Delete'), 'Vehicle delete unavailable to user');
  button('Delete').click();
  await until(() => document.querySelector('[role=dialog]'), 'Confirmation not open');
  document.querySelector('[role=dialog] button:last-child').click();
  await until(() => window.writes === 1, 'User delete did not write');
  root.unmount();

  window.writes = 0;
  const leaveRoot = createRoot(document.getElementById('root'));
  leaveRoot.render(React.createElement(LeaveRecords));
  await until(() => button('Edit'), 'Leave edit unavailable to user');
  button('Edit').click();
  await until(() => button('Save'), 'Leave editor missing');
  let release;
  window.holdAuth = new Promise(resolve => { release = resolve; });
  button('Save').click();
  await until(() => window.authStarted, 'Leave save did not start');
  window.roleState = { role: 'guest', loading: false, refreshing: false, error: null };
  leaveRoot.render(React.createElement(LeaveRecords));
  await until(() => !button('Saving...') && !button('Edit'), 'Leave editor remained after downgrade');
  release();
  await wait(100);
  assert(window.writes === 0, `In-flight leave save wrote after downgrade: ${window.writes} ${window.lastWrite}`);
  leaveRoot.unmount();
}
run().then(() => { document.body.dataset.result = 'pass'; }).catch(error => {
  document.body.dataset.result = 'fail';
  document.body.dataset.error = error.stack || String(error);
});
