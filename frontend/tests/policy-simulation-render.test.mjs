import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { h, render as mount } from 'preact';
import { act } from 'preact/test-utils';
import { render, visibleText } from './support/render.mjs';
import { initialScenario, scenarioRecord } from '../src/util/policy-simulation.ts';

const { PolicySimulation, ScenarioOutcome } = await import('../src/component/policy/PolicySimulation.tsx');

const { PolicySimulationPage } = await import('../src/component/policy/PolicySimulationPage.tsx');

const { CustomPolicyContext } = await import('../src/component/policy/CustomPolicyContext.tsx');
const { PolicyScenarioFields } = await import('../src/component/policy/PolicyScenarioFields.tsx');

test('repeated recipient fields render as groups with accessible removal labels', () => {
  const html = render(PolicyScenarioFields, {
    fields: {
      recipients: {
        kind: 'List', label: 'Recipients', itemLabel: 'recipient', minimum: '1',
        element: { kind: 'Record', fields: { address: { kind: 'Text' }, amount: { kind: 'Integer' } } }
      }
    },
    values: { recipients: [{ address: 'abc', amount: '1' }, { address: 'def', amount: '2' }] },
    onChange() {}
  });

  assert.doesNotMatch(visibleText(html), /Recipient \d/);
  assert.equal((html.match(/class="scenario-list-item"/g) ?? []).length, 2);
  assert.match(html, /aria-label="Remove recipient 2"/);
});

test('custom payment context flattens the Checkout wrapper and keeps the nested input shape', async () => {
  const dom = new JSDOM('<main></main>');
  const previous = { window: globalThis.window, document: globalThis.document };
  Object.assign(globalThis, { window: dom.window, document: dom.window.document });

  const root = document.querySelector('main');
  const schema = {
    intent: 'ap2.mandate',
    fields: {
      checkout: { kind: 'Record', fields: { content: { kind: 'Record', fields: { currency: { kind: 'Text' } } } } },
      payment: { kind: 'Record', fields: { amount: { kind: 'Integer' } } }
    }
  };
  const values = { checkout: { content: { currency: 'USD' } }, payment: { amount: '10' } };
  const changes = [];

  try {
    await act(() => mount(h(CustomPolicyContext, { schema, values, onChange: (next) => changes.push(next) }), root));

    const groups = [...root.querySelectorAll('details')];
    assert.deepEqual(groups.map((group) => group.querySelector('summary').textContent), ['Payment', 'Checkout']);
    assert.ok(groups.every((group) => !group.open));

    const checkout = groups[1];
    checkout.open = true;
    assert.equal(checkout.querySelector('legend'), null);
    assert.equal(checkout.querySelector('label').textContent, 'Currency');

    const input = checkout.querySelector('input');
    input.value = 'EUR';
    await act(() => input.dispatchEvent(new window.Event('input', { bubbles: true })));
    assert.deepEqual(changes, [{ checkout: { content: { currency: 'EUR' } } }]);
  } finally {
    await act(() => mount(null, root));
    Object.assign(globalThis, previous);
    dom.window.close();
  }
});

test('result renders its verdict once and describes mixed rule effects without repeating the verdict', () => {
  const approvals = [{ source: 'review-transfer', threshold: 2, total: 3 }];
  const matches = [{ policyId: 'transfer', source: 'review-transfer', effect: 'require' }];
  const input = { decision: 'REQUIRES_APPROVAL', approvals, matches };
  const text = visibleText(render(ScenarioOutcome, { result: input }));

  assert.equal(text.match(/Requires approval/g)?.length, 1);
  assert.match(text, /review-transfer 2 of 3 approvals required/);

  const mixed = visibleText(render(ScenarioOutcome, {
    result: { decision: 'DENY', approvals: [], matches: [...matches, { policyId: 'transfer', source: 'blocked-recipient', effect: 'deny' }] }
  }));
  assert.equal(mixed.match(/Blocked/g)?.length, 1);
  assert.match(mixed, /review-transfer Approval rule blocked-recipient Block rule/);
});

test('published simulation names its authority and version once', () => {
  const text = visibleText(render(PolicySimulationPage, {
    id: 'production-treasury',
    version: '7',
    source: 'published source',
    hub: { example: true },
    onBack() {}
  }));

  assert.equal(text.match(/production-treasury/g)?.length, 1);
  assert.equal(text.match(/Version 7/g)?.length, 1);
});

