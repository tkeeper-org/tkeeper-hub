import test from 'node:test';
import assert from 'node:assert/strict';
import { FULL_ACCESS, render, visibleText } from './support/render.mjs';

const { KeyAuthorities, KeyDetail } = await import('../src/component/key/KeysPage.tsx');
const { AssignedAuthorityPage, AuthorityMetadata } = await import('../src/component/policy/AssignedAuthorityPage.tsx');
const { AuthorityDetailHead } = await import('../src/component/policy/AuthorityDetailHead.tsx');
const { PolicyExplanation } = await import('../src/component/policy/PolicyExplanation.tsx');
const { ErrorNotice } = await import('../src/component/common/Feedback.tsx');
const { JsonView } = await import('../src/component/common/JsonView.tsx');

const props = {
  keyId: 'treasury:signing',
  authorities: ['office-purchase', 'team/payment'],
  canOpen: true,
  canReadAssignment: true
};
const hub = {
  example: false,
  request() {
    assert.fail('A page must render before starting asynchronous requests.');
  }
};

function nodes(node) {
  if (!node || typeof node !== 'object') return [];

  return [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];
}

test('every assigned authority has its own key-scoped link and ordinary navigation does not intercept new tabs', () => {
  const html = render(KeyAuthorities, props);

  assert.match(html, /href="\/identity-keys\/treasury%3Asigning\/authorities\/office-purchase"/);
  assert.match(html, /href="\/identity-keys\/treasury%3Asigning\/authorities\/team%2Fpayment"/);

  const opened = [];
  const tree = KeyAuthorities({ ...props, onOpen: (...args) => opened.push(args) });
  const links = nodes(tree).filter((node) => node.type === 'a');

  links.forEach((link) => link.props.onClick({ button: 0, preventDefault() {} }));

  assert.deepEqual(
    opened,
    props.authorities.map((id) => [id, props.keyId])
  );

  for (const event of [
    { button: 1 },
    { button: 0, ctrlKey: true },
    { button: 0, metaKey: true },
    { button: 0, shiftKey: true },
    { button: 0, altKey: true }
  ])
    links[0].props.onClick({
      ...event,
      preventDefault() {
        assert.fail('Browser navigation must remain available.');
      }
    });

  assert.equal(opened.length, 2);
});

test('opening authority management requires authority access and pinned-rule navigation independently requires inventory', () => {
  assert.doesNotMatch(render(KeyAuthorities, { ...props, canOpen: false }), /<a\b/);

  const library = render(KeyAuthorities, { ...props, canReadAssignment: false });

  assert.match(library, /href="\/authorities\/team%2Fpayment"/);
  assert.doesNotMatch(library, /href="\/identity-keys/);

  const access = { ...FULL_ACCESS, pages: { ...FULL_ACCESS.pages, policies: false } };
  const key = render(
    KeyDetail,
    {
      hub,
      keyId: props.keyId,
      identity: { keyId: props.keyId, algorithm: 'ED25519', generation: 1, authorities: props.authorities },
      onBack() {},
      onAction() {},
      onOpenAuthority() {}
    },
    access
  );

  assert.doesNotMatch(key, /href="[^"]*authorities/);
});

test('Arbitrary signing explains its effect in place and never links to a nonexistent policy', () => {
  const html = render(KeyAuthorities, { ...props, authorities: ['arbitrary'] });

  assert.match(visibleText(html), /Arbitrary signing.*can sign any data.*does not support authority policies/);
  assert.doesNotMatch(html, /<a\b/);
});

test('a key and its assigned-authority page render useful headings immediately while requests remain pending', () => {
  const key = render(KeyDetail, { hub, keyId: props.keyId, onBack() {}, onAction() {} });

  assert.match(key, /<h1>treasury:signing<\/h1>/);
  assert.match(visibleText(key), /Public key|Loading|Authorities/);

  const html = render(AssignedAuthorityPage, { hub, keyId: props.keyId, authorityId: 'team/payment', onBack() {} });

  assert.match(html, /<h1><bdi>team\/payment<\/bdi><\/h1>/);
  assert.match(visibleText(html), /treasury:signing.*Loading/);
  assert.doesNotMatch(visibleText(html), /Save draft|Create new version|Publish version|Complete the policy/);
});

test('assigned authority metadata groups the named type and exact publication version', () => {
  for (const [type, label] of [
    ['custom', 'Custom'],
    ['bitcoin.transaction', 'Bitcoin Transaction'],
    ['evm.transaction', 'EVM Transaction'],
    ['ap2.mandate', 'Google AP2 Mandate'],
    ['unknown.type', 'unknown.type']
  ]) {
    const heading = render(AuthorityDetailHead, { id: 'purchase-rules', type });
    const html = render(AuthorityMetadata, { version: 'autumn-release', generation: 7 });

    assert.match(html, /<dl\b[^>]*class="authority-metadata"/);
    assert.equal(visibleText(heading), `${label} purchase-rules`);
    assert.equal(visibleText(html), 'Version autumn-release Key generation 7');
    assert.equal((html.match(/<dt>/g) ?? []).length, 2);
    assert.doesNotMatch(html, /Version label|Custom request/);
  }

  const html = render(AuthorityMetadata, { generation: 7, version: '<img src=x onerror=alert(1)>' });

  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img/);
});

test('attacker-controlled UI strings remain text in authority names, policy source, errors and JSON', () => {
  const payloads = [
    '<img src=x onerror="alert(document.cookie)">',
    '</textarea><script>alert(1)</script>',
    '<svg onload=alert(1)>',
    'javascript:alert(1)',
    '<a href="//evil.example">Sign in</a>'
  ];

  for (const payload of payloads) {
    const authorities = render(KeyAuthorities, { ...props, authorities: [payload] });
    const error = render(ErrorNotice, { error: new Error(payload) });
    const json = render(JsonView, { value: { payload } });
    const explanation = render(PolicyExplanation, {
      source: JSON.stringify({
        schemaVersion: 'verdict.authority/v1',
        type: 'custom',
        id: 'office',
        version: payload,
        config: { fields: {} },
        policy: { id: 'rules', fallback: 'DENY', allow: [{ id: 'check', where: [payload] }], deny: [] },
        metadata: { title: payload }
      }),
      format: 'JSON'
    });

    for (const html of [authorities, error, json, explanation])
      assert.doesNotMatch(
        html,
        /<(?:script|img|svg|a)\b[^>]*(?:onerror|onload|href="\/\/evil)|<script\b|href="javascript:/i
      );

    assert.doesNotMatch(authorities, /<a\b/);

    if (payload.includes('<'))
      for (const html of [authorities, error, json, explanation]) assert.ok(html.includes('&lt;'), html);
  }
});
