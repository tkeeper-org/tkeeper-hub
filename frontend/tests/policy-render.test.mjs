import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { h, render as mount } from 'preact';
import { act } from 'preact/test-utils';
import { FULL_ACCESS, render, visibleText } from './support/render.mjs';
import { NEW_POLICY_SOURCE } from '../src/constant/policy.ts';
import { createEdict } from '../src/util/edict-document.ts';
import { EDICT_INTENTS } from '../src/constant/edict.ts';
import { EDICT_TEMPLATES } from '../src/constant/edict-templates.ts';
import { POLICY_TEMPLATE_LABELS } from '../src/constant/policy.ts';
import { ExampleHub } from './support/example/service/ExampleHub.ts';

const { PolicyEditor, PolicyDraftSummary } = await import('../src/component/policy/PolicyEditor.tsx');
const { PoliciesPage } = await import('../src/component/policy/PoliciesPage.tsx');
const { RuntimeAccessContext } = await import('../src/util/useAccess.ts');
const { PolicyConditionComposer } = await import('../src/component/policy/PolicyConditionComposer.tsx');
const { NativePolicyBuilder } = await import('../src/component/policy/NativePolicyBuilder.tsx');
const { parsePolicyDocument } = await import('../src/util/policy-document.ts');

const capabilities = {
  read: true,
  write: true,
  publish: true,
  registryConfigured: true,
  maxSourceBytes: 1024 * 1024,
  authorityTypes: EDICT_INTENTS.map((type) => type.id)
};
const hub = {
  example: true,
  request() {
    throw new Error('Rendering must not send a request.');
  }
};

const noop = () => {};

const document = parsePolicyDocument(NEW_POLICY_SOURCE, 'YAML').document;

test('authority filters and template cards follow the cluster types while the library keeps historical rows', async () => {
  const example = new ExampleHub();
  const published = (await example.request('/v1/policies/draft?id=typed-purchase')).body;
  await example.request('/v1/policies/draft?id=weekly-draft', {
    method: 'PUT',
    body: { source: published.source.replace('typed-purchase', 'weekly-draft'), format: 'EDICT', revision: 0 }
  });

  const dom = new JSDOM('<main></main>', { pretendToBeVisual: true });
  const previous = { window: globalThis.window, document: globalThis.document };
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  const root = dom.window.document.querySelector('main');
  const rows = () => [...root.querySelectorAll('tbody tr')];
  const authorityType = () => root.querySelector('select[aria-label="Authority type"]');
  const changeTypes = (authorityTypes) => act(() => mount(h(RuntimeAccessContext.Provider, {
    value: { ...FULL_ACCESS, authorityTypes }
  }, h(PoliciesPage, { hub: example, onConnect: noop })), root));

  async function waitForItems(read, count) {
    for (let attempt = 0; attempt < 30 && read().length < count; attempt++) {
      await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
    }

    assert.ok(read().length >= count, root.textContent);
  }

  try {
    await changeTypes(['custom', 'bitcoin.transaction']);
    await waitForItems(rows, 2);

    const sections = root.querySelectorAll('[aria-label="Authority sections"] button');
    assert.deepEqual([...sections].map((button) => button.textContent), ['Library', 'Registry', 'Templates']);
    assert.doesNotMatch(root.querySelector('thead').textContent, /Revision/);
    assert.ok(rows().some((row) => row.querySelector('.cell-title')?.textContent === 'typed-purchase'));
    assert.deepEqual([...authorityType().options].map((option) => option.value).sort(), ['', 'bitcoin.transaction', 'custom']);

    authorityType().value = 'bitcoin.transaction';
    await act(() => authorityType().dispatchEvent(new dom.window.Event('change', { bubbles: true })));
    assert.deepEqual(rows().map((row) => row.querySelector('.cell-title').textContent), ['bitcoin-transfer']);

    await changeTypes(['custom']);

    assert.deepEqual([...authorityType().options].map((option) => option.value), ['', 'custom']);
    assert.equal(authorityType().value, '');
    assert.ok(rows().some((row) => row.querySelector('.cell-title')?.textContent === 'bitcoin-transfer'));

    const status = root.querySelector('select[aria-label="Authority status"]');
    status.value = 'DRAFT';
    await act(() => status.dispatchEvent(new dom.window.Event('change', { bubbles: true })));
    await waitForItems(rows, 1);

    assert.deepEqual(rows().map((row) => row.querySelector('.cell-title').textContent), ['weekly-draft']);
    assert.ok([...rows()[0].querySelectorAll('.cell-subtitle')].some((label) => label.textContent === 'Draft'));

    await act(async () => sections[2].click());
    await waitForItems(() => root.querySelectorAll('.policy-template-card h2'), 1);

    const templateTitles = [...root.querySelectorAll('h2')];
    const expectedTemplates = EDICT_TEMPLATES.filter((item) => item.type === 'custom')
      .map((item) => POLICY_TEMPLATE_LABELS[item.id]?.title ?? item.id);

    assert.ok(templateTitles.every((title) => title.closest('.policy-template-card')));
    assert.deepEqual(templateTitles.map((title) => title.textContent), expectedTemplates);
    assert.doesNotMatch(root.textContent, /Choose an example and adjust its rules/);

    await changeTypes([]);

    assert.equal(root.querySelector('.policy-template-card'), null);
    assert.match(root.textContent, /No templates available for this cluster/);
  } finally {
    await act(() => mount(null, root));
    dom.window.close();
    globalThis.window = previous.window;
    globalThis.document = previous.document;
  }
});

