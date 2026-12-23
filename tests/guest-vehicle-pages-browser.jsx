import React from 'react';
import { createRoot } from 'react-dom/client';
import { VehicleStationAssignment } from '../src/pages/Control/VehicleStationAssignment';
import VehiclesOutOfService from '../src/pages/Control/VehiclesOutOfService';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(predicate, message) {
  for (let i = 0; i < 200; i++) {
    if (predicate()) return;
    await wait(20);
  }
  throw new Error(message);
}
function assert(value, message) { if (!value) throw new Error(message); }
const buttons = () => [...document.querySelectorAll('button')];
const hasButton = text => buttons().some(button => button.textContent.includes(text));

async function run() {
  for (const state of [
    { role: 'guest' }, { role: 'pending' }, { role: null, loading: true },
    { role: 'user', error: 'verification failed' }, { role: 'user', refreshing: true }, { role: 'user' }
  ]) {
    const writable = state.role === 'user' && !state.error && !state.refreshing;
    window.roleState = { loading: false, refreshing: false, error: null, ...state };
    window.page = 'station';
    window.writes = 0;
    let root = createRoot(document.getElementById('root'));
    root.render(React.createElement(VehicleStationAssignment));
    await until(() => document.querySelector('tbody select'), 'Station assignment row not loaded');
    await wait(300);
    const selects = [...document.querySelectorAll('tbody select')];
    assert(selects.length === 3 && selects.every(select => select.disabled !== writable), `Station controls incorrect for ${JSON.stringify(state)}`);
    assert(hasButton('All Changes Saved') === writable, 'Station save visibility incorrect');
    assert(writable ? window.writes > 0 : window.writes === 0, 'Station auto-copy permissions incorrect');
    if (writable) {
      selects[0].value = 'In Service';
      selects[0].dispatchEvent(new Event('change', { bubbles: true }));
      await until(() => hasButton('Save All Changes'), 'Station edit not enabled');
      const writesBeforeSave = window.writes;
      buttons().find(button => button.textContent.includes('Save All Changes')).click();
      await until(() => window.writes > writesBeforeSave, 'Station save did not write');
      window.roleState = { role: 'guest', loading: false, refreshing: false, error: null };
      root.render(React.createElement(VehicleStationAssignment));
      await until(() => [...document.querySelectorAll('tbody select')].every(select => select.disabled), 'Station role downgrade did not disable controls');
      assert(!hasButton('Save All Changes'), 'Station save remained after downgrade');
    }
    root.unmount();

    window.roleState = { loading: false, refreshing: false, error: null, ...state };
    window.page = 'out';
    window.writes = 0;
    root = createRoot(document.getElementById('root'));
    root.render(React.createElement(VehiclesOutOfService));
    await until(() => hasButton('Previous Day'), 'Out-of-service page not loaded');
    buttons().find(button => button.textContent.includes('Previous Day')).click();
    await until(() => document.body.textContent.includes('Previous maintenance'), 'Historical fallback not shown');
    await wait(100);
    assert(hasButton('Edit Record') === writable && !hasButton('Create Daily Record'), 'Out-of-service record state incorrect');
    assert(hasButton('Edit') === writable, 'Out-of-service edit visibility incorrect');
    assert(writable ? window.writes > 0 : window.writes === 0, 'Out-of-service auto-copy permissions incorrect');
    if (writable) {
      buttons().find(button => button.textContent === 'Edit').click();
      await until(() => hasButton('Update'), 'Out-of-service edit did not open');
      window.roleState = { role: 'guest', loading: false, refreshing: false, error: null };
      root.render(React.createElement(VehiclesOutOfService));
      await until(() => !hasButton('Update'), 'Out-of-service edit remained after downgrade');
      assert(!hasButton('Edit Record'), 'Out-of-service record action remained after downgrade');
    }
    root.unmount();
  }
}
run().then(() => { document.body.dataset.result = 'pass'; }).catch(error => {
  document.body.dataset.result = 'fail';
  document.body.dataset.error = error.stack || String(error);
});
