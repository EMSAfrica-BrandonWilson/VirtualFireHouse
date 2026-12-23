import React from 'react';
import { createRoot } from 'react-dom/client';
import { EquipmentRegistered } from '../src/pages/Admin/Register/EquipmentRegistered';
import StationRoomEquipment from '../src/pages/Admin/Register/StationRoomEquipment';
import { VehicleDropdownManagement } from '../src/pages/Admin/Register/VehicleDropdownManagement';
import { EquipmentDropdownManagement } from '../src/pages/Admin/Register/EquipmentDropdownManagement';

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
  { component: EquipmentRegistered, text: 'Test Ladder', list: true },
  { component: StationRoomEquipment, text: 'Hose', room: true },
  { component: VehicleDropdownManagement, text: 'F1', dropdown: true, bulk: true },
  { component: EquipmentDropdownManagement, text: 'Ladder', dropdown: true }
];
async function selectRoom() {
  await until(() => [...document.querySelectorAll('select option')].some(option => option.value === '1'), 'Station not loaded');
  const station = [...document.querySelectorAll('select')].find(select => [...select.options].some(option => option.value === '1'));
  station.value = '1'; station.dispatchEvent(new Event('change', { bubbles: true }));
  await until(() => [...document.querySelectorAll('select option')].some(option => option.value === 'room-1'), 'Room not loaded');
  const room = [...document.querySelectorAll('select')].find(select => [...select.options].some(option => option.value === 'room-1'));
  room.value = 'room-1'; room.dispatchEvent(new Event('change', { bubbles: true }));
}
async function run() {
  for (const page of pages) {
    for (const state of [
      { role: 'guest' }, { role: 'pending' }, { role: null, loading: true },
      { role: 'user', error: 'verification failed' }, { role: 'user', refreshing: true }, { role: 'user' }
    ]) {
      const writable = state.role === 'user' && !state.error && !state.refreshing;
      window.roleState = { loading: false, refreshing: false, error: null, ...state };
      window.admin = false;
      window.writes = 0;
      const root = createRoot(document.getElementById('root'));
      root.render(React.createElement(page.component));
      if (page.room) await selectRoom();
      await until(() => document.body.textContent.includes(page.text), `Missing data: ${page.text}`);
      assert(Boolean(button('Edit')) === writable, `${page.text} edit visibility incorrect for ${JSON.stringify(state)}`);
      if (!page.bulk) assert(Boolean(button('Delete')) === writable, `${page.text} delete visibility incorrect`);
      if (page.room) assert(Boolean(button('Add Equipment')) === writable, 'Room add visibility incorrect');
      if (page.dropdown) {
        assert(Boolean(button('Add')) === writable, 'Dropdown add visibility incorrect');
        assert(Boolean(button('Active')) === writable, 'Status toggle visibility incorrect');
      }
      if (page.bulk) assert(Boolean(button('Delete Selected')) === writable, 'Bulk delete visibility incorrect');
      assert(window.writes === 0, 'Initial page load wrote data');
      if (writable) {
        button(page.list ? 'Delete' : 'Edit').click();
        await until(() => Boolean(button('Cancel')), 'Mutation UI did not open');
        window.roleState = { role: 'guest', loading: false, refreshing: false, error: null };
        root.render(React.createElement(page.component));
        await until(() => !button('Delete') && !button('Save') && !button('Edit'), 'Role downgrade did not close mutation UI');
        assert(window.writes === 0, 'Downgrade caused a write');
      }
      root.unmount();
    }
  }
  window.roleState = { role: 'user', loading: false, refreshing: false, error: null };
  window.admin = true;
  const adminRoot = createRoot(document.getElementById('root'));
  adminRoot.render(React.createElement(EquipmentRegistered));
  await until(() => button('Apply'), 'Administrator backfill control missing');
  window.roleState = { role: 'pending', loading: false, refreshing: false, error: null };
  adminRoot.render(React.createElement(EquipmentRegistered));
  await until(() => !button('Apply'), 'Administrator panel remained for pending role');
  adminRoot.unmount();

  window.roleState = { role: 'user', loading: false, refreshing: false, error: null };
  window.admin = false;
  window.writes = 0;
  const userRoot = createRoot(document.getElementById('root'));
  userRoot.render(React.createElement(EquipmentRegistered));
  await until(() => button('Delete'), 'User equipment delete missing');
  assert(!button('Apply'), 'Non-admin user has backfill access');
  button('Delete').click();
  await until(() => [...document.querySelectorAll('button')].filter(item => item.textContent.trim() === 'Delete').length === 2, 'Equipment confirmation missing');
  [...document.querySelectorAll('button')].filter(item => item.textContent.trim() === 'Delete')[1].click();
  await until(() => window.writes === 1, 'User equipment delete did not write');
  userRoot.unmount();

  window.roleState = { role: 'user', loading: false, refreshing: false, error: null };
  window.writes = 0;
  let release;
  window.holdWrite = new Promise(resolve => { release = resolve; });
  window.confirm = () => true;
  const bulkRoot = createRoot(document.getElementById('root'));
  bulkRoot.render(React.createElement(VehicleDropdownManagement));
  await until(() => document.querySelector('[aria-label="Select all call signs"]'), 'Call signs missing');
  document.querySelector('[aria-label="Select all call signs"]').click();
  await until(() => button('Delete Selected') && !button('Delete Selected').disabled, 'Selection unavailable');
  button('Delete Selected').click();
  await until(() => window.writeStarted, 'Bulk deletion did not start');
  window.roleState = { role: 'guest', loading: false, refreshing: false, error: null };
  bulkRoot.render(React.createElement(VehicleDropdownManagement));
  await until(() => !button('Delete Selected'), 'Bulk controls remained after downgrade');
  release();
  await wait(100);
  assert(window.writes === 1, 'Bulk deletion continued after downgrade');
  bulkRoot.unmount();
}
run().then(() => { document.body.dataset.result = 'pass'; }).catch(error => {
  document.body.dataset.result = 'fail';
  document.body.dataset.error = error.stack || String(error);
});
