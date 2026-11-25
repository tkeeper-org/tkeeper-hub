import assert from 'node:assert/strict';
import test, { after, afterEach } from 'node:test';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import { h, render as mount } from 'preact';
import { useState } from 'preact/hooks';
import { act } from 'preact/test-utils';
import { FULL_ACCESS } from './support/render.mjs';
import { RuntimeAccessContext } from '../src/util/useAccess.ts';
import { EDICT_TEMPLATES } from '../src/constant/edict-templates.ts';
import { EDICT_INTENTS } from '../src/constant/edict.ts';
import { children, child, parseEdict } from '../src/language/edict/parser.ts';
import { createEdict, normalizeEdictAddresses, replaceEdictDeclaration } from '../src/util/edict-document.ts';
import { readEdictWireStruct } from '../src/util/edict-wire.ts';
import { readEdictRule } from '../src/util/edict-builder.ts';
import { ExampleHub } from './support/example/service/ExampleHub.ts';
import { ApiError } from '../src/exception/ApiError.ts';
import { setAppearance } from '../src/util/appearance.ts';

const dom = new JSDOM(
  '<!doctype html><html><head><meta name="csp-nonce" content="test-nonce"></head><body><main id="test"></main></body></html>',
  { url: 'http://localhost:14173', pretendToBeVisual: true }
);
const previous = new Map();

dom.window.scrollTo = () => {};

for (const name of [
  'window',
  'Window',
  'document',
  'HTMLElement',
  'Element',
  'Node',
  'MutationObserver',
  'Event',
  'MouseEvent',
  'KeyboardEvent',
  'getComputedStyle',
  'requestAnimationFrame',
  'cancelAnimationFrame'
]) {
  previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name));

  const value = ['getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame'].includes(name)
    ? dom.window[name].bind(dom.window)
    : name === 'window'
      ? dom.window
      : name === 'document'
        ? dom.window.document
        : dom.window[name];

  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
}

const root = document.getElementById('test');
const styles = document.createElement('style');

styles.textContent = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
document.head.append(styles);

const { EdictBuilder } = await import('../src/component/policy/EdictBuilder.tsx');
const { EdictSourceEditor } = await import('../src/component/policy/EdictSourceEditor.tsx');
const { EdictExplanation } = await import('../src/component/policy/EdictExplanation.tsx');
const { PolicyExplanation } = await import('../src/component/policy/PolicyExplanation.tsx');
const { EdictInterfaceFields } = await import('../src/component/policy/EdictInterfaceFields.tsx');
const { EdictApproverFields } = await import('../src/component/policy/EdictApproverFields.tsx');
const { PasskeySetup } = await import('../src/component/approver/PasskeySetup.tsx');
const { ApproverNameField } = await import('../src/component/approver/ApproverNameField.tsx');
const { PolicyEditor } = await import('../src/component/policy/PolicyEditor.tsx');
const { PoliciesPage } = await import('../src/component/policy/PoliciesPage.tsx');

let source, pending;

const noop = () => {};

const reviewerRef = 'reviewer@sha256:' + 'a'.repeat(64);
const registryHub = {
  example: true,
  async request() {
    return {
      body: {
        items: [
          {
            id: 'reviewer',
            ref: reviewerRef,
            metadata: { displayName: 'Review Team' },
            credential: { type: 'SIGNATURE', algorithm: 'ED25519' }
          }
        ],
        nextCursor: null
      }
    };
  }
};
let writeSource;

function WriteHarness({ initial, issues = [], hub, onPendingChange, normalize = false }) {
  const [value, setValue] = useState(initial);

  writeSource = value;

  return h(EdictSourceEditor, {
    source: value,
    onChange: (next) => setValue(normalize ? normalizeEdictAddresses(next) : next),
    issues,
    hub,
    onPendingChange
  });
}

function view() {
  return root.querySelector('textarea.edict-editor-input');
}

function edit(editor, { selection, changes } = {}) {
  editor.focus();

  if (changes) {
    const from = changes.from,
      to = changes.to ?? from,
      text = changes.insert ?? '';

    editor.setSelectionRange(from, to);
    editor.dispatchEvent(new Event('select', { bubbles: true }));
    editor.value = editor.value.slice(0, from) + text + editor.value.slice(to);
    editor.setSelectionRange(
      selection?.anchor ?? from + text.length,
      selection?.head ?? selection?.anchor ?? from + text.length
    );
    editor.dispatchEvent(new Event('input', { bubbles: true }));
  } else if (selection) {
    editor.setSelectionRange(selection.anchor, selection.head ?? selection.anchor);
    editor.dispatchEvent(new Event('select', { bubbles: true }));
  }
}

function startCompletion(editor) {
  editor.dispatchEvent(
    new KeyboardEvent('keydown', { key: ' ', code: 'Space', ctrlKey: true, bubbles: true, cancelable: true })
  );
}

function completionStatus() {
  return root.querySelector('.edict-completions') ? 'active' : null;
}

function currentCompletions() {
  return [...root.querySelectorAll('.edict-completions [role="option"] button > span:first-child')].map((item) => ({
    label: item.textContent
  }));
}

function undo(editor) {
  const event = new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true });

  editor.dispatchEvent(event);

  return event.defaultPrevented;
}

async function until(test, description) {
  for (let attempt = 0; attempt < 40; attempt++) {
    if (test()) return;

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
  }

  assert.fail(description);
}

function key(value) {
  const event = new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true });

  view().dispatchEvent(event);

  assert.equal(event.defaultPrevented, true, value);
}

function completionLayout(editor, size = { width: 720, height: 400 }) {
  const surface = editor.parentElement,
    menu = root.querySelector('.edict-completions'),
    mirror = root.querySelector('.edict-completion-measure');

  const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });

  surface.getBoundingClientRect = () => rect(20, 60, size.width + 64, size.height);
  editor.getBoundingClientRect = () => rect(84, 60, size.width, size.height);
  Object.defineProperties(editor, {
    clientWidth: { get: () => size.width },
    clientHeight: { get: () => size.height },
    offsetLeft: { get: () => 64 }
  });

  for (const [index, marker] of [...mirror.children].entries())
    marker.getBoundingClientRect = () => {
      const prefix = [...mirror.childNodes]
        .slice(0, index ? 3 : 1)
        .map((node) => node.textContent)
        .join('');

      return rect(
        20 + parseFloat(mirror.style.left) + 16 + prefix.length * 8,
        60 + parseFloat(mirror.style.top) + 18,
        0,
        26
      );
    };

  Object.defineProperties(menu, {
    scrollHeight: { get: () => menu.children.length * 28 + 8 },
    offsetWidth: { get: () => Math.min(360, parseFloat(menu.style.maxWidth) || 360) },
    offsetHeight: { get: () => Math.min(menu.scrollHeight + 2, parseFloat(menu.style.maxHeight) || 206) }
  });

  return { menu, mirror, size, place: () => window.dispatchEvent(new Event('resize')) };
}

function Harness() {
  const [value, setValue] = useState(EDICT_TEMPLATES[0].source);

  source = value;

  return h(
    RuntimeAccessContext.Provider,
    { value: FULL_ACCESS },
    h(EdictBuilder, {
      hub: registryHub,
      source: value,
      onChange: setValue,
      activeStep: 'rules',
      allowedTypes: EDICT_INTENTS.map((intent) => intent.id),
      onPendingChange(value) {
        pending = value;
      },
      onValidityChange: noop,
      onDetailChange: noop,
      onSource: noop
    })
  );
}

function shown(element) {
  return !element.closest('[hidden]');
}

function button(text) {
  const value = [...root.querySelectorAll('button')].find(
    (button) => button.textContent.trim() === text && shown(button)
  );

  assert.ok(value, `Missing button: ${text}`);

  return value;
}

async function click(text) {
  await act(() => button(text).click());
}

function field(label, selector = 'input') {
  const value = [...root.querySelectorAll('label')]
    .find((element) => shown(element) && element.firstChild?.textContent.trim() === label)
    ?.querySelector(selector);

  assert.ok(value, `Missing field: ${label}`);

  return value;
}