test('scenario values keep exact numbers, optional defaults and nested ABI fields', () => {
  const fields = {
    amounts: { kind: 'List', minimum: '2', maximum: '2', element: { kind: 'Integer', minimum: '0' } },
    signature: { kind: 'Bytes', minimum: '2', maximum: '2' },
    urgent: { kind: 'Boolean', defaultSource: 'false' },
    metadata: { kind: 'Map', element: { kind: 'Optional', element: { kind: 'Number' } } }
  };
  const values = {
    ...initialScenario(fields),
    amounts: ['1', '9007199254740993'],
    signature: '0xab00',
    metadata: [['optional', null], ['price', '0.12345678901234567890']]
  };
  const body = JSON.stringify(scenarioRecord(fields, values));

  assert.equal(body, '{"amounts":[1,9007199254740993],"signature":"qwA=","metadata":{"optional":null,"price":0.12345678901234567890}}');
  assert.throws(() => scenarioRecord(fields, { ...values, amounts: ['1'] }), /2 items/);
  assert.throws(() => scenarioRecord(fields, { ...values, amounts: ['1.1', '2'] }), /whole number/);
  assert.throws(() => scenarioRecord(fields, { ...values, signature: 'ab' }), /2 bytes/);
  assert.throws(() => scenarioRecord(fields, { ...values, metadata: [['key', '1'], ['key', '2']] }), /unique names/);
});

test('a contract scenario sends the draft and chosen arguments and shows Edict’s decision', async () => {
  const dom = new JSDOM('<main></main>', { pretendToBeVisual: true });
  const previous = { window: globalThis.window, document: globalThis.document };
  Object.assign(globalThis, { window: dom.window, document: dom.window.document });

  const root = document.querySelector('main');
  const requests = [];
  const schema = {
    intent: 'evm.transaction',
    methods: [{
      id: 0, name: 'transfer', namespace: 'token', signature: 'transfer(address,uint256)',
      address: '0x123', fields: { to: { kind: 'Text' }, amount: { kind: 'Integer', minimum: '0' } }
    }],
    fields: { transaction: { kind: 'Record', fields: { value: { kind: 'Integer' } } } },
    chainId: '1',
    externalPdp: true
  };
  const result = {
    decision: 'REQUIRES_APPROVAL',
    matches: [{ source: 'large-transfer', effect: 'require' }],
    approvals: [{ source: 'large-transfer', threshold: 1, total: 2 }]
  };
  const hub = {
    example: false,
    async request(path, options) {
      requests.push([path, options.body]);
      return { body: path.endsWith('/schema') ? schema : result };
    }
  };
  const component = (active, source = 'unsaved draft') =>
    h(PolicySimulation, { hub, source, active, unfinished: false, onSourceLine() {} });
  const settled = async (selector) => {
    for (let attempt = 0; attempt < 20 && !root.querySelector(selector); attempt++)
      await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    assert.ok(root.querySelector(selector), selector);
  };
  const edit = async (name, value) => {
    const label = [...root.querySelectorAll('label')].find((label) => label.textContent.trim() === name);
    const input = label.querySelector('input');
    input.value = value;
    await act(() => input.dispatchEvent(new window.Event('input', { bubbles: true })));
  };

  try {
    await act(() => mount(component(false), root));
    assert.deepEqual(requests, []);
    await act(() => mount(component(true), root));
    await settled('form');

    assert.equal(requests[0][0], '/v1/policies/simulate/schema');
    assert.match(root.textContent, /Transfer.*Chain ID 1.*0x123/s);
    assert.match(root.textContent, /External policy checks are treated as true/);
    assert.equal(root.querySelector('details').open, false);
    assert.equal(root.querySelector('details legend'), null, 'Transaction details must not repeat its heading');
    assert.equal(root.querySelector('select'), null);

    await edit('To', '0x456');
    await edit('Amount', '1.5');
    const amount = [...root.querySelectorAll('input')].find((input) => input.value === '1.5');

    await act(() => {
      amount.focus();
      amount.blur();
    });
    assert.equal(amount.getAttribute('aria-invalid'), 'true');
    assert.match(document.getElementById(amount.getAttribute('aria-describedby')).textContent, /whole number/);

    await edit('Amount', '9007199254740993');
    assert.equal(amount.hasAttribute('aria-invalid'), false);

    await act(() => mount(component(false), root));
    assert.ok(root.querySelector('[aria-label="Policy simulation"]').hidden);
    await act(() => mount(component(true), root));
    assert.equal(amount.value, '9007199254740993');
    assert.equal(requests.length, 1);
    await act(() => root.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })));

    await settled('[aria-label="Simulation result"]');
    assert.equal(requests[1][0], '/v1/policies/simulate');
    assert.equal(JSON.stringify(requests[1][1]), '{"source":"unsaved draft","inputs":{"transaction":{"value":0}},"calls":[{"method":0,"arguments":{"to":"0x456","amount":9007199254740993}}]}');
    assert.match(root.querySelector('[aria-label="Simulation result"]').textContent, /Requires approval.*large-transfer.*1 of 2/s);

    await edit('Amount', '123');
    assert.equal(root.querySelector('[aria-label="Simulation result"]'), null);

    await act(() => mount(component(true, 'revised draft'), root));
    await settled('section[aria-label="Policy simulation"] > div:not([hidden]) form');
    assert.equal(requests[2][1].source, 'revised draft');
    assert.equal([...root.querySelectorAll('input')].find((input) => input.value === '123').value, '123');
  } finally {
    await act(() => mount(null, root));
    Object.assign(globalThis, previous);
    dom.window.close();
  }
});