function editor(source = createEdict(), initialView = 'source') {
  return render(PolicyEditor, {
    hub,
    initialView,
    initial: { source, format: 'EDICT' },
    capabilities,
    help: null,
    onBack: noop,
    onSaved: noop,
    onHistory: noop,
    onConnect: noop
  });
}

test('a saved authority keeps the supplied version label and omits the edit counter', () => {
  const source = JSON.stringify({
    ...document,
    id: 'office-purchases',
    version: 'autumn-release',
    policy: { ...document.policy, id: 'purchase-rules' }
  });
  const html = render(PolicyEditor, {
    hub,
    initial: {
      id: 'office-purchases',
      type: 'custom',
      version: 'autumn-release',
      revision: 47,
      source,
      format: 'JSON'
    },
    capabilities,
    help: null,
    onBack: noop,
    onSaved: noop,
    onHistory: noop,
    onConnect: noop
  });
  const text = visibleText(html);

  assert.match(text, /Version label autumn-release/);
  assert.doesNotMatch(text, /Revision 47|Saved draft/);
  assert.ok(text.indexOf('Version label') < text.indexOf('Allowed requests'));
  assert.doesNotMatch(text, /Draft version|Matches the published version|Keys keep their assigned versions/);
});

test('an Edict authority leads with its title, keeps the authority ID and groups the rules by outcome', () => {
  const source = `language "edict-v1"
authority "office-purchases" {
  intent = "custom"
  version = "autumn-release"
  title = "Office purchases"
  policy "requests" {
    default deny
    allow "Stationery" when { true }
    allow "Software" when { true }
  }
}`;
  const html = render(PolicyEditor, {
    hub,
    initial: { id: 'office-purchases', type: 'custom', version: 'autumn-release', revision: 4, source, format: 'EDICT' },
    capabilities,
    help: null,
    onBack: noop,
    onSaved: noop,
    onHistory: noop,
    onConnect: noop
  });
  const text = visibleText(html);

  assert.match(html, /<h1><bdi>Office purchases<\/bdi><\/h1>/);
  assert.doesNotMatch(html, /<h2>Office purchases<\/h2>/);
  assert.match(text, /office-purchases View source Publication history Edit Version label/);
  assert.match(html, /class="policy-reader-rule-group"><article[\s\S]*Stationery[\s\S]*<article[\s\S]*Software/);
  assert.match(text, /When no rule matches Deny the request\. View source Allowed requests/);
});

