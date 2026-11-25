import assert from 'node:assert/strict';
import test from 'node:test';
import { policySectionControls } from '../src/util/policy-navigation.ts';

test('only unfinished local edits lock sibling forms, leaving broken references repairable', () => {
  const pending = { parameters: false, schema: false, rules: false, config: false, effects: false };

  assert.ok(Object.values(policySectionControls(pending)).every((disabled) => !disabled));

  const editingInputs = policySectionControls({ ...pending, schema: true });

  assert.equal(editingInputs.schemaDisabled, false);
  assert.equal(editingInputs.effectsDisabled, true);

  const editingAction = policySectionControls({ ...pending, effects: true });

  assert.equal(editingAction.effectsDisabled, false);
  assert.equal(editingAction.schemaDisabled, true);

  const editingContract = policySectionControls({ ...pending, config: true });

  assert.equal(editingContract.configDisabled, false);
  assert.equal(editingContract.parametersDisabled, true);
  assert.ok(Object.values(policySectionControls(pending, true)).every(Boolean));
});
