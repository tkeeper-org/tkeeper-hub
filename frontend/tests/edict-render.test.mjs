import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { render, visibleText } from './support/render.mjs';
import { EDICT_TEMPLATES } from '../src/constant/edict-templates.ts';
import { EDICT_CONFIG_FIELDS, EDICT_INTENTS } from '../src/constant/edict.ts';
import { parseEdict } from '../src/language/edict/parser.ts';
import { edictSymbols } from '../src/util/edict-types.ts';
import { edictPolicyIssues } from '../src/util/edict-diagnostics.ts';
import { replaceEdictDeclaration } from '../src/util/edict-document.ts';
import nativeTypes from '../src/constant/edict-native-types.json' with { type: 'json' };

const { EdictBuilder } = await import('../src/component/policy/EdictBuilder.tsx');
const { Condition, EdictExplanation } = await import('../src/component/policy/EdictExplanation.tsx');
const { EdictNativeFields } = await import('../src/component/policy/EdictNativeFields.tsx');
const { EdictInterfaceFields } = await import('../src/component/policy/EdictInterfaceFields.tsx');
const { EdictRuleFields } = await import('../src/component/policy/EdictRuleFields.tsx');
const { EdictValueFields } = await import('../src/component/policy/EdictValueFields.tsx');
const { EdictDefinitionFields } = await import('../src/component/policy/EdictDefinitionFields.tsx');
const { EdictIssues } = await import('../src/component/policy/EdictIssues.tsx');

const noop = () => {};

const callbacks = {
  onChange: noop,
  onApply: noop,
  onCancel: noop,
  onPendingChange: noop,
  onDetailChange: noop,
  onValidityChange: noop,
  onSource: noop
};

test('every bundled authority has working build and explanation views using the actual components', () => {
  for (const template of EDICT_TEMPLATES) {
    for (const activeStep of ['policy', 'inputs', 'rules']) {
      const html = render(EdictBuilder, {
        ...callbacks,
        source: template.source,
        activeStep,
        allowedTypes: EDICT_INTENTS.map((intent) => intent.id),
        inputTypes: nativeTypes[template.type]
      });

      assert.doesNotMatch(visibleText(html), /Correct the source|Verdict|CEL|YAML|undefined/);
      assert.match(html, /<section/);
    }

    const text = visibleText(render(EdictExplanation, { source: template.source }));

    assert.match(text, /When no rule matches/);
    assert.doesNotMatch(text, /May be absent or null|Values and types/);
    assert.doesNotMatch(text, /Complete the policy|Verdict|CEL|undefined/);
  }
});

test('Understand shows an unexplained condition as read-only source without a heading', () => {
  const source = 'checkCustomRule(request)';
  const html = render(Condition, { value: { exact: false, text: source } });
  const dom = new JSDOM(html);

  try {
    const { document } = dom.window;

    assert.equal(document.querySelector('code')?.textContent, source);
    assert.equal(document.querySelector('p, textarea, [contenteditable="true"]'), null);
  } finally {
    dom.window.close();
  }
});

test('native settings and declared interfaces have controls for the actual intent contract', () => {
  for (const template of EDICT_TEMPLATES.filter((template) => template.type !== 'custom')) {
    const document = parseEdict(template.source).document;
    const settings = render(EdictNativeFields, {
      ...callbacks,
      document,
      declaration: document.declarations.find((item) => item.kind === 'configDeclaration')
    });

    for (const field of EDICT_CONFIG_FIELDS[template.type] ?? [])
      assert.ok(visibleText(settings).includes(field.label), template.id);

    if (template.type.endsWith('.mandate'))
      assert.match(visibleText(settings), /Merchants.*Payment methods.*Mandate stages/);

    for (const declaration of document.declarations.filter((item) => item.kind === 'extensionDeclaration')) {
      const html = render(EdictInterfaceFields, { ...callbacks, document, declaration });

      assert.match(visibleText(html), /Method name.*Argument.*Wire type/);
      assert.doesNotMatch(visibleText(html), /undefined/);
    }
  }
});

