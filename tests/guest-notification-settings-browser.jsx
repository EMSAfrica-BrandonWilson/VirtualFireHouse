import React from 'react';
import { createRoot } from 'react-dom/client';
import { GuestNotificationSettings } from '../src/components/Admin/GuestNotificationSettings';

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

async function run() {
  window.statusError = { message: 'Status permission denied' };
  const root = createRoot(document.getElementById('root'));
  root.render(React.createElement(GuestNotificationSettings));
  await until(() => document.body.textContent.includes('Status permission denied'), 'Plain-object load error was hidden');
  window.statusError = null;
  button('Refresh status').click();
  await until(() => document.body.textContent.includes('Pending email deliveries: 0.'), 'Settings did not load');
  assert(document.body.textContent.includes('WhatsApp notifications are paused.'), 'Paused WhatsApp status is missing');
  assert(!document.querySelector('#guest-notification-phone'), 'WhatsApp number editor is still displayed');
  assert(!button('Save WhatsApp number'), 'WhatsApp save action is still displayed');

  window.statusError = { message: 'Status refresh failed' };
  button('Refresh status').click();
  await until(() => document.body.textContent.includes('Status refresh failed'), 'Refresh error was hidden');
  root.unmount();
}

run().then(() => { document.body.dataset.result = 'pass'; }).catch(error => {
  document.body.dataset.result = 'fail';
  document.body.dataset.error = error.stack || String(error);
});