async function input(label, value) {
  await act(() => {
    const element = field(label);

    element.value = value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function select(label, value) {
  await act(() => {
    const element = field(label, 'select');

    element.value = value;
    element.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

async function condition() {
  await click('Add approval requirement');
  await click('Add condition');
  await select('Field', 'request.amount');
  await select('Condition', '>=');
  await act(() => {
    const value = root.querySelector('input[aria-label="Value"]');

    value.value = '50.0000000000000001';
    value.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

afterEach(async () => {
  await act(() => mount(null, root));
});
after(() => {
  dom.window.close();

  for (const [name, descriptor] of previous) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
});

test('adding an approver retains an unfinished rule and applies it against the new source ranges', async () => {
  await act(() => mount(h(Harness), root));
  await condition();
  await click('Add approver');
  await input('Name in policy', 'reviewer');
  await until(() => !field('Choose approver', 'select').disabled, 'Approver list did not load');
  await select('Choose approver', reviewerRef);

  const registry = root.querySelector('a[href="/approvers"]');

  assert.ok(registry);
  assert.equal(registry.target, '_blank');
  assert.ok(registry.rel.includes('noopener'));

  await click('Apply approver');

  assert.equal(root.querySelector('input[aria-label="Value"]').value, '50.0000000000000001');
  assert.equal(pending, true);

  const reviewer = [...root.querySelectorAll('label.checkbox-field')].find(
    (label) => label.textContent.trim() === 'Reviewer'
  );

  assert.ok(reviewer);

  await act(() => reviewer.querySelector('input').click());
  await click('Apply rule');

  const result = parseEdict(source);

  assert.deepEqual(result.issues, []);

  const requirement = result.document.rules.find((rule) => rule.effect === 'require');

  assert.ok(requirement);

  const draft = readEdictRule(requirement);

  assert.equal(draft.condition.kind, 'comparison');
  assert.equal(draft.condition.right, '50.0000000000000001');
  assert.deepEqual(draft.approvers, ['reviewer']);
  assert.equal(result.document.rules.filter((rule) => rule.effect === 'allow').length, 1);
  assert.equal(result.document.rules.filter((rule) => rule.effect === 'deny').length, 1);
});

test('cancelling approver creation returns to the same rule without changing its source', async () => {
  await act(() => mount(h(Harness), root));
  await condition();

  const original = source;

  await click('Add approver');
  await input('Name in policy', 'temporary');
  await click('Cancel');

  assert.equal(source, original);
  assert.equal(root.querySelector('input[aria-label="Value"]').value, '50.0000000000000001');
  assert.equal(pending, true);
});

test('the actual source editor renders quoted text with its syntax class and a native textarea', async () => {
  const rect = () => ({
    x: 0,
    y: 0,
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: 0,
    height: 0,
    toJSON() {
      return {};
    }
  });

  dom.window.Range.prototype.getBoundingClientRect = rect;
  dom.window.Range.prototype.getClientRects = () => [];

  await act(() => mount(h(EdictSourceEditor, { source: EDICT_TEMPLATES[0].source, issues: [], onChange: noop }), root));

  const quoted = root.querySelector('.edict-editor-highlight .edict-token-string');

  assert.ok(quoted);
  assert.ok(quoted.textContent.startsWith('"'));
  assert.equal(getComputedStyle(quoted).color, 'rgb(21, 109, 59)');
  assert.equal(root.querySelector('textarea.edict-editor-input').getAttribute('spellcheck'), 'false');
  assert.match(root.textContent, /Spaces: 4/);
});

test('Functions searches the current intent, inserts into the same writer and retains undo', async () => {
  const initial = createEdict('evm.7702')
    .replace('    policy', '    let payload = b"00"\n    policy')
    .replace('default deny', 'let digest = b"00"\n        default deny');
  const access = { ...FULL_ACCESS, features: ['digital-assets:evm', 'digital-assets:bitcoin', 'agentic-payments'] };

  await act(() => mount(h(RuntimeAccessContext.Provider, { value: access }, h(WriteHarness, { initial })), root));

  const editor = view(),
    reference = root.querySelector('.edict-reference');
  const at = initial.indexOf('let digest = ') + 'let digest = '.length;

  await act(() => edit(editor, { selection: { anchor: at, head: at + 'b"00"'.length } }));
  await click('Functions');

  assert.equal(button('Functions').getAttribute('aria-pressed'), 'true');
  assert.ok(reference.querySelector('.edict-functions').textContent.includes('evm.validAddress'));
  assert.equal(reference.querySelector('.edict-functions').textContent.includes('bitcoin.validAddress'), false);
  assert.equal(reference.querySelector('.edict-functions').textContent.includes('payment.minorUnits'), false);

  const search = reference.querySelector('[aria-label="Search functions"]');

  await act(() => {
    search.value = 'keccak';
    search.dispatchEvent(new Event('input', { bubbles: true }));
  });

  const entry = reference.querySelector('.edict-function');

  await act(() => entry.querySelector('summary').click());

  assert.equal(entry.open, true);
  assert.ok(entry.textContent.includes('crypto.keccak256(Bytes): Bytes'));

  await click('Insert example');

  assert.equal(view(), editor);
  assert.ok(writeSource.includes('let digest = crypto.keccak256(payload)'));

  await act(() => assert.equal(undo(editor), true));

  assert.equal(writeSource, initial);

  const intentAt = initial.indexOf('evm.7702');

  await act(() =>
    edit(editor, { changes: { from: intentAt, to: intentAt + 'evm.7702'.length, insert: 'bitcoin.transaction' } })
  );
  await until(
    () => reference.textContent.includes('No matching functions.'),
    'Old intent functions remained in the list'
  );

  assert.equal(reference.querySelector('[aria-label="Search functions"]'), search);

  await act(() => {
    search.value = '';
    search.dispatchEvent(new Event('input', { bubbles: true }));
  });

  assert.ok(reference.querySelector('.edict-functions').textContent.includes('bitcoin.validAddress'));
  assert.equal(reference.querySelector('.edict-functions').textContent.includes('evm.validAddress'), false);
  assert.equal(root.querySelector('.edict-reference'), reference);
});

test('open function completions drop the previous intent and close when module availability changes', async () => {
  const initial = createEdict('evm.7702').replace('default deny', 'allow if (crypto.)\ndefault deny');
  const access = { ...FULL_ACCESS, features: ['digital-assets:evm', 'digital-assets:bitcoin'] };

  const mountWriter = (value) => mount(h(RuntimeAccessContext.Provider, { value }, h(WriteHarness, { initial })), root);

  await act(() => mountWriter(access));

  const editor = view(),
    at = initial.indexOf('crypto.') + 'crypto.'.length;

  await act(() => {
    edit(editor, { selection: { anchor: at } });
    startCompletion(editor);
  });
  await until(
    () => completionStatus() === 'active' && currentCompletions().some((fn) => fn.label === 'keccak256'),
    'EVM function completion did not appear'
  );

  const intentAt = initial.indexOf('evm.7702');

  await act(() =>
    edit(editor, { changes: { from: intentAt, to: intentAt + 'evm.7702'.length, insert: 'bitcoin.transaction' } })
  );
  await until(
    () => completionStatus() !== 'pending' && !currentCompletions().some((fn) => fn.label === 'keccak256'),
    'The previous intent function remained in suggestions'
  );
  await act(() => edit(editor, { selection: { anchor: editor.value.indexOf('crypto.') + 'crypto.'.length } }));
  await act(() => startCompletion(editor));
  await until(
    () => completionStatus() === 'active' && currentCompletions().some((fn) => fn.label === 'sha256'),
    'Common functions did not remain available'
  );
  await act(() => mountWriter({ ...access, features: [] }));

  assert.equal(view(), editor);
  assert.equal(completionStatus(), null);
});

test('changing appearance preserves the writer, selection, text and undo history', async () => {
  const initial = EDICT_TEMPLATES[0].source;

  await act(() => mount(h(WriteHarness, { initial }), root));

  const editor = view();
  const insert = '\n// retained edit';

  await act(() =>
    edit(editor, {
      changes: { from: initial.length, insert },
      selection: { anchor: initial.length + insert.length },
      userEvent: 'input.type'
    })
  );

  try {
    for (const appearance of ['dark', 'light', 'dark']) {
      await act(() => setAppearance(appearance));

      assert.equal(view(), editor);
      assert.equal(writeSource, initial + insert);
      assert.equal(editor.selectionEnd, initial.length + insert.length);

      const quoted = root.querySelector('.edict-editor-highlight .edict-token-string');

      assert.equal(getComputedStyle(quoted).color, appearance === 'dark' ? 'rgb(111, 220, 140)' : 'rgb(21, 109, 59)');
    }

    await act(() => assert.equal(undo(editor), true));

    assert.equal(writeSource, initial);
  } finally {
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-appearance');
  }
});

test('explicit and automatic completion are suppressed inside quoted text and comments', async () => {
  await act(() => mount(h(WriteHarness, { initial: 'a' }), root));

  const editor = view();

  for (const source of ['authority "', 'authority "send-tra', 'authority "escaped\\"auth', '// authority']) {
    await act(() => {
      edit(editor, { changes: { from: 0, to: editor.value.length, insert: 'a' }, selection: { anchor: 1 } });
      startCompletion(editor);
    });
    await until(() => completionStatus() === 'active', 'Completion did not start outside a string');
    await act(() =>
      edit(editor, {
        changes: { from: 0, to: editor.value.length, insert: source },
        selection: { anchor: source.length },
        userEvent: 'input.type'
      })
    );
    await until(() => completionStatus() === null, 'Suggestions remained inside a string or comment');
    await act(() => startCompletion(editor));
    await until(() => completionStatus() === null, 'Explicit suggestions appeared inside a string or comment');

    assert.deepEqual(currentCompletions(), []);
  }
});

test('editing an interface preserves nested layouts and rejects an unfinished fixed array length', async () => {
  for (const module of ['evm', 'tron', 'solana', 'soroban']) {
    const original = readFileSync(
      new URL(`../../src/test/resources/policies/extension-${module}.edict`, import.meta.url),
      'utf8'
    );
    const document = parseEdict(original).document;
    const declaration = document.declarations.find((item) => item.kind === 'extensionDeclaration');
    let applied;

    await act(() =>
      mount(
        h(EdictInterfaceFields, {
          document,
          declaration,
          onApply(value) {
            applied = value;
          },
          onCancel: noop
        }),
        root
      )
    );
    await input('Name in policy', 'renamed');

    assert.equal(button('Apply interface').disabled, false);

    if (module === 'evm' || module === 'tron') {
      await input('Items', '');

      assert.equal(button('Apply interface').disabled, true);

      await input('Items', '2');

      assert.equal(button('Apply interface').disabled, false);
    }

    await click('Apply interface');

    assert.ok(applied);

    const updated = parseEdict(replaceEdictDeclaration(original, document, declaration, applied));

    assert.deepEqual(updated.issues, []);

    const after = updated.document.declarations.find((item) => item.kind === 'extensionDeclaration');

    const structs = (value) =>
      children(value.node, 'extensionItem').flatMap((item) => {
        const struct = child(item, 'structDeclaration');

        return struct ? [readEdictWireStruct(struct)] : [];
      });

    assert.deepEqual(structs(after), structs(declaration));

    const methods = (value) =>
      children(value.node, 'extensionItem').flatMap((item) => {
        const signature = child(item, 'signatureDeclaration');

        return signature ? [signature.text] : [];
      });

    assert.deepEqual(
      methods(after).map((text) => text.replaceAll(/\s+/g, '')),
      methods(declaration).map((text) => text.replaceAll(/\s+/g, ''))
    );

    await act(() => mount(null, root));
  }
});

test('TRON interface fields reject a malformed address and clear the error after correction', async () => {
  const initial = EDICT_TEMPLATES.find((item) => item.id === 'tron-contract').source;
  const document = parseEdict(initial).document;
  const declaration = document.declarations.find((item) => item.kind === 'extensionDeclaration');

  await act(() => mount(h(EdictInterfaceFields, { document, declaration, onApply: noop, onCancel: noop }), root));
  await input('Contract address', 'random-contract');

  assert.equal(field('Contract address').getAttribute('aria-invalid'), 'true');
  assert.match(root.querySelector('#edict-contract-address-error').textContent, /TRON Base58Check/);
  assert.equal(button('Apply interface').disabled, true);

  await input('Contract address', '411111111111111111111111111111111111111111');

  assert.equal(field('Contract address').getAttribute('aria-invalid'), 'false');
  assert.equal(root.querySelector('#edict-contract-address-error'), null);
  assert.equal(button('Apply interface').disabled, false);
});

test('typing keeps the reference and editor mounted while analysis is pending or syntax is incomplete', async () => {
  const initial = createEdict().replace('input request {\n    }', 'input request {\n        amount: Number\n    }');

  await act(() => mount(h(WriteHarness, { initial }), root));

  const code = root.querySelector('textarea.edict-editor-input');
  const reference = root.querySelector('.edict-reference');
  const fields = reference.querySelector('ul').textContent;
  const frame = root.querySelector('.edict-code-area');
  const at = initial.indexOf('default deny');

  await act(() =>
    edit(view(), {
      changes: { from: at, to: at + 'default deny'.length, insert: 'allow if (' },
      selection: { anchor: at + 'allow if ('.length },
      userEvent: 'input.type'
    })
  );

  assert.equal(reference.querySelector('ul')?.textContent, fields);

  await until(
    () => root.querySelector('[aria-label="Policy problems"]').textContent !== 'Checking…',
    'Analysis did not settle'
  );

  assert.equal(root.querySelector('textarea.edict-editor-input'), code);
  assert.equal(root.querySelector('.edict-code-area'), frame);
  assert.equal(reference.querySelector('ul')?.textContent, fields);
  assert.equal(view().selectionEnd, at + 'allow if ('.length);
  assert.equal(view().value, writeSource);
  assert.equal(root.querySelector('.edict-first-rule'), null);
});

test('diagnostics open inside the code area and do not open or close themselves during typing', async () => {
  const initial = EDICT_TEMPLATES[0].source;
  const issues = [{ stage: 'policy', message: 'Enter a value.', line: 10, severity: 'error' }];

  await act(() => mount(h(WriteHarness, { initial, issues }), root));

  const frame = root.querySelector('.edict-code-area');

  assert.equal(root.querySelector('.edict-source-problems'), null);

  const problems = root.querySelector('[aria-label="Policy problems"]');

  await act(() => problems.click());

  assert.equal(frame.querySelector('.edict-source-problems')?.textContent.includes('Enter a value.'), true);

  await act(() => mount(h(WriteHarness, { initial, issues: [] }), root));

  assert.equal(root.querySelector('.edict-code-area'), frame);
  assert.equal(frame.querySelector('.edict-source-problems')?.textContent, 'No errors.');
  assert.equal(problems.getAttribute('aria-expanded'), 'true');

  await act(() => problems.click());

  assert.equal(root.querySelector('.edict-source-problems'), null);
});

test('Tab immediately accepts the selected completion and Enter inserts a newline while suggestions are open', async () => {
  const initial = EDICT_TEMPLATES[0].source.replace('request.amount > 0', 'request.am');
  const at = initial.indexOf('request.am\n') + 'request.am'.length;

  const open = async () => {
    await act(() => edit(view(), { selection: { anchor: at } }));
    await act(() => startCompletion(view()));
    await until(
      () => completionStatus() === 'active' && currentCompletions().some((item) => item.label === 'amount'),
      'Amount completion did not appear'
    );
  };

  await act(() => mount(h(WriteHarness, { initial }), root));
  await open();

  const active = document.getElementById(view().getAttribute('aria-activedescendant'));

  assert.equal(active?.getAttribute('role'), 'option');
  assert.equal(active?.getAttribute('aria-selected'), 'true');
  assert.ok(active.textContent.includes('amount'));

  await act(() => key('Tab'));

  assert.ok(writeSource.includes('request.amount\n'));
  assert.equal(view().selectionEnd, at + 'ount'.length);

  await act(() => mount(null, root));

  await act(() => mount(h(WriteHarness, { initial }), root));
  await open();
  await act(() => key('Enter'));

  assert.ok(writeSource.includes('request.am\n'));
  assert.equal(writeSource.includes('request.amount\n'), false);
  assert.equal(view().value.split('\n').length, initial.split('\n').length + 1);
});

test('completion is anchored to the word start and follows both editor scroll axes', async () => {
  const initial = EDICT_TEMPLATES[0].source.replace('request.amount > 0', 'request.am');
  const at = initial.indexOf('request.am\n') + 'request.am'.length;

  await act(() => mount(h(WriteHarness, { initial }), root));

  const editor = view();

  await act(() => {
    edit(editor, { selection: { anchor: at } });
    startCompletion(editor);
  });

  const { menu, mirror, place } = completionLayout(editor);

  editor.scrollTop = initial.slice(0, at).split('\n').length * 26 - 150;

  await act(place);

  const marker = mirror.children[0].getBoundingClientRect();

  assert.equal(mirror.firstChild.textContent, '            request.');
  assert.equal(menu.style.visibility, 'visible');
  assert.equal(menu.dataset.side, 'below');
  assert.equal(parseFloat(menu.style.left), marker.left - 20);
  assert.equal(parseFloat(menu.style.top), marker.bottom - 60 + 3);

  const left = parseFloat(menu.style.left),
    top = parseFloat(menu.style.top);

  await act(() => {
    editor.scrollLeft = 80;
    editor.scrollTop += 26;
    editor.dispatchEvent(new Event('scroll'));
  });

  assert.equal(parseFloat(menu.style.left), left - 80);
  assert.equal(parseFloat(menu.style.top), top - 26);
  assert.equal(document.activeElement, editor);

  await act(() => menu.querySelector('button').click());

  assert.ok(writeSource.includes('request.amount\n'));
  assert.equal(completionStatus(), null);
});

test('completion stays within narrow editors, flips above the last line and closes when the caret scrolls out', async () => {
  const initial = EDICT_TEMPLATES[0].source.replace('request.amount > 0', 'request.');
  const at = initial.indexOf('request.\n') + 'request.'.length;

  await act(() => mount(h(WriteHarness, { initial }), root));

  const editor = view();

  await act(() => {
    edit(editor, { selection: { anchor: at } });
    startCompletion(editor);
  });

  const { menu, size, place } = completionLayout(editor, { width: 280, height: 160 });

  editor.scrollTop = (initial.slice(0, at).split('\n').length - 1) * 26 + 18 - 125;

  await act(place);

  assert.equal(menu.dataset.side, 'above');
  assert.ok(parseFloat(menu.style.top) >= 4);
  assert.ok(parseFloat(menu.style.left) >= 68);
  assert.ok(parseFloat(menu.style.left) + menu.offsetWidth <= 64 + size.width - 4);
  assert.ok(menu.offsetHeight <= 118);

  size.width = 190;
  size.height = 400;

  await act(place);

  assert.equal(menu.dataset.side, 'below');
  assert.ok(menu.offsetWidth <= 182);

  await act(() => {
    editor.scrollTop += 500;
    editor.dispatchEvent(new Event('scroll'));
  });

  assert.equal(completionStatus(), null);
  assert.equal(editor.getAttribute('aria-expanded'), 'false');
});

test('a long completion list has bounded height and arrow navigation scrolls only the list', async () => {
  const initial = EDICT_TEMPLATES[0].source;
  const at = initial.indexOf('        deny');

  await act(() => mount(h(WriteHarness, { initial }), root));

  const editor = view();

  await act(() => {
    edit(editor, { selection: { anchor: at } });
    startCompletion(editor);
  });

  const { menu, place } = completionLayout(editor);

  Object.defineProperty(menu, 'clientHeight', { get: () => menu.offsetHeight - 2 });
  [...menu.children].forEach((row, index) =>
    Object.defineProperties(row, { offsetTop: { get: () => 4 + index * 28 }, offsetHeight: { get: () => 28 } })
  );
  editor.scrollTop = (initial.slice(0, at).split('\n').length - 1) * 26;

  await act(place);

  assert.ok(menu.children.length > 7);
  assert.equal(menu.offsetHeight, 206);

  const scroll = editor.scrollTop;

  await act(() => {
    for (let index = 0; index < 12; index++) key('ArrowDown');
  });

  assert.ok(menu.scrollTop > 0);
  assert.equal(document.getElementById(editor.getAttribute('aria-activedescendant')), menu.children[12]);
  assert.equal(editor.scrollTop, scroll);

  await act(() => menu.children[2].dispatchEvent(new MouseEvent('mousemove', { bubbles: true })));

  assert.equal(menu.children[2].getAttribute('aria-selected'), 'true');

  await act(() => key('Escape'));

  assert.equal(completionStatus(), null);

  await act(() => window.dispatchEvent(new Event('resize')));
});

test('expanding and shrinking the writer retain the editor, selection, edits and undo history', async () => {
  const initial = EDICT_TEMPLATES[0].source;

  await act(() => mount(h(WriteHarness, { initial }), root));

  const editor = view(),
    content = root.querySelector('textarea.edict-editor-input');
  const at = initial.indexOf('request.amount');

  await act(() => edit(editor, { selection: { anchor: at, head: at + 'request.amount'.length } }));

  const overflow = document.body.style.overflow;

  assert.ok(root.querySelector('.edict-source .edict-code-toolbar [aria-label="Expand writer"]'));

  await act(() => root.querySelector('[aria-label="Expand writer"]').click());

  assert.equal(root.querySelector('[role="dialog"]').getAttribute('aria-modal'), 'true');
  assert.ok(root.querySelector('.edict-source .edict-code-toolbar [aria-label="Exit full screen"]'));
  assert.equal(document.body.style.overflow, 'hidden');
  assert.equal(view(), editor);
  assert.equal(root.querySelector('textarea.edict-editor-input'), content);
  assert.equal(editor.selectionStart, at);
  assert.equal(editor.selectionEnd, at + 'request.amount'.length);

  const insert = '\n// Keep edits made in full screen.\n';

  await act(() =>
    edit(editor, {
      changes: { from: initial.length, insert },
      selection: { anchor: initial.length + insert.length },
      userEvent: 'input.type'
    })
  );
  await act(() => root.querySelector('[aria-label="Exit full screen"]').click());

  assert.equal(root.querySelector('[role="dialog"]'), null);
  assert.equal(document.body.style.overflow, overflow);
  assert.equal(view(), editor);
  assert.equal(writeSource, initial + insert);
  assert.equal(editor.selectionEnd, initial.length + insert.length);

  await act(() => assert.equal(undo(editor), true));

  assert.equal(writeSource, initial);

  await act(() => root.querySelector('[aria-label="Expand writer"]').click());
  await act(() => mount(null, root));

  assert.equal(document.body.style.overflow, overflow);
});

test('Escape closes suggestions before leaving the expanded writer', async () => {
  const initial = EDICT_TEMPLATES[0].source.replace('request.amount > 0', 'request.am');
  const at = initial.indexOf('request.am\n') + 'request.am'.length;

  await act(() => mount(h(WriteHarness, { initial }), root));
  await act(() => root.querySelector('[aria-label="Expand writer"]').click());
  await act(() => edit(view(), { selection: { anchor: at } }));
  await act(() => startCompletion(view()));
  await until(() => completionStatus() === 'active', 'Suggestions did not appear');

  const escape = () =>
    view().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

  await act(escape);

  assert.ok(root.querySelector('[role="dialog"]'));
  assert.equal(completionStatus(), null);

  await act(escape);

  assert.equal(root.querySelector('[role="dialog"]'), null);
  assert.equal(writeSource, initial);
});

test('the error dock shows diagnostic text inline and keeps line navigation available', async () => {
  const issues = [
    {
      stage: 'policy',
      message: 'Enter the contract address.',
      line: 11,
      column: 5,
      detail: 'Technical details: ' + 'address '.repeat(80)
    }
  ];

  await act(() => mount(h(WriteHarness, { initial: EDICT_TEMPLATES[0].source, issues }), root));
  await act(() => root.querySelector('[aria-label="Policy problems"]').click());

  const dock = root.querySelector('.edict-source-problems');
  assert.equal(dock.querySelector('details, summary'), null);
  assert.equal(dock.querySelector('.edict-issue-detail').textContent, issues[0].detail);
  assert.match(dock.textContent, /Enter the contract address.*Technical details.*Line 11:5/);
  assert.equal(getComputedStyle(dock).height, 'auto');
});

test('new authority asks for an available signing type before creating its source', async () => {
  const hub = new ExampleHub();
  const access = { ...FULL_ACCESS, authorityTypes: EDICT_INTENTS.map((item) => item.id) };

  for (const type of EDICT_INTENTS) {
    await act(() =>
      mount(h(RuntimeAccessContext.Provider, { value: access }, h(PoliciesPage, { hub, onConnect: noop })), root)
    );
    await until(
      () =>
        [...root.querySelectorAll('button')].some(
          (item) => item.textContent.trim() === 'New authority' && !item.disabled
        ),
      'Library did not load'
    );
    await click('New authority');

    assert.equal(root.querySelector('h1').textContent, 'Choose intent type');
    assert.equal(document.activeElement, root.querySelector('h1'));
    assert.equal(root.querySelector('.edict-builder'), null);
    assert.equal(root.querySelector('.policy-type-grid').querySelectorAll('button').length, EDICT_INTENTS.length);

    const card = root.querySelector(`button[aria-label="${type.label}"]`);

    assert.ok(card);
    assert.ok(document.getElementById(card.getAttribute('aria-describedby')).textContent.includes(type.detail));

    await act(() => card.click());

    assert.equal(root.querySelector('.edict-builder'), null);
    assert.equal(root.querySelector('h1').textContent, 'Name your authority');
    assert.equal(field('Authority name').placeholder, type.example);
    assert.equal(document.activeElement, field('Authority name'));
    assert.equal(root.querySelector('textarea.edict-editor-input'), null);

    await input('Authority name', type.example);
    await click('Open editor');

    assert.ok(root.querySelector('textarea.edict-editor-input'));
    assert.equal(root.querySelector('select[aria-label="Intent type"]').value, type.id);
    assert.equal(parseEdict(view().value).document.intent, type.id);
    assert.equal(button('Write').getAttribute('aria-pressed'), 'true');
    assert.equal(parseEdict(view().value).document.id, type.example);
    assert.equal(root.querySelector('h1').textContent, type.example + '*');

    await act(() => mount(null, root));
  }
});

test('type cards respect account capabilities and going back leaves no draft', async () => {
  const hub = new ExampleHub();
  const access = { ...FULL_ACCESS, authorityTypes: ['evm.2612'] };

  await act(() =>
    mount(h(RuntimeAccessContext.Provider, { value: access }, h(PoliciesPage, { hub, onConnect: noop })), root)
  );
  await until(() => root.textContent.includes('New authority'), 'Library did not load');
  await click('New authority');

  assert.equal(root.querySelectorAll('.policy-type-card').length, 1);
  assert.equal(root.querySelector('.policy-type-card').getAttribute('aria-label'), 'ERC-2612 permit');

  await click('Authorities');

  assert.equal(root.querySelector('.edict-builder'), null);
  assert.equal(root.querySelector('.policy-type-grid'), null);

  await click('New authority');

  assert.equal(root.querySelectorAll('.policy-type-card').length, 1);
});

test('authority naming rejects invalid input and keeps the chosen name when going back to intent types', async () => {
  const demo = new ExampleHub(),
    writes = [];
  const hub = {
    example: true,
    request(path, options) {
      if (options?.method) writes.push(path);

      return demo.request(path, options);
    }
  };

  await act(() =>
    mount(h(RuntimeAccessContext.Provider, { value: FULL_ACCESS }, h(PoliciesPage, { hub, onConnect: noop })), root)
  );
  await until(() => root.textContent.includes('New authority'), 'Library did not load');
  await click('New authority');
  await act(() => root.querySelector('button[aria-label="EVM transaction"]').click());
  await click('Open editor');

  assert.match(root.textContent, /Enter an authority name/);

  for (const invalid of ['Send transaction', 'send--transaction', 'send-transaction/', 'x'.repeat(256)]) {
    await input('Authority name', invalid);
    await click('Open editor');

    assert.equal(field('Authority name').getAttribute('aria-invalid'), 'true');
    assert.equal(root.querySelector('textarea.edict-editor-input'), null);
  }

  await input('Authority name', 'send-transaction');

  assert.equal(field('Authority name').getAttribute('aria-invalid'), null);

  await click('Intent types');
  await act(() => root.querySelector('button[aria-label="Bitcoin transaction"]').click());

  assert.equal(field('Authority name').value, 'send-transaction');
  assert.deepEqual(writes, []);

  await click('Open editor');

  const source = view().value;

  assert.match(source, /^language "edict-v1"\n\nauthority "send-transaction"/);
  assert.equal(parseEdict(source).document.intent, 'bitcoin.transaction');
});

test('registered approver aliases follow display names, avoid collisions and preserve a manual override', async () => {
  const liza = 'person-a@sha256:' + 'a'.repeat(64),
    protocol = 'machine-b@sha256:' + 'b'.repeat(64);
  const hub = {
    example: true,
    async request() {
      return {
        body: {
          items: [
            { id: 'person-a', ref: liza, metadata: { displayName: 'Liza' } },
            { id: 'machine-b', ref: protocol, metadata: { displayName: 'LIve Protocol Test' } }
          ],
          nextCursor: null
        }
      };
    }
  };

  await act(() =>
    mount(
      h(
        RuntimeAccessContext.Provider,
        { value: FULL_ACCESS },
        h(EdictApproverFields, { hub, usedNames: ['liza'], onApply: noop, onCancel: noop })
      ),
      root
    )
  );
  await until(() => !field('Choose approver', 'select').disabled, 'Registry did not load');
  await select('Choose approver', liza);

  assert.equal(field('Name in policy').value, 'liza2');
  assert.equal(field('Approver identity').value, 'person-a');

  await select('Choose approver', protocol);

  assert.equal(field('Name in policy').value, 'liveProtocolTest');
  assert.equal(field('Approver identity').value, 'machine-b');

  await input('Name in policy', 'liza');

  assert.equal(button('Apply approver').disabled, true);

  await input('Name in policy', 'reviewer');
  await select('Choose approver', liza);

  assert.equal(field('Name in policy').value, 'reviewer');
  assert.equal(field('Approver identity').value, 'person-a');
});

test('display name fields reject punctuation and clear their error when corrected', async () => {
  function NameHarness() {
    const [value, setValue] = useState('');

    return h('form', {}, h(ApproverNameField, { label: 'Person’s name', value, onChange: setValue }));
  }

  await act(() => mount(h(NameHarness), root));

  assert.equal(field('Person’s name').maxLength, 64);

  await input('Person’s name', 'Liza (Admin)');
  await act(() => root.querySelector('form').reportValidity());

  assert.equal(field('Person’s name').getAttribute('aria-invalid'), 'true');

  await input('Person’s name', 'Liza');

  assert.equal(field('Person’s name').getAttribute('aria-invalid'), null);
  assert.equal(root.querySelector('form').checkValidity(), true);
});

test('passkey summary is absent without a registered passkey and appears when one exists', async () => {
  for (const items of [[], [{ metadata: { displayName: 'Liza' } }]]) {
    let fetched = false;
    const hub = {
      example: false,
      async request() {
        fetched = true;

        return { body: { items } };
      }
    };

    await act(() => mount(h(PasskeySetup, { hub, onOperation: noop }), root));
    await until(() => fetched, 'Passkeys were not requested');

    if (items.length) {
      await until(() => root.textContent.includes('Your passkey'), 'Registered passkey was not shown');

      assert.match(root.textContent, /Liza/);
    } else {
      assert.equal(root.querySelector('.passkey-setup'), null);
      assert.equal(root.textContent.trim(), '');
    }

    assert.doesNotMatch(root.textContent, /Approvals with a passkey|An administrator adds/);

    await act(() => mount(null, root));
  }
});

test('the code editor keeps the dotted boundary when focus leaves it', async () => {
  await act(() => mount(h(WriteHarness, { initial: createEdict() }), root));

  const frame = root.querySelector('.edict-text-editor');

  await act(() => view().focus());

  const focused = getComputedStyle(frame).outline;

  assert.match(focused, /dotted/);

  await act(() =>
    root.querySelector('[aria-label="Insert declaration"]').parentElement.querySelector('button').focus()
  );

  assert.equal(frame.contains(document.activeElement), false);
  assert.equal(getComputedStyle(frame).outline, focused);
});

test('registered approver search reads every page and fills the complete pinned reference and identity', async () => {
  const personRef = 'alice@sha256:' + 'b'.repeat(64);
  const paths = [];
  const hub = {
    example: true,
    async request(path) {
      paths.push(path);

      return {
        body: path.includes('cursor=second')
          ? {
              items: [
                {
                  id: 'alice',
                  ref: personRef,
                  metadata: { displayName: 'Alice Treasury' },
                  credential: { type: 'WEBAUTHN' }
                }
              ],
              nextCursor: null
            }
          : {
              items: [{ id: 'reviewer', ref: reviewerRef, credential: { type: 'SIGNATURE', algorithm: 'ED25519' } }],
              nextCursor: 'second'
            }
      };
    }
  };
  let applied;

  await act(() =>
    mount(
      h(
        RuntimeAccessContext.Provider,
        { value: FULL_ACCESS },
        h(EdictApproverFields, {
          hub,
          onApply(value) {
            applied = value;
          },
          onCancel: noop
        })
      ),
      root
    )
  );
  await until(() => !field('Choose approver', 'select').disabled, 'Registry did not load');

  assert.deepEqual(paths, ['/v1/approvers?limit=100', '/v1/approvers?limit=100&cursor=second']);
  assert.equal(
    [...root.querySelectorAll('label')].some((label) => label.firstChild?.textContent.trim() === 'Registry reference'),
    false
  );

  await act(() => field('Choose approver', 'select').parentElement.querySelector('button').click());

  const search = document.querySelector('input[aria-label="Search choose approver"]');

  assert.ok(search);

  await act(() => {
    search.value = 'Alice';
    search.dispatchEvent(new Event('input', { bubbles: true }));
  });

  const options = [...document.querySelectorAll('[role="option"]')];

  assert.equal(options.length, 1);
  assert.match(options[0].textContent, /Alice Treasury.*Passkey/);

  await act(() => options[0].click());

  assert.equal(field('Name in policy').value, 'aliceTreasury');
  assert.equal(field('Approver identity').value, 'alice');
  assert.ok(root.textContent.includes(personRef));

  await click('Apply approver');

  assert.ok(applied.includes('ref = "' + personRef + '"'));
  assert.ok(applied.includes('id = "alice"'));
});

test('without registry permission the approver form uses manual entry and never requests the list', async () => {
  let calls = 0,
    applied;
  const hub = {
    example: true,
    request() {
      calls++;

      throw new Error('Unauthorized registry request');
    }
  };
  const access = { ...FULL_ACCESS, actions: { ...FULL_ACCESS.actions, readApprovers: false } };

  await act(() =>
    mount(
      h(
        RuntimeAccessContext.Provider,
        { value: access },
        h(EdictApproverFields, {
          hub,
          onApply(value) {
            applied = value;
          },
          onCancel: noop
        })
      ),
      root
    )
  );

  assert.equal(calls, 0);
  assert.equal(root.querySelector('a[href="/approvers"]'), null);
  assert.equal(root.textContent.includes('Choose approver'), false);

  await input('Registry reference', 'reviewer');
  await input('Name in policy', 'reviewer');

  assert.equal(button('Apply approver').disabled, true);

  await input('Registry reference', reviewerRef);

  assert.equal(button('Apply approver').disabled, false);

  await click('Apply approver');

  assert.ok(applied.includes(reviewerRef));
  assert.equal(calls, 0);
});

test('registry loading and failure retain unfinished fields and offer a retry', async () => {
  let resolve,
    calls = 0;
  const hub = {
    example: true,
    request() {
      calls++;

      if (calls === 1)
        return new Promise((done) => {
          resolve = done;
        });

      return registryHub.request();
    }
  };

  await act(() =>
    mount(
      h(
        RuntimeAccessContext.Provider,
        { value: FULL_ACCESS },
        h(EdictApproverFields, { hub, onApply: noop, onCancel: noop })
      ),
      root
    )
  );

  assert.equal(field('Choose approver', 'select').disabled, true);

  await input('Name in policy', 'pending_name');
  await act(async () => resolve({ body: { items: null } }));
  await until(() => !field('Choose approver', 'select').disabled, 'Failed registry request did not settle');

  assert.match(root.textContent, /Approvers could not be loaded/);
  assert.equal(field('Name in policy').value, 'pending_name');

  await click('Refresh list');
  await until(() => !field('Choose approver', 'select').disabled, 'Retry did not finish');
  await select('Choose approver', reviewerRef);

  assert.equal(field('Name in policy').value, 'pending_name');
  assert.equal(field('Approver identity').value, 'reviewer');
});

test('Insert adds an approver through the registry without leaving Write or losing editor history', async () => {
  const initial = EDICT_TEMPLATES[0].source;
  const access = FULL_ACCESS;
  let pending = false;

  await act(() =>
    mount(
      h(
        RuntimeAccessContext.Provider,
        { value: access },
        h(WriteHarness, {
          initial,
          hub: registryHub,
          onPendingChange(value) {
            pending = value;
          }
        })
      ),
      root
    )
  );

  const editor = view(),
    content = root.querySelector('textarea.edict-editor-input');
  const insert = root.querySelector('select[aria-label="Insert declaration"]');

  assert.ok(insert.querySelector('option[value="approver"]'));

  await act(() => {
    insert.value = 'approver';
    insert.dispatchEvent(new Event('change', { bubbles: true }));
  });

  assert.ok(root.querySelector('.edict-approver-pane'));
  assert.equal(view(), editor);

  await until(() => !field('Choose approver', 'select').disabled, 'Registry did not load');
  await select('Choose approver', reviewerRef);

  assert.equal(pending, true);

  await click('Apply approver');

  assert.equal(root.querySelector('.edict-approver-pane'), null);
  assert.equal(root.querySelector('textarea.edict-editor-input'), content);
  assert.equal(pending, false);

  const result = parseEdict(writeSource);

  assert.deepEqual(result.issues, []);

  const approver = result.document.declarations.find((item) => item.kind === 'approverDeclaration');

  assert.equal(approver.name, 'reviewTeam');
  assert.ok(approver.node.text.includes(reviewerRef));
  assert.ok(approver.to < result.document.policy.from);
  assert.deepEqual(
    result.document.rules.map((rule) => rule.node.text),
    parseEdict(initial).document.rules.map((rule) => rule.node.text)
  );

  await act(() => assert.equal(undo(editor), true));

  assert.equal(writeSource, initial);
});

test('choosing an Insert rule returns focus to its condition so typing replaces the placeholder', async () => {
  await act(() => mount(h(WriteHarness, { initial: createEdict() }), root));
  await act(() => root.querySelector('[role="combobox"][aria-label="Insert declaration"]').click());

  const option = [...document.querySelectorAll('[role="option"]')].find(
    (item) => item.textContent.trim() === 'Allow rule'
  );

  assert.ok(option);

  await act(() => option.click());

  assert.equal(document.activeElement, root.querySelector('textarea.edict-editor-input'));

  const range = { from: view().selectionStart, to: view().selectionEnd };

  assert.equal(view().value.slice(range.from, range.to), 'false');

  await act(() => edit(view(), { changes: { from: view().selectionStart, to: view().selectionEnd, insert: 'true' } }));

  assert.match(writeSource, /allow "[^"]+" when \{\s+true/);
});

const capabilities = {
  read: true,
  write: true,
  publish: true,
  registryConfigured: true,
  maxSourceBytes: 1024 * 1024,
  authorityTypes: EDICT_INTENTS.map((type) => type.id)
};

function editorProps(hub, initial = createEdict()) {
  return {
    hub,
    initial: { source: initial, format: 'EDICT' },
    capabilities,
    help: null,
    onBack: noop,
    onSaved: noop,
    onHistory: noop,
    onConnect: noop
  };
}

test('Write highlights malformed TRON contract addresses and blocks Save and Publish until corrected', async () => {
  const initial = EDICT_TEMPLATES.find((item) => item.id === 'tron-contract').source;

  await act(() =>
    mount(
      h(RuntimeAccessContext.Provider, { value: FULL_ACCESS }, h(PolicyEditor, editorProps(new ExampleHub(), initial))),
      root
    )
  );

  const editor = view();
  const address = 'TD5gsCwxykWsLN9aPrq2TAfNjByuZKYp4E';
  const from = editor.value.indexOf(address);

  assert.ok(from > 0);

  await act(() => edit(editor, { changes: { from, to: from + address.length, insert: 'random-contract' } }));
  await until(
    () => root.querySelector('[aria-label="Policy problems"]').textContent.includes('error'),
    'TRON address was not diagnosed locally'
  );

  assert.equal(button('Save draft').disabled, true);
  assert.equal(button('Publish').disabled, true);

  await act(() => root.querySelector('[aria-label="Policy problems"]').click());

  assert.match(root.querySelector('.edict-source-problems').textContent, /TRON Base58Check/);

  await act(() => edit(editor, { changes: { from, to: from + 'random-contract'.length, insert: address } }));
  await until(() => !button('Save draft').disabled, 'Corrected TRON address did not unlock Save');

  assert.doesNotMatch(root.querySelector('.edict-source-problems').textContent, /TRON Base58Check/);
  assert.equal(view(), editor);
});

test('Write and Understand retain the editor, cursor, undo history and unfinished approver fields', async () => {
  const demo = new ExampleHub();
  const hub = {
    example: true,
    request(path, options) {
      return path.startsWith('/v1/approvers') ? registryHub.request(path, options) : demo.request(path, options);
    }
  };
  const initial = EDICT_TEMPLATES[0].source;

  await act(() =>
    mount(h(RuntimeAccessContext.Provider, { value: FULL_ACCESS }, h(PolicyEditor, editorProps(hub, initial))), root)
  );

  const editor = view(),
    content = root.querySelector('textarea.edict-editor-input');
  const insert = '\n// Treasury limit\n';

  await act(() =>
    edit(editor, {
      changes: { from: initial.length, insert },
      selection: { anchor: initial.length + insert.length },
      userEvent: 'input.type'
    })
  );
  await until(() => !root.querySelector('select[aria-label="Insert declaration"]').disabled, 'Analysis did not settle');
  await act(() => {
    const menu = root.querySelector('select[aria-label="Insert declaration"]');

    menu.value = 'approver';
    menu.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await input('Name in policy', 'treasury');
  await click('Understand');

  assert.equal(root.querySelector('textarea.edict-editor-input'), content);
  assert.equal(shown(content), false);
  assert.match(root.textContent, /Apply or cancel the unfinished approver in Write/);
  assert.equal(button('Save draft').disabled, true);
  assert.equal(button('Publish').disabled, true);

  await click('Write');

  assert.equal(field('Name in policy').value, 'treasury');
  assert.equal(view(), editor);
  assert.equal(editor.selectionEnd, initial.length + insert.length);
  assert.equal(editor.value, initial + insert);

  await click('Cancel');
  await act(() => assert.equal(undo(editor), true));

  assert.equal(editor.value, initial);
});

test('Publish saves the current source from Understand while incomplete source remains repairable', async () => {
  const hub = new ExampleHub(),
    writes = [];
  const observed = {
    example: true,
    request(path, options) {
      if (options?.method) writes.push({ path, ...options });

      return hub.request(path, options);
    }
  };

  await act(() =>
    mount(h(RuntimeAccessContext.Provider, { value: FULL_ACCESS }, h(PolicyEditor, editorProps(observed))), root)
  );

  const editor = view(),
    initial = editor.value;
  const at = initial.indexOf('default deny');

  await act(() =>
    edit(editor, {
      changes: { from: at, to: at + 'default deny'.length, insert: 'allow if (' },
      userEvent: 'input.type'
    })
  );
  await until(
    () => root.querySelector('[aria-label="Policy problems"]').textContent.includes('error'),
    'Invalid source was not diagnosed'
  );
  await click('Understand');

  assert.equal(button('Save draft').disabled, true);
  assert.equal(button('Publish').disabled, true);
  assert.equal(
    writes.some((item) => item.path.startsWith('/v1/policies/draft')),
    false
  );

  await click('Write');

  assert.equal(view(), editor);

  await act(() => assert.equal(undo(editor), true));
  await until(() => !button('Save draft').disabled, 'Valid source did not unlock Save');
  await click('Understand');

  assert.equal(button('Publish').disabled, false);

  await click('Publish');
  await until(() => root.textContent.includes('Version 1 published'), 'Publication did not finish');

  const saved = writes.filter((item) => item.path.startsWith('/v1/policies/draft'));

  assert.equal(saved.length, 1);
  assert.equal(saved[0].body.source, initial);
  assert.equal(saved[0].body.revision, 0);
  assert.equal(shown(root.querySelector('textarea.edict-editor-input')), false);
  assert.equal(writes.filter((item) => item.path.startsWith('/v1/policies/publish')).length, 1);
  assert.ok(
    writes.findIndex((item) => item.path.startsWith('/v1/policies/draft')) <
      writes.findIndex((item) => item.path.startsWith('/v1/policies/publish'))
  );
  assert.equal(root.querySelector('[aria-label="Authority steps"]'), null);
});

test('Understand reads the intent from Write and has no type selector or publication panel', async () => {
  const hub = new ExampleHub();

  await act(() =>
    mount(h(RuntimeAccessContext.Provider, { value: FULL_ACCESS }, h(PolicyEditor, editorProps(hub))), root)
  );

  const editor = view(),
    source = editor.value;
  const at = source.indexOf('"custom"');

  await act(() =>
    edit(editor, { changes: { from: at, to: at + '"custom"'.length, insert: '"evm.2612"' }, userEvent: 'input.type' })
  );
  await until(
    () => root.querySelector('select[aria-label="Intent type"]').value === 'evm.2612',
    'Source intent did not reach the selector'
  );
  await click('Understand');

  assert.equal(root.querySelector('select[aria-label="Intent type"]'), null);
  assert.equal(root.querySelector('.policy-publish-step'), null);
  assert.equal(root.querySelector('.edict-evaluation-note'), null);
  assert.equal(button('Publish').closest('header'), root.querySelector('.page-head'));

  await click('Write');

  assert.equal(root.querySelector('select[aria-label="Intent type"]').value, 'evm.2612');
  assert.equal(view(), editor);
});

test('an explicit initial Understand view renders the native reader while retaining its writer', async () => {
  await act(() =>
    mount(
      h(
        RuntimeAccessContext.Provider,
        { value: FULL_ACCESS },
        h(PolicyEditor, { ...editorProps(new ExampleHub()), initialView: 'read' })
      ),
      root
    )
  );

  assert.equal(button('Understand').getAttribute('aria-pressed'), 'true');
  assert.equal(root.querySelector('select[aria-label="Intent type"]'), null);
  assert.ok(root.querySelector('.edict-reader'));
  assert.equal(shown(root.querySelector('textarea.edict-editor-input')), false);

  await click('Write');

  assert.equal(shown(root.querySelector('textarea.edict-editor-input')), true);
  assert.ok(root.querySelector('select[aria-label="Intent type"]'));
});

test('Publish in Write keeps one save and publication in flight and uses the saved revision', async () => {
  const demo = new ExampleHub(),
    writes = [];
  let finish;
  const gate = new Promise((resolve) => {
    finish = resolve;
  });
  const hub = {
    example: true,
    async request(path, options) {
      if (options?.method) writes.push({ path, ...options });
      if (path.startsWith('/v1/policies/draft') && options?.method === 'PUT') await gate;

      return demo.request(path, options);
    }
  };

  await act(() =>
    mount(h(RuntimeAccessContext.Provider, { value: FULL_ACCESS }, h(PolicyEditor, editorProps(hub))), root)
  );

  const publish = button('Publish');

  await act(() => {
    publish.click();
    publish.click();
  });
  await until(() => writes.some((item) => item.path.startsWith('/v1/policies/draft')), 'Save did not reach the server');

  assert.equal(root.querySelector('textarea.edict-editor-input').readOnly, true);
  assert.equal(writes.filter((item) => item.path.startsWith('/v1/policies/draft')).length, 1);
  assert.equal(writes.filter((item) => item.path.startsWith('/v1/policies/publish')).length, 0);

  await act(async () => finish());
  await until(() => root.textContent.includes('Version 1 published'), 'Publication did not finish');

  const published = writes.filter((item) => item.path.startsWith('/v1/policies/publish'));

  assert.equal(published.length, 1);
  assert.equal(published[0].body.revision, 1);
});

test('a failed save or compilation never publishes an earlier revision or loses the current source', async () => {
  for (const failure of ['compile', 'conflict']) {
    const demo = new ExampleHub(),
      writes = [];
    const source = createEdict();
    const stored = (
      await demo.request('/v1/policies/draft?id=new-authority', {
        method: 'PUT',
        body: { source, format: 'EDICT', revision: 0 }
      })
    ).body;
    const hub = {
      example: true,
      async request(path, options) {
        if (options?.method) writes.push({ path, ...options });

        if (failure === 'compile' && path === '/v1/policies/validate')
          return {
            body: {
              valid: false,
              authority: null,
              rootVariables: [],
              errors: [{ stage: 'type', message: 'Invalid condition.', line: 10 }],
              warnings: []
            }
          };
        if (failure === 'conflict' && path.startsWith('/v1/policies/draft') && options?.method === 'PUT')
          throw new ApiError('The draft has changed.', 409, 'REVISION_CONFLICT');

        return demo.request(path, options);
      }
    };

    await act(() =>
      mount(
        h(
          RuntimeAccessContext.Provider,
          { value: FULL_ACCESS },
          h(PolicyEditor, { ...editorProps(hub), initial: stored, editing: true })
        ),
        root
      )
    );

    const editor = view(),
      next = source + '\n// Unsaved edits\n';

    await act(() =>
      edit(editor, { changes: { from: source.length, insert: next.slice(source.length) }, userEvent: 'input.type' })
    );
    await until(() => !button('Publish').disabled, 'Edited draft did not settle');
    await click('Publish');
    await until(
      () =>
        failure === 'compile'
          ? root.querySelector('[aria-label="Policy problems"]').textContent.includes('error')
          : root.textContent.includes('The draft has changed.'),
      `${failure} failure was not shown`
    );

    if (failure === 'compile') {
      await act(() => root.querySelector('[aria-label="Policy problems"]').click());

      assert.ok(root.textContent.includes('Invalid condition.'));
    }

    assert.equal(writes.filter((item) => item.path.startsWith('/v1/policies/publish')).length, 0);
    assert.equal(editor.value, next);
    assert.equal(root.querySelector('textarea.edict-editor-input').readOnly, false);
    assert.equal((await demo.request('/v1/policies/draft?id=new-authority')).body.revision, 1);

    await act(() => mount(null, root));
  }
});

test('clean saved drafts publish without another save', async () => {
  const demo = new ExampleHub(),
    writes = [];
  const stored = (
    await demo.request('/v1/policies/draft?id=new-authority', {
      method: 'PUT',
      body: { source: createEdict(), format: 'EDICT', revision: 0 }
    })
  ).body;
  const hub = {
    example: true,
    request(path, options) {
      if (options?.method) writes.push({ path, ...options });

      return demo.request(path, options);
    }
  };

  await act(() =>
    mount(
      h(
        RuntimeAccessContext.Provider,
        { value: FULL_ACCESS },
        h(PolicyEditor, { ...editorProps(hub), initial: stored, editing: true })
      ),
      root
    )
  );
  await until(() => !button('Publish').disabled, 'Draft context did not load');
  await click('Publish');
  await until(() => root.textContent.includes('Version 1 published'), 'Publication did not finish');

  assert.equal(writes.filter((item) => item.path.startsWith('/v1/policies/draft')).length, 0);
  assert.equal(writes.find((item) => item.path.startsWith('/v1/policies/publish')).body.revision, 1);
});

test('changing the intent in Write restores that intent’s draft without leaving the editor', async () => {
  const hub = new ExampleHub(),
    initial = createEdict('custom');

  await act(() =>
    mount(h(RuntimeAccessContext.Provider, { value: FULL_ACCESS }, h(PolicyEditor, editorProps(hub, initial))), root)
  );

  const editor = view(),
    insert = '\n// Custom approval rules\n';

  await act(() => edit(editor, { changes: { from: initial.length, insert }, userEvent: 'input.type' }));

  const intent = root.querySelector('select[aria-label="Intent type"]');

  await until(() => !intent.disabled, 'Analysis did not settle');
  await act(() => {
    intent.value = 'evm.2612';
    intent.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await until(() => !intent.disabled, 'Intent did not change');

  assert.equal(parseEdict(editor.value).document.intent, 'evm.2612');

  await act(() => {
    intent.value = 'custom';
    intent.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await until(() => !intent.disabled, 'Custom intent did not return');

  assert.equal(editor.value, initial + insert);
  assert.equal(view(), editor);
});

test('IME composition keeps native key handling and does not commit a completion or exit full screen', async () => {
  const initial = EDICT_TEMPLATES[0].source;

  await act(() => mount(h(WriteHarness, { initial }), root));
  await act(() => root.querySelector('[aria-label="Expand writer"]').click());

  const editor = view(),
    at = initial.indexOf('"') + 1;

  await act(() => edit(editor, { selection: { anchor: at } }));
  await act(() => editor.dispatchEvent(new Event('compositionstart', { bubbles: true })));

  for (const key of ['Enter', 'Tab', 'Escape', 'z']) {
    const event = new KeyboardEvent('keydown', { key, isComposing: true, bubbles: true, cancelable: true });

    await act(() => editor.dispatchEvent(event));

    assert.equal(event.defaultPrevented, false, key);
  }

  const nativeUndo = new dom.window.InputEvent('beforeinput', {
    inputType: 'historyUndo',
    isComposing: true,
    bubbles: true,
    cancelable: true
  });

  await act(() => editor.dispatchEvent(nativeUndo));

  assert.equal(nativeUndo.defaultPrevented, false);

  await act(() => edit(editor, { changes: { from: at, insert: '日本語🐈' } }));

  assert.equal(writeSource, initial.slice(0, at) + '日本語🐈' + initial.slice(at));
  assert.equal(completionStatus(), null);
  assert.ok(root.querySelector('[role="dialog"]'));

  await act(() => editor.dispatchEvent(new Event('compositionend', { bubbles: true })));
});

test('one IME composition is one undoable edit rather than intermediate phonetic text', async () => {
  const initial = EDICT_TEMPLATES[0].source;

  await act(() => mount(h(WriteHarness, { initial }), root));

  const editor = view(),
    at = initial.indexOf('"') + 1;

  await act(() => edit(editor, { selection: { anchor: at } }));
  await act(() => editor.dispatchEvent(new Event('compositionstart', { bubbles: true })));

  let previous = '';

  for (const text of ['n', 'ni', '你']) {
    await act(() => edit(editor, { changes: { from: at, to: at + previous.length, insert: text } }));

    previous = text;
  }

  await act(() => editor.dispatchEvent(new Event('compositionend', { bubbles: true })));

  assert.equal(writeSource, initial.slice(0, at) + '你' + initial.slice(at));

  await act(() => undo(editor));

  assert.equal(writeSource, initial);

  const redo = new KeyboardEvent('keydown', {
    key: 'z',
    shiftKey: true,
    ctrlKey: true,
    bubbles: true,
    cancelable: true
  });

  await act(() => editor.dispatchEvent(redo));

  assert.equal(writeSource, initial.slice(0, at) + '你' + initial.slice(at));
});

test('IME history also groups the final input when compositionend arrives before it', async () => {
  const initial = EDICT_TEMPLATES[0].source;

  await act(() => mount(h(WriteHarness, { initial }), root));

  const editor = view(),
    at = initial.indexOf('"') + 1;

  await act(() => edit(editor, { selection: { anchor: at } }));
  await act(() => editor.dispatchEvent(new Event('compositionstart', { bubbles: true })));
  await act(() => edit(editor, { changes: { from: at, insert: 'ni' } }));
  await act(() => editor.dispatchEvent(new Event('compositionend', { bubbles: true })));
  await act(() => {
    editor.value = initial.slice(0, at) + '你' + initial.slice(at);
    editor.setSelectionRange(at + 1, at + 1);
    editor.dispatchEvent(
      new dom.window.InputEvent('input', { inputType: 'insertFromComposition', data: '你', bubbles: true })
    );
  });

  assert.equal(writeSource, initial.slice(0, at) + '你' + initial.slice(at));

  await act(() => undo(editor));

  assert.equal(writeSource, initial);
});

test('automatic checksum-address normalization remains one undoable paste', async () => {
  const initial = EDICT_TEMPLATES.find((template) => template.id === 'evm-transfer').source;

  await act(() => mount(h(WriteHarness, { initial, normalize: true }), root));

  const editor = view(),
    old = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
  const at = initial.indexOf(old),
    address = '0x52908400098527886E0F7030069857D2E4169EE7';

  assert.ok(at >= 0);

  await act(() => edit(editor, { selection: { anchor: at, head: at + old.length } }));

  const paste = new Event('paste', { bubbles: true, cancelable: true });

  Object.defineProperty(paste, 'clipboardData', { value: { getData: () => address } });

  await act(() => editor.dispatchEvent(paste));

  assert.ok(writeSource.includes(address.toLowerCase()));

  await act(() => undo(editor));

  assert.equal(writeSource, initial);
});

test('native paste aligns one undoable edit while preserving every exact numeric digit', async () => {
  const initial = 'authority "new" {\n    policy "rules" {\n    }\n}';

  await act(() => mount(h(WriteHarness, { initial }), root));

  const editor = view(),
    at = initial.indexOf('    }');

  await act(() => edit(editor, { selection: { anchor: at } }));

  const paste = new Event('paste', { bubbles: true, cancelable: true });

  Object.defineProperty(paste, 'clipboardData', {
    value: { getData: () => 'allow when {\nrequest.amount < 100.00000000000000000001\n}\n' }
  });

  await act(() => editor.dispatchEvent(paste));

  assert.equal(paste.defaultPrevented, true);
  assert.match(writeSource, /        allow when \{\n            request.amount < 100\.00000000000000000001\n        }/);

  await act(() => undo(editor));

  assert.equal(writeSource, initial);

  const redo = new KeyboardEvent('keydown', {
    key: 'z',
    shiftKey: true,
    ctrlKey: true,
    bubbles: true,
    cancelable: true
  });

  await act(() => editor.dispatchEvent(redo));

  assert.ok(writeSource.includes('100.00000000000000000001'));
});

test('source search selects matches inside the same editor without scrolling the page', async () => {
  const initial = EDICT_TEMPLATES[0].source;

  await act(() => mount(h(WriteHarness, { initial }), root));

  const editor = view();
  let pageScrolls = 0;
  const originalScroll = window.scrollTo;

  window.scrollTo = () => pageScrolls++;

  try {
    await act(() =>
      editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true }))
    );

    const search = root.querySelector('[aria-label="Find in source"]');

    assert.equal(document.activeElement, search);

    await act(() => {
      search.value = 'request.amount';
      search.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(() =>
      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    );

    assert.equal(editor.value.slice(editor.selectionStart, editor.selectionEnd), 'request.amount');
    assert.equal(pageScrolls, 0);
    assert.equal(view(), editor);
  } finally {
    window.scrollTo = originalScroll;
  }
});

test('folding changes only the viewport and an input without beforeinput cannot remove hidden source', async () => {
  const initial = EDICT_TEMPLATES[0].source;

  await act(() => mount(h(WriteHarness, { initial }), root));

  const editor = view(),
    fold = root.querySelector('[aria-label^="Fold block"]');

  assert.ok(fold);

  await act(() => fold.click());

  assert.ok(editor.value.includes('…'));
  assert.equal(writeSource, initial);

  await act(() => {
    editor.value += 'x';
    editor.dispatchEvent(new Event('input', { bubbles: true }));
  });

  assert.equal(editor.value, initial);
  assert.equal(writeSource, initial);
});

test('folded blocks stay inline and expand from their placeholder without changing source or losing editor focus', async () => {
  const initial = EDICT_TEMPLATES[0].source;

  await act(() => mount(h(WriteHarness, { initial }), root));

  const editor = view(),
    line = initial.slice(0, initial.indexOf('input request')).split('\n').length;

  await act(() => {
    editor.focus();
    root.querySelector(`[aria-label="Fold block at line ${line}"]`).click();
  });

  assert.ok(editor.value.includes('input request {…}'));
  assert.equal(
    root.querySelector(`[aria-label="Expand block at line ${line}"]`).getAttribute('aria-expanded'),
    'false'
  );

  const placeholder = root.querySelector('.edict-fold-placeholder');

  assert.equal(placeholder.closest('.edict-overlay-line').textContent.trim(), 'input request {…}');
  assert.equal(placeholder.tabIndex, -1);
  assert.equal(getComputedStyle(placeholder).pointerEvents, 'auto');

  await act(() => placeholder.click());

  assert.equal(editor.value, initial);
  assert.equal(writeSource, initial);
  assert.equal(document.activeElement, editor);
  assert.equal(root.querySelector(`[aria-label="Fold block at line ${line}"]`).getAttribute('aria-expanded'), 'true');
  assert.equal(root.querySelector('.edict-fold-placeholder'), null);
});

test('copy and cut include folded source and a cut is one undoable edit', async () => {
  const initial = EDICT_TEMPLATES[0].source;

  await act(() => mount(h(WriteHarness, { initial }), root));

  const editor = view();

  await act(() => root.querySelector('[aria-label^="Fold block"]').click());
  await act(() => edit(editor, { selection: { anchor: 0, head: editor.value.length } }));

  let copied;

  const clipboard = (type) => {
    const event = new Event(type, { bubbles: true, cancelable: true });

    Object.defineProperty(event, 'clipboardData', {
      value: {
        setData(format, text) {
          assert.equal(format, 'text/plain');

          copied = text;
        }
      }
    });

    return event;
  };

  await act(() => editor.dispatchEvent(clipboard('copy')));

  assert.equal(copied, initial);
  assert.equal(writeSource, initial);

  await act(() => editor.dispatchEvent(clipboard('cut')));

  assert.equal(copied, initial);
  assert.equal(writeSource, '');

  await act(() => undo(editor));

  assert.equal(writeSource, initial);
  assert.equal(editor.selectionStart, 0);
  assert.equal(editor.selectionEnd, initial.length);
});

test('read-only folded cut copies every source byte without changing the policy', async () => {
  const initial = EDICT_TEMPLATES[0].source;
  let changed = false,
    copied;

  await act(() =>
    mount(
      h(EdictSourceEditor, {
        source: initial,
        issues: [],
        readOnly: true,
        onChange() {
          changed = true;
        }
      }),
      root
    )
  );

  const editor = view();

  await act(() => root.querySelector('[aria-label^="Fold block"]').click());
  await act(() => edit(editor, { selection: { anchor: 0, head: editor.value.length } }));

  const event = new Event('cut', { bubbles: true, cancelable: true });

  Object.defineProperty(event, 'clipboardData', {
    value: {
      setData(_format, value) {
        copied = value;
      }
    }
  });

  await act(() => editor.dispatchEvent(event));

  assert.equal(copied, initial);
  assert.equal(changed, false);
  assert.ok(editor.value.includes('…'));
});

test('editing after a folded block restores the full-source caret when undone', async () => {
  const initial = EDICT_TEMPLATES[0].source;

  await act(() => mount(h(WriteHarness, { initial }), root));

  const editor = view(),
    line = initial.slice(0, initial.indexOf('input request')).split('\n').length;

  await act(() => root.querySelector(`[aria-label="Fold block at line ${line}"]`).click());

  const at = editor.value.indexOf('request.amount');

  assert.ok(at >= 0);

  await act(() => edit(editor, { selection: { anchor: at } }));
  await act(() => key('Tab'));

  assert.equal(
    writeSource,
    initial.slice(0, initial.indexOf('request.amount')) + '    ' + initial.slice(initial.indexOf('request.amount'))
  );

  await act(() => undo(editor));

  assert.equal(writeSource, initial);
  assert.equal(editor.selectionStart, initial.indexOf('request.amount'));
  assert.equal(editor.selectionEnd, initial.indexOf('request.amount'));
});

test('read-only source never emits edits and a large document renders only bounded viewport rows', async () => {
  let changes = 0;
  const initial = ('// ' + 'x'.repeat(96) + '\n').repeat(10000);

  await act(() =>
    mount(
      h(EdictSourceEditor, {
        source: initial,
        issues: [],
        readOnly: true,
        onChange() {
          changes++;
        }
      }),
      root
    )
  );

  const editor = view();

  assert.equal(editor.readOnly, true);
  assert.ok(root.querySelectorAll('.edict-overlay-line').length <= 80);
  assert.ok(root.querySelectorAll('.edict-gutter-line').length <= 80);

  await act(() => {
    editor.value = 'changed';
    editor.dispatchEvent(new Event('input', { bubbles: true }));
  });

  assert.equal(editor.value, initial);
  assert.equal(changes, 0);

  await act(() => {
    editor.scrollTop = 5000;
    editor.scrollLeft = 120;
    editor.dispatchEvent(new Event('scroll'));
  });

  assert.equal(root.querySelector('.edict-editor-highlight').scrollTop, 5000);
  assert.equal(root.querySelector('.edict-editor-highlight').scrollLeft, 120);
  assert.equal(root.querySelector('.edict-editor-gutter').scrollTop, 5000);
  assert.ok(root.querySelectorAll('.edict-overlay-line').length <= 80);
});

test('the highlight layer escapes markup and uses the textarea font, line height and tab size', async () => {
  const initial = createEdict().replace('version = "1"', 'version = "<img src=x onerror=alert(1)>"');

  await act(() => mount(h(WriteHarness, { initial }), root));

  const editor = view(),
    pre = root.querySelector('.edict-editor-highlight pre');

  assert.equal(root.querySelector('.edict-editor-highlight img'), null);
  assert.ok(root.querySelector('.edict-editor-highlight').textContent.includes('<img src=x onerror=alert(1)>'));
  assert.equal(getComputedStyle(editor).fontFamily, getComputedStyle(pre).fontFamily);
  assert.equal(getComputedStyle(editor).lineHeight, getComputedStyle(pre).lineHeight);
  assert.equal(getComputedStyle(editor).tabSize, getComputedStyle(pre).tabSize);
  assert.ok(root.querySelector('.edict-indent-guides > span'));
});

test('Understand keeps the decision summary separate from reference and links external checks to source', async () => {
  const source = `language "edict-v1"
authority "quota-limit" {
    intent = "custom"
    version = "1"
    input request { amount: Integer }
    approver reviewer { type = "reference", id = "team-reviewer", ref = "reviewer@sha256:${'a'.repeat(64)}" }
    pdp quota {
        endpoint = "https://quota.example.com/v1"
        request reserve(amount: Integer)
    }
    policy "limit" {
        let total = request.amount * 2
        deny "Too large" if (total > 100)
        require reviewer if (not quota.reserve(total))
        allow if (total > 0 and quota.reserve(total))
    }
}`;
  const lines = [];
  await act(() => mount(h(EdictExplanation, { source, onSourceLine: (line) => lines.push(line) }), root));

  assert.doesNotMatch(root.textContent, /Block rules take priority|All matching approval requirements apply/);
  assert.match(root.textContent, /Blocked requests.*Required approvals.*Allowed requests/);
  assert.match(root.textContent, /Quota accepts reserve \(Total\)/);
  assert.match(root.textContent, /When no rule matches.*Deny the request/);
  assert.doesNotMatch(root.textContent, /Calculated for each request|Eligible approvers|Request fields/);

  const checks = root.querySelector('.edict-external');
  assert.match(checks.textContent, /https:\/\/quota.example.com\/v1/);
  assert.match(checks.textContent, /Reserveamount: Integer/);
  assert.match(checks.textContent, /times out or returns an invalid reply/);
  assert.equal(checks.querySelector('pre, textarea, details'), null);
  await act(() => checks.querySelector('button').click());
  assert.deepEqual(lines, [7]);

  await click('Reference');
  assert.match(root.textContent, /Request fields.*Amount.*Integer/);
  assert.match(root.textContent, /Eligible approvers.*team-reviewer.*Registered approver.*Registry reference/);
  assert.match(root.textContent, /Calculated for each request.*failed calculation stops the request.*Total/);
  assert.doesNotMatch(root.textContent, /When no rule matches|External checks/);
  await click('Rules');
  assert.ok(root.querySelector('.edict-external'));
});

test('Understand uses current registry names for pinned approvers in rules and reference', async () => {
  const reviewer = `reviewer@sha256:${'a'.repeat(64)}`;
  const missing = `other@sha256:${'b'.repeat(64)}`;
  const source = `language "edict-v1"
authority "named-review" {
    intent = "custom"
    version = "1"
    approver localReviewer { type = "reference", id = "reviewer", ref = "${reviewer}" }
    approver localOther { type = "reference", id = "other", ref = "${missing}" }
    policy "review" {
        require 1 of [localReviewer, localOther] if (true)
        default allow require localReviewer
    }
}`;
  const calls = [];
  const hub = {
    async request(path) {
      const ref = decodeURIComponent(path.slice('/v1/approvers/'.length));
      calls.push(ref);

      return { body: { ref: reviewer, id: 'reviewer', metadata: { displayName: 'Maria Silva' } } };
    }
  };

  await act(() => mount(h(RuntimeAccessContext.Provider, { value: FULL_ACCESS }, h(EdictExplanation, { source, hub })), root));
  await until(() => root.textContent.includes('Approval from 1 of: Maria Silva, other'), 'Registry names did not load');
  assert.match(root.textContent, /Approval from Maria Silva/);
  assert.doesNotMatch(root.textContent, /Local Reviewer|Local Other|localReviewer|localOther/);
  assert.deepEqual(calls.sort(), [missing, reviewer].sort());

  await click('Reference');
  assert.deepEqual([...root.querySelectorAll('.edict-reader-entry h3')].map((node) => node.textContent), ['Maria Silva', 'other']);

  const access = { ...FULL_ACCESS, actions: { ...FULL_ACCESS.actions, readApprovers: false } };
  await act(() => mount(h(RuntimeAccessContext.Provider, { value: access }, h(EdictExplanation, { source, hub })), root));
  assert.doesNotMatch(root.textContent, /Maria Silva/);
  assert.equal(calls.length, 2);
});

test('the legacy policy reader prefers the registry name to metadata saved in the policy', async () => {
  const source = `schemaVersion: verdict.authority/v1
id: approver-name-fixture
type: custom
version: '1'
config:
  fields:
    channel: { type: string }
policy:
  id: approver-name-fixture
  fallback: DENY
  approvers:
    alex:
      ref: alex@sha256:${'a'.repeat(64)}
      metadata: { displayName: Alex Morgan }
  allow:
    - id: permit-review
      where:
        - "channel == 'portal'"
      approvals:
        threshold: 1
        approvers: [alex]
`;
  const ref = `alex@sha256:${'a'.repeat(64)}`;
  const hub = {
    async request(path) {
      assert.equal(path, `/v1/approvers/${encodeURIComponent(ref)}`);

      return { body: { ref, id: 'alex', metadata: { displayName: 'Alex Rivera' } } };
    }
  };

  await act(() => mount(h(RuntimeAccessContext.Provider, { value: FULL_ACCESS }, h(PolicyExplanation, {
    source, format: 'YAML', hub
  })), root));
  await until(() => root.querySelector('.policy-reader-approval')?.textContent.includes('Alex Rivera'), 'Registry name did not load');
  assert.ok([...root.querySelectorAll('dt')].some((node) => node.textContent === 'Alex Rivera'));
  assert.doesNotMatch(root.textContent, /Alex Morgan/);
});

test('the writer inserts distinct external checks and selects the endpoint for editing', async () => {
  await act(() => mount(h(WriteHarness, { initial: EDICT_TEMPLATES[0].source }), root));

  async function insertCheck() {
    await until(() => !root.querySelector('select[aria-label="Insert declaration"]').disabled, 'Insert did not become available');
    await act(() => {
      const menu = root.querySelector('select[aria-label="Insert declaration"]');

      menu.value = 'pdp';
      menu.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  await insertCheck();
  assert.match(writeSource, /pdp quota \{\s+endpoint = "https:\/\/pdp.example.com"/);
  assert.equal(view().value.slice(view().selectionStart, view().selectionEnd), 'https://pdp.example.com');

  await insertCheck();
  assert.match(writeSource, /pdp quota2 \{/);
  assert.deepEqual(parseEdict(writeSource).issues, []);
});