test('a published authority shows its label once without a duplicate latest-publication block', () => {
  const html = render(PolicyDraftSummary, {
    saved: true,
    versionLabel: '1.0.0',
    dirty: false,
    matchesPublished: true,
    latestPublishedLabel: '1.0.0'
  });
  const text = visibleText(html);

  assert.match(text, /Published Version label 1.0.0/);
  assert.equal((text.match(/1\.0\.0/g) ?? []).length, 1);
  assert.doesNotMatch(text, /Latest published/);
});

test('unpublished edits distinguish their label from the latest publication', () => {
  const html = render(PolicyDraftSummary, {
    saved: true,
    versionLabel: 'next-release',
    dirty: true,
    matchesPublished: true,
    latestPublishedLabel: 'stable'
  });
  const text = visibleText(html);

  assert.match(text, /Unsaved changes Version label next-release Latest published label stable/);
  assert.doesNotMatch(text, /Revision|Published Version label/);

  const saved = visibleText(
    render(PolicyDraftSummary, {
      saved: true,
      versionLabel: 'next-release',
      dirty: false,
      matchesPublished: false,
      latestPublishedLabel: 'stable'
    })
  );

  assert.match(saved, /Saved draft Version label next-release Latest published label stable/);
});

test('an unsaved authority renders user labels as text', () => {
  const html = render(PolicyDraftSummary, {
    saved: false,
    versionLabel: '<img src=x onerror=alert(1)>',
    dirty: true,
    matchesPublished: false,
    latestPublishedLabel: null
  });

  assert.match(visibleText(html), /Unsaved draft Version label/);
  assert.doesNotMatch(html, /<img|Revision (?:0|1)|Latest published/);
});

test('new authority opens Write with three modes and no builder or wizard', () => {
  const html = editor(),
    text = visibleText(html);

  assert.doesNotMatch(html, /Authority steps|edict-builder|policy-wizard/);

  for (const label of ['Write', 'Understand', 'Simulate', 'Ask AI', 'Save draft', 'Insert']) assert.ok(text.includes(label), label);

  assert.match(html, /<option value="approver">Approver<\/option>/);
  assert.doesNotMatch(text, /Build|Continue to|Apply to keys|Choose keys|Run simulation/i);
  assert.equal((html.match(/aria-label="Policy editing mode"/g) ?? []).length, 1);
  assert.match(html, /aria-pressed="true"[^>]*>[\s\S]*?Write/);
  assert.match(text, /new-authority/);
  assert.match(text, /Authorities/);
  assert.deepEqual(document.config.fields, {});
});

test('Write exposes exactly one enabled Ask AI button for every authority intent', () => {
  for (const { id } of EDICT_INTENTS) {
    const dom = new JSDOM(editor(createEdict(id)));

    try {
      const buttons = [...dom.window.document.querySelectorAll('button')]
        .filter((button) => button.textContent.trim() === 'Ask AI');

      assert.equal(buttons.length, 1, id);
      assert.equal(buttons[0].disabled, false, id);
    } finally {
      dom.window.close();
    }
  }
});

test('saved draft details offer Simulate only to authority managers', () => {
  const initial = {
    id: 'new-authority',
    type: 'custom',
    version: '1',
    revision: 1,
    source: createEdict(),
    format: 'EDICT'
  };
  const page = (write) => visibleText(render(PolicyEditor, {
    hub: { ...hub, example: false },
    initial,
    capabilities: { ...capabilities, write, publish: write },
    help: null,
    onBack: noop,
    onSaved: noop,
    onHistory: noop,
    onConnect: noop
  }));

  assert.match(page(true), /Publication history Simulate draft Edit/);
  assert.doesNotMatch(page(false), /Simulate/);
});

test('Simulate keeps the current draft in view without showing publication actions', () => {
  const html = editor(createEdict(), 'simulate');

  assert.match(visibleText(html), /Write Understand Simulate/);
  assert.doesNotMatch(visibleText(html), /Save draft|Publish|Ask AI/);
  assert.match(html, /aria-pressed="true"[^>]*>Simulate/);
});

