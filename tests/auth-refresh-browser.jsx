import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from '../src/contexts/AuthContext';
import { ProtectedRoute } from '../src/components/ProtectedRoute';
import { SystemAdminRoute } from '../src/components/SystemAdminRoute';
import { mockAuth } from './auth-refresh-supabase-mock';

function Form({ id }) {
  const [value, setValue] = useState('');
  return React.createElement('input', { id, value, onChange: event => setValue(event.target.value) });
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(predicate, message) {
  for (let count = 0; count < 150; count++) {
    if (predicate()) return;
    await wait(20);
  }
  throw new Error(message);
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function type(input, value) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

async function run() {
  createRoot(document.getElementById('root')).render(
    React.createElement(AuthProvider, null,
      React.createElement(ProtectedRoute, null, React.createElement(Form, { id: 'protected' })),
      React.createElement(SystemAdminRoute, null, React.createElement(Form, { id: 'admin' }))
    )
  );
  await until(() => document.getElementById('protected') && document.getElementById('admin'), 'Initial forms did not load');
  const protectedInput = document.getElementById('protected');
  const adminInput = document.getElementById('admin');
  type(protectedInput, 'unfinished protected form');
  type(adminInput, 'unfinished administrator form');
  await wait(50);

  mockAuth.hold();
  mockAuth.emit('TOKEN_REFRESHED', 'first', 'token-2');
  await wait(400);
  assert(document.getElementById('protected') === protectedInput, 'Background profile refresh unmounted the protected form');
  assert(protectedInput.value === 'unfinished protected form', 'Protected form data was lost');
  assert(document.getElementById('admin') === adminInput, 'Token refresh unmounted the administrator form');
  assert(adminInput.closest('[hidden]'), 'Administrator form is accessible while permissions are pending');
  mockAuth.releaseProfiles();
  mockAuth.releaseRoles(true);
  await until(() => !adminInput.closest('[hidden]'), 'Administrator access was not restored');
  assert(adminInput.value === 'unfinished administrator form', 'Administrator form data was lost');

  mockAuth.hold();
  mockAuth.emit('TOKEN_REFRESHED', 'first', 'token-3');
  await wait(50);
  mockAuth.releaseRoles(false);
  mockAuth.releaseProfiles();
  await until(() => !document.getElementById('admin'), 'Revoked permissions did not remove the form');
  assert(document.querySelector('[role="alert"]')?.textContent.includes('restricted'), 'Permission denial was not displayed');

  mockAuth.hold();
  mockAuth.emit('TOKEN_REFRESHED', 'first', 'token-4');
  mockAuth.releaseRoles(true);
  mockAuth.releaseProfiles();
  await until(() => document.getElementById('admin'), 'Administrator access was not restored for account-switch test');
  mockAuth.hold();
  mockAuth.emit('SIGNED_IN', 'second', 'token-5');
  await until(() => !document.getElementById('admin'), 'Previous account form survived an account switch');
  mockAuth.emit('SIGNED_OUT', null, null);
  await until(() => !document.getElementById('protected'), 'Protected form survived sign-out');
  mockAuth.releaseProfiles();
  mockAuth.releaseRoles(false);
}

run().then(() => { document.body.dataset.result = 'pass'; }).catch(error => {
  document.body.dataset.result = 'fail';
  document.body.dataset.error = error.stack || String(error);
});
