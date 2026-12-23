import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../src/contexts/AuthContext';
import { ProtectedRoute } from '../src/components/ProtectedRoute';
import { RouteGuard } from '../src/components/RouteGuard';
import { SystemAdminRoute } from '../src/components/SystemAdminRoute';
import { useAccountRole } from '../src/hooks/useAccountRole';
import { mockAuth } from './auth-refresh-supabase-mock';

function Form({ id }) {
  const [value, setValue] = useState('');
  return React.createElement('input', { id, value, onChange: event => setValue(event.target.value) });
}

function RoleStatus() {
  const { role, error } = useAccountRole();
  return React.createElement('output', { id: 'role-status' }, error ? 'error' : role || 'loading');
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
  sessionStorage.setItem('pdf_unverified_document', 'data:application/pdf;base64,AA==');
  createRoot(document.getElementById('root')).render(
    React.createElement(AuthProvider, null,
      React.createElement(RoleStatus),
      React.createElement(ProtectedRoute, null, React.createElement(Form, { id: 'protected' })),
      React.createElement(MemoryRouter, { initialEntries: ['/home'] },
        React.createElement(RouteGuard, null, React.createElement(Form, { id: 'guarded' }))),
      React.createElement(SystemAdminRoute, null, React.createElement(Form, { id: 'admin' }))
    )
  );
  await until(() => document.getElementById('protected') && document.getElementById('guarded') && document.getElementById('admin'), 'Initial forms did not load');
  assert(sessionStorage.getItem('pdf_unverified_document') === null, 'Initial role verification retained an unowned cached PDF');
  const protectedInput = document.getElementById('protected');
  const guardedInput = document.getElementById('guarded');
  const adminInput = document.getElementById('admin');
  type(protectedInput, 'unfinished protected form');
  type(guardedInput, 'unfinished route-guard form');
  type(adminInput, 'unfinished administrator form');
  await wait(50);

  mockAuth.hold();
  mockAuth.emit('TOKEN_REFRESHED', 'first', 'token-2');
  await wait(400);
  assert(document.getElementById('protected') === protectedInput, 'Background profile refresh unmounted the protected form');
  assert(protectedInput.value === 'unfinished protected form', 'Protected form data was lost');
  assert(document.getElementById('guarded') === guardedInput, 'Token refresh unmounted the RouteGuard form');
  assert(guardedInput.value === 'unfinished route-guard form', 'RouteGuard form data was lost during token refresh');
  assert(guardedInput.closest('[hidden]'), 'RouteGuard children are accessible while token role verification is pending');
  assert(document.getElementById('admin') === adminInput, 'Token refresh unmounted the administrator form');
  assert(adminInput.closest('[hidden]'), 'Administrator form is accessible while permissions are pending');
  mockAuth.releaseProfiles();
  mockAuth.releaseRoles(true);
  await until(() => !adminInput.closest('[hidden]'), 'Administrator access was not restored');
  assert(adminInput.value === 'unfinished administrator form', 'Administrator form data was lost');

  mockAuth.hold();
  window.dispatchEvent(new Event('focus'));
  await until(() => mockAuth.pendingRoleCount() === 1, 'RouteGuard role recheck did not start');
  assert(document.getElementById('guarded') === guardedInput, 'Role recheck unmounted the RouteGuard form');
  assert(guardedInput.value === 'unfinished route-guard form', 'RouteGuard form state changed during role recheck');
  assert(guardedInput.closest('[hidden]'), 'RouteGuard children are accessible during role recheck');
  mockAuth.releaseRoles(true);
  await until(() => !guardedInput.closest('[hidden]'), 'RouteGuard did not restore content after role recheck');
  assert(document.getElementById('guarded') === guardedInput, 'Role recheck remounted the RouteGuard form');

  mockAuth.hold();
  mockAuth.emit('TOKEN_REFRESHED', 'first', 'token-3');
  await wait(50);
  mockAuth.releaseRoles(false);
  mockAuth.releaseProfiles();
  await until(() => !document.getElementById('admin'), 'Revoked permissions did not remove the form');
  assert(document.querySelector('[role="alert"]')?.textContent.includes('restricted'), 'Permission denial was not displayed');

  sessionStorage.setItem('pdf_system_admin_document', 'data:application/pdf;base64,AA==');
  mockAuth.setRole('pending');
  window.dispatchEvent(new Event('focus'));
  await until(() => document.getElementById('role-status').textContent === 'pending', 'Pending role was not refreshed during the session');
  assert(sessionStorage.getItem('pdf_system_admin_document') === null, 'Role demotion retained a privileged cached PDF');
  await until(() => !document.getElementById('admin'), 'System-admin access survived demotion to pending');
  mockAuth.setRole('user');
  window.dispatchEvent(new Event('focus'));
  await until(() => document.getElementById('role-status').textContent === 'user', 'Approval was not detected during the session');

  mockAuth.setRole('system_admin');
  window.dispatchEvent(new Event('focus'));
  await until(() => document.getElementById('admin'), 'System-admin access was not restored after role promotion');
  const refreshedAdminInput = document.getElementById('admin');
  type(refreshedAdminInput, 'form retained during role check');

  mockAuth.holdRoleRequests();
  mockAuth.setRole('pending');
  window.dispatchEvent(new Event('focus'));
  await until(() => mockAuth.pendingRoleCount() === 1, 'First overlapping role check did not start');
  mockAuth.setRole('system_admin');
  window.dispatchEvent(new Event('focus'));
  await until(() => mockAuth.pendingRoleCount() === 2, 'Second overlapping role check did not start');
  mockAuth.resolveRoleRequest(1, 'system_admin');
  await until(() => !refreshedAdminInput.closest('[hidden]'), 'Latest role verification did not restore administrator access');
  mockAuth.resolveRoleRequest(0, 'pending');
  await wait(100);
  assert(document.getElementById('role-status').textContent === 'system_admin', 'Stale role response overwrote the latest verification');

  mockAuth.hold();
  window.dispatchEvent(new Event('focus'));
  await wait(100);
  assert(document.getElementById('admin') === refreshedAdminInput, 'Role revalidation unmounted the administrator form');
  assert(refreshedAdminInput.closest('[hidden]'), 'Administrator form remained accessible during revalidation');
  mockAuth.failRoles();
  await until(() => !document.getElementById('admin'), 'Failed role verification did not fail closed');
  assert(document.getElementById('role-status').textContent === 'error', 'Role verification error was not exposed');

  mockAuth.setRole('system_admin');
  window.dispatchEvent(new Event('focus'));
  await until(() => document.getElementById('admin'), 'Administrator access was not restored after verification failure');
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