test('approval requirements and arithmetic operands retain their own typed controls', () => {
  const document = parseEdict(EDICT_TEMPLATES[1].source).document;
  const symbols = edictSymbols(document);
  const html = render(EdictRuleFields, {
    ...callbacks,
    document,
    symbols,
    rule: document.rules.find((rule) => rule.effect === 'require')
  });

  assert.match(visibleText(html), /permits the request after approval/);
  assert.match(visibleText(html), /Required approvals.*Manager.*Approvals needed/);

  const arithmetic = render(EdictValueFields, {
    source: 'divide(request.amount, 3, 2, "HALF_UP")',
    expected: { kind: 'Number' },
    document,
    symbols,
    onChange: noop
  });

  assert.match(visibleText(arithmetic), /Dividend.*Divisor.*Decimal places.*Rounding mode/);
  assert.match(arithmetic, /aria-label="Rounding mode"/);
  assert.match(arithmetic, /value="HALF_EVEN"/);

  const original = '(request.amount > 0 or request.amount < -1)';

  assert.ok(
    render(EdictValueFields, {
      source: original,
      expected: { kind: 'Boolean' },
      document,
      symbols,
      onChange: noop
    }).includes('edict-source')
  );
});

test('opening inferred definitions does not introduce an annotation or enable applying unchanged source', () => {
  const document = parseEdict(
    'authority "definitions" {\nlet currency = "USD"\nfn same(value) {\nreturn value\n}\npolicy "p" {\nallow if (same(true))\n}\n}'
  ).document;

  for (const declaration of document.declarations) {
    const html = render(EdictDefinitionFields, { ...callbacks, document, declaration, kind: declaration.kind });

    assert.doesNotMatch(html, /checked/);
    assert.match(html, /disabled/);
    assert.ok(
      visibleText(html).includes(declaration.kind === 'binding' ? 'Specify value type' : 'Specify result type')
    );
  }
});

test('approvers are readable fields and reference errors open the approver that needs correction', () => {
  const original = EDICT_TEMPLATES.find((item) => item.id === 'typed-approvals').source;
  const document = parseEdict(original).document;
  const approver = document.declarations.find((item) => item.kind === 'approverDeclaration');
  const source = replaceEdictDeclaration(
    original,
    document,
    approver,
    'approver reviewer { type = "reference", id = "team-reviewer", ref = "incomplete" }'
  );
  const parsed = parseEdict(source);

  assert.deepEqual(parsed.issues, []);

  const issues = edictPolicyIssues(
    [{ stage: 'policy', message: 'Choose a pinned Keeper approver reference' }],
    parsed.document
  );

  assert.deepEqual(issues[0].target, { kind: 'approver', name: 'reviewer' });
  assert.ok(issues[0].line > 1);

  const rendered = render(EdictIssues, { issues, onTarget: noop, onSourceLine: noop });

  assert.match(visibleText(rendered), /full registry reference.*Edit reviewer/);
  assert.doesNotMatch(visibleText(rendered), /Check these fields|Review source/);

  const missing = source.replace(', ref = "incomplete"', '');

  assert.equal(
    edictPolicyIssues(
      [{ stage: 'policy', message: 'Choose a pinned Keeper approver reference' }],
      parseEdict(missing).document
    )[0].target.name,
    'reviewer'
  );
});

test('tuple, vector and optional layouts have typed controls and native inputs need no binding step', () => {
  for (const module of ['evm', 'tron', 'solana', 'soroban']) {
    const source = readFileSync(
      new URL(`../../src/test/resources/policies/extension-${module}.edict`, import.meta.url),
      'utf8'
    );
    const document = parseEdict(source).document;
    const html = render(EdictInterfaceFields, {
      ...callbacks,
      document,
      declaration: document.declarations.find((item) => item.kind === 'extensionDeclaration')
    });

    assert.match(visibleText(html), /Type name.*Field name/);
    assert.match(html, /value="Batch"/);

    if (module === 'soroban') assert.match(visibleText(html), /Item type.*Value type/);
    else assert.match(visibleText(html), /Array length.*Items/);

    const builder = visibleText(
      render(EdictBuilder, {
        ...callbacks,
        source,
        activeStep: 'inputs',
        allowedTypes: EDICT_INTENTS.map((item) => item.id)
      })
    );

    assert.doesNotMatch(builder, /Bind input/);
  }
});

test('unfinished non-text metadata stays readable instead of crashing form and reader rendering', () => {
  const source = EDICT_TEMPLATES.find((item) => item.id === 'typed-approvals')
    .source.replace('version = "1"', 'version = []')
    .replace('id = "manager"', 'id = {name = "pending"}');

  assert.doesNotThrow(() => render(EdictExplanation, { source }));
  assert.doesNotThrow(() =>
    render(EdictBuilder, {
      ...callbacks,
      source,
      activeStep: 'policy',
      allowedTypes: EDICT_INTENTS.map((item) => item.id)
    })
  );
});
