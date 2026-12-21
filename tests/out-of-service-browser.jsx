import React from 'react';
import { createRoot } from 'react-dom/client';
import VehiclesOutOfService from '../src/pages/Control/VehiclesOutOfService';
import { mock } from './out-of-service-mock';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(predicate, message) {
  for (let count = 0; count < 150; count++) {
    if (predicate()) return;
    await wait(20);
  }
  throw new Error(message);
}
function assert(condition, message) { if (!condition) throw new Error(message); }

async function run() {
  const root = createRoot(document.getElementById('root'));
  root.render(React.createElement(VehiclesOutOfService));
  await until(() => document.body.textContent.includes('Newly unavailable'), 'Initial roster data did not appear');
  assert(document.body.textContent.includes('F1'), 'Out-of-service vehicle is missing');
  assert(!document.body.textContent.includes('No vehicles currently marked'), 'The initial page shows the empty state');
  assert(mock.assignmentQueries === 1, 'Initial roster loaded more than once');
  assert(mock.writes === 0, 'Initial load unexpectedly wrote to the database');

  root.unmount();
  mock.withSavedRecord();
  const secondRoot = createRoot(document.getElementById('root'));
  secondRoot.render(React.createElement(VehiclesOutOfService));
  await until(() => document.body.textContent.includes('Saved maintenance reason'), 'Saved maintenance details were not restored');
  assert(document.body.textContent.includes('F1'), 'Saved vehicle missing from live roster');
  assert(mock.writes === 0, 'Saved-record load unexpectedly wrote to the database');
  secondRoot.unmount();
}

run().then(() => { document.body.dataset.result = 'pass'; }).catch(error => {
  document.body.dataset.result = 'fail';
  document.body.dataset.error = error.stack || String(error);
});