test('the condition editor uses the shared selector and lets users return to the rule', () => {
  const custom = { ...document, config: { fields: { amount: { type: 'decimal' } } } };
  const condition = render(PolicyConditionComposer, {
    document: custom,
    initial: 'decimal.lte(amount, "100.00")',
    onSave: noop,
    onCancel: noop
  });

  for (const label of ['Back to rule', 'Comparison', 'Cancel'])
    assert.ok(visibleText(condition).includes(label), label);

  assert.match(condition, /class="smart-select-trigger/);
});

test('condition is added directly with live meaning and required fields disable incomplete submission', () => {
  const custom = { ...document, config: { fields: { amount: { type: 'decimal' } } } };
  const html = render(PolicyConditionComposer, { document: custom, onSave: noop, onCancel: noop });

  assert.match(html, /disabled[^>]*>Add condition/);
  assert.doesNotMatch(visibleText(html), /Review this condition|Finish incomplete fields|Allow request 1/);

  const complete = render(PolicyConditionComposer, {
    document: custom,
    initial: 'decimal.lte(amount, "100.00")',
    onSave: noop,
    onCancel: noop
  });

  assert.match(complete, /class="policy-condition-live-meaning"/);
  assert.match(visibleText(complete), /Amount is at most 100.00/);
});

test('inputs start without example fields and expose optional action mappings through forms', () => {
  const html = render(NativePolicyBuilder, {
    source: NEW_POLICY_SOURCE,
    format: 'YAML',
    hub,
    activeStep: 'inputs',
    hideNavigation: true,
    onChange: noop,
    onRead: noop,
    onSource: noop,
    existing: false
  });
  const text = visibleText(html);

  assert.match(text, /Add input/);
  assert.match(text, /Actions described by this request/);
  assert.match(text, /Add action/);
  assert.doesNotMatch(text, /purpose|action.execute/);
  assert.doesNotMatch(html, /<textarea/);
});

const { FunctionArguments } = await import('../src/component/policy/PolicyValueInput.tsx');
const { ValueInput } = await import('../src/component/policy/PolicyValueInput.tsx');
const { RegistryTag } = await import('../src/component/policy/PolicyRegistry.tsx');
const { VERDICT_FUNCTIONS } = await import('../src/constant/verdict-catalog.ts');
const { POLICY_DELEGATION_CONSTRAINTS } = await import('../src/constant/policy-function-form.ts');
const { POLICY_FUNCTION_CONTRACTS } = await import('../src/constant/policy-function-contract.ts');
const { getVerdictCatalog } = await import('../src/util/verdict-catalog.ts');
const { policyBuilderFields } = await import('../src/util/policy-rule-builder.ts');
const { policyFunctionDefault, policyFunctionForm } = await import('../src/util/policy-function-form.ts');

const rich = {
  ...document,
  config: {
    fields: {
      recipient: { type: 'string' },
      amount: { type: 'decimal' },
      count: { type: 'int' },
      exactCount: { type: 'bigint' },
      approved: { type: 'bool' },
      createdAt: { type: 'time' },
      encoded: { type: 'bytes' },
      names: { type: 'list', items: { type: 'string' } },
      items: {
        type: 'list',
        items: { type: 'object', fields: { amount: { type: 'decimal' }, sku: { type: 'string' } } }
      },
      group: { type: 'object', fields: { name: { type: 'string' } } }
    },
    effects: [{ type: 'office.purchase', fields: { amount: '$exactCount', to: '$recipient' } }]
  }
};
const payment = {
  ...document,
  type: 'ap2.mandate',
  config: { merchants: { office: { id: 'office-shop' } }, methods: { card: { id: 'company-card' } } }
};
const evm = {
  ...document,
  type: 'evm.transaction',
  config: { chainId: 1, contracts: [{ standard: 'erc20', address: '0x1111111111111111111111111111111111111111' }] }
};

function functionRender(id, selectedDocument, value) {
  const fn = VERDICT_FUNCTIONS.find((item) => item.id === id);

  assert.ok(fn, id);

  const current = selectedDocument ?? (fn.authorityTypes ? payment : fn.name.startsWith('effect.') ? evm : rich);
  const catalog = getVerdictCatalog(current.type, current.config),
    fields = policyBuilderFields(current, catalog.fields);

  return render(FunctionArguments, {
    document: current,
    value: value ?? policyFunctionDefault(fn, current, fields),
    fields,
    functions: catalog.functions,
    onChange: noop,
    depth: 0
  });
}

function labelControl(html, label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  return html.match(new RegExp(`<label[^>]*>${escaped}(?: value)?[\\s\\S]*?<\\/label>`))?.[0] ?? '';
}

test('every registered signature renders its reviewed controls and unknown signatures cannot inherit a generic form', () => {
  assert.ok(VERDICT_FUNCTIONS.length > 0);
  assert.deepEqual(Object.keys(POLICY_FUNCTION_CONTRACTS).sort(), VERDICT_FUNCTIONS.map((fn) => fn.id).sort());

  for (const fn of VERDICT_FUNCTIONS) {
    const form = policyFunctionForm(fn),
      html = functionRender(fn.id),
      text = visibleText(html);

    assert.ok(html.includes(`policy-function-${form.family}`), fn.id);
    assert.ok(text.includes(fn.description), fn.id);

    for (const [index, argument] of form.arguments.entries()) {
      if ((form.family === 'effects' && index === 0) || ['predicate', 'effect-field'].includes(argument.widget))
        continue;

      assert.ok(text.includes(argument.label), `${fn.id}: missing rendered ${argument.label}`);
    }
  }

  const original = VERDICT_FUNCTIONS[0];

  assert.throws(() => policyFunctionForm({ ...original, id: 'new.unreviewed' }), /reviewed form contract/);
  assert.throws(() => policyFunctionForm({ ...original, returns: 'string' }), /reviewed form contract/);
});

test('payment functions render their own identity, amount, currency and future-constraint controls', () => {
  const amount = functionRender('payment.amountAtMost');

  assert.ok(labelControl(amount, 'Maximum amount').includes('<input'));
  assert.ok(labelControl(amount, 'Currency').includes('role="combobox"'));
  assert.doesNotMatch(amount, /<textarea|Property name|Kind of value/);

  const identity = functionRender('payment.payeeIs');

  assert.ok(labelControl(identity, 'Merchant').includes('role="combobox"'));
  assert.doesNotMatch(identity, /<textarea|Property name|Configure/);

  const constraints = functionRender('delegation.hasOnlyConstraints');

  assert.equal((constraints.match(/type="checkbox"/g) ?? []).length, 11);

  for (const choice of POLICY_DELEGATION_CONSTRAINTS)
    assert.ok(visibleText(constraints).includes(choice.label), choice.value);

  assert.doesNotMatch(constraints, /Maximum amount|<textarea/);
});

test('effect checks render configured action types and typed criteria rather than free-form objects', () => {
  const html = functionRender('effect.all');

  assert.ok(labelControl(html, 'Effect').includes('role="combobox"'));
  assert.match(html, /<legend>Matching properties<\/legend>/);
  assert.ok((html.match(/type="checkbox"/g) ?? []).length > 0);
  assert.doesNotMatch(html, /Property name|<textarea|Configure matching/);
  assert.doesNotMatch(visibleText(html), /Effects to check/);

  const amountWithoutInteger = functionRender('effect.amount', {
    ...rich,
    config: {
      fields: { amount: { type: 'decimal' } },
      effects: [{ type: 'custom.decimal', fields: { amount: '$amount' } }]
    }
  });

  assert.doesNotMatch(amountWithoutInteger, /<option value="custom.decimal"/);
});

test('dates render date pickers, and type checks offer only equality comparisons', () => {
  const fn = VERDICT_FUNCTIONS.find((fn) => fn.id === 'time.before');
  const fields = [],
    functions = getVerdictCatalog('custom', { fields: {} }).functions;
  const html = render(FunctionArguments, {
    document,
    value: policyFunctionDefault(fn, document, fields),
    fields,
    functions,
    depth: 0,
    onChange: noop
  });

  assert.equal((html.match(/type="datetime-local"/g) ?? []).length, 2);

  const typeCheck = render(PolicyConditionComposer, {
    document: rich,
    initial: 'type(recipient) == string',
    onSave: noop,
    onCancel: noop
  });
  const comparison = labelControl(typeCheck, 'Comparison');

  assert.ok(comparison);
  assert.equal((comparison.match(/<option/g) ?? []).length, 2);
  assert.doesNotMatch(comparison, /greater|less|at most|at least/);
});

test('expanded calculations keep the argument type and list-item restrictions', () => {
  const catalog = getVerdictCatalog(rich.type, rich.config),
    fields = policyBuilderFields(rich, catalog.fields);
  const constraints = policyFunctionForm(VERDICT_FUNCTIONS.find((fn) => fn.id === 'crypto.sha256')).arguments[0];
  const editor = {
    label: 'Data',
    value: { mode: 'function', value: '' },
    expected: 'any',
    depth: 0,
    allowedTypes: constraints.allowedTypes,
    allowedListItems: constraints.allowedListItems,
    onSave: noop
  };
  const html = render(ValueInput, { ...editor, fields, functions: catalog.functions, expanded: true, onChange: noop });

  assert.match(html, /<option\b[^>]*\bvalue="crypto\.sha256"/);
  assert.doesNotMatch(html, /<option\b[^>]*\bvalue="(?:lists\.isEmpty|type)"/);

  const fieldHtml = render(ValueInput, {
    ...editor,
    value: { mode: 'field', value: 'encoded' },
    fields,
    functions: catalog.functions,
    expanded: true,
    onChange: noop
  });

  assert.match(fieldHtml, /<option\b[^>]*\bvalue="encoded"/);
  assert.doesNotMatch(fieldHtml, /<option\b[^>]*\bvalue="(?:approved|names|items)"/);

  const listHtml = render(ValueInput, {
    ...editor,
    value: {
      mode: 'literal',
      value: '',
      literalType: 'list',
      itemType: 'int',
      items: [{ mode: 'literal', value: '1' }]
    },
    fields,
    functions: catalog.functions,
    expanded: true,
    onChange: noop
  });

  assert.match(visibleText(listHtml), /Item 1|Add item/);
  assert.doesNotMatch(listHtml, /<textarea|<option\b[^>]*\bvalue="(?:bool|object)"/);
});

test('registry selection changes its selection marker without adding or replacing row content', () => {
  for (const tag of ['office-purchases-2', 'hub-12345678-0000-0000-0000-123456789abc', '<untrusted>']) {
    const idle = render(RegistryTag, { value: tag, selected: false, onSelect: noop });
    const selected = render(RegistryTag, { value: tag, selected: true, onSelect: noop });

    assert.equal(visibleText(idle), visibleText(selected));
    assert.match(selected, /aria-current="true"/);
    assert.doesNotMatch(selected, /cell-subtitle|summary|Version|description/);
    assert.ok(!selected.includes('<untrusted>'));
  }
});

const { PolicyExplanation } = await import('../src/component/policy/PolicyExplanation.tsx');

test('untranslated conditions show their exact source directly without editor commentary', () => {
  const source = JSON.stringify({
    ...document,
    id: 'office-purchases',
    policy: {
      id: 'purchase-rules',
      fallback: 'DENY',
      allow: [{ id: 'review', where: ['unknownFunction()'] }],
      deny: []
    }
  });
  const html = render(PolicyExplanation, { source, format: 'JSON' });

  assert.match(
    html,
    /<details(?=[^>]*\bopen)[^>]*><summary>Original condition<\/summary><pre[^>]*>unknownFunction\(\)<\/pre>/
  );
  assert.doesNotMatch(
    visibleText(html),
    /technical review|technical expression|Validation notes|original expressions are available/
  );
});

test('policy reading does not repeat the identifier as a reformatted title or duplicate overview facts', () => {
  const plain = render(PolicyExplanation, {
    source: JSON.stringify({ ...document, id: 'office-purchases' }),
    format: 'JSON',
    showType: false
  });

  assert.doesNotMatch(plain, /policy-reader-identity|policy-reader-facts/);

  const named = render(PolicyExplanation, {
    source: JSON.stringify({ ...document, id: 'office-purchases', metadata: { title: 'Monthly supplies' } }),
    format: 'JSON',
    showType: false
  });

  assert.match(visibleText(named), /Monthly supplies/);
});
