import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { isIncidentWorkflowReadOnly } from '../src/lib/accountAccess.ts';

test('incident workflow writes are blocked for guests and unresolved roles', () => {
  assert.equal(isIncidentWorkflowReadOnly('guest'), true);
  assert.equal(isIncidentWorkflowReadOnly('pending'), true);
  assert.equal(isIncidentWorkflowReadOnly(null), true);
  assert.equal(isIncidentWorkflowReadOnly('guest', true), true);
  assert.equal(isIncidentWorkflowReadOnly('user', false, 'role lookup failed'), true);
});

test('normal incident workflow roles retain editing access', () => {
  assert.equal(isIncidentWorkflowReadOnly('user'), false);
  assert.equal(isIncidentWorkflowReadOnly('administrator'), false);
  assert.equal(isIncidentWorkflowReadOnly('system_admin'), false);
});
