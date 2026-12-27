import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { FULL_ACCESS } from './support/render.mjs';
import { ApiError } from '../src/exception/ApiError.ts';
import { integrationDraft, integrations, integrationStatus, integrationUpdate } from '../src/util/integration.ts';

const { IntegrationsPage } = await import('../src/component/integration/IntegrationsPage.tsx');
const { ConfirmationHost } = await import('../src/component/common/ConfirmationHost.tsx');
const { RuntimeAccessContext } = await import('../src/util/useAccess.ts');

const dom = new JSDOM('<main></main>', { pretendToBeVisual: true, url: 'https://hub.example' });

for (const name of ['window', 'document', 'Event', 'CustomEvent', 'HTMLElement'])
  globalThis[name] = name === 'window' ? dom.window : dom.window[name];

globalThis.getComputedStyle = dom.window.getComputedStyle;
dom.window.matchMedia = () => ({ matches: true });
dom.window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
dom.window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};

const root = document.querySelector('main');
const EVENTS = ['APPROVAL_REQUIRED', 'FAILED', 'EXPIRED'];
const WEBHOOK = 'https://hooks.slack.com/services/T0/B0/webhook-secret';
const slack = {
  id: 'slack',
  name: 'Slack',
  description: 'Post alerts to a Slack channel.',
  fields: [
    { id: 'webhookUrl', label: 'Webhook URL', help: 'Help', placeholder: 'https://…', secret: true, required: true, configured: false }
  ],
  events: [],
  enabled: false,
  configured: false,
  managedBy: 'HUB',
  revision: 0
};
const configured = {
  ...slack,
  fields: [{ ...slack.fields[0], configured: true }],
  events: ['FAILED'],
  enabled: true,
  configured: true,
  revision: 4,
  updatedAt: '2026-12-26T10:00:00Z',
  updatedBy: { issuer: 'https://sso.example', subject: 'alice' }
};

test.after(() => dom.window.close());

test('the form follows the fields of any integration', async () => {
  const mail = {
    ...slack,
    id: 'mail',
    name: 'Mail',
    fields: [
      { id: 'server', label: 'Server', help: '', placeholder: '', secret: false, required: true, configured: true, value: 'smtp.example' },
      { id: 'password', label: 'Password', help: '', placeholder: '', secret: true, required: false, configured: true }
    ],
    events: ['EXPIRED'],
    enabled: true,
    configured: true,
    revision: 2
  };
  const { requests } = await open({ items: [mail, slack] }, () => mail);
  const panel = root.querySelector('[aria-label="Mail"]');
  const [server, password] = panel.querySelectorAll('.field input');

  assert.equal(root.querySelectorAll('.integration').length, 2);
  assert.equal(server.value, 'smtp.example');
  assert.equal(password.type, 'password');
  assert.equal(password.value, '');
  assert.equal(password.required, false);
  assert.match(panel.textContent, /Password\s*Optional/);

  await type(server, 'mail.example');
  await submit(panel);
  assert.deepEqual(requests.at(-1), {
    path: '/v1/integrations/mail',
    method: 'PUT',
    body: { revision: 2, enabled: true, events: ['EXPIRED'], values: { server: 'mail.example' } }
  });
});

test('Slack is set up with every event on and the webhook leaves the page after saving', async () => {
  const { requests } = await open({ items: [slack] }, () => ({ ...configured, events: EVENTS, revision: 1 }));

  assert.match(root.textContent, /Not set up/);
  assert.equal(button('Send test alert'), undefined);
  assert.equal(button('Remove'), undefined);

  await type(root.querySelector('.field input'), ` ${WEBHOOK} `);
  await submit(root);

  assert.deepEqual(requests.at(-1).body, { revision: 0, enabled: true, events: EVENTS, values: { webhookUrl: WEBHOOK } });
  assert.match(root.textContent, /Slack alerts are on/);
  assert.equal(root.querySelector('.field input').value, '');
  assert.doesNotMatch(root.innerHTML, /webhook-secret/);
  assert.equal(button('Save').disabled, true);
});

test('changing events keeps the saved webhook out of the request', async () => {
  const { requests } = await open({ items: [configured] }, () => ({ ...configured, revision: 5 }));

  assert.equal(root.querySelector('.field input').required, false);
  await click(checkbox('Approval required'));
  assert.equal(button('Send test alert').disabled, true);
  await submit(root);

  assert.deepEqual(requests.at(-1).body, {
    revision: 4,
    enabled: true,
    events: ['APPROVAL_REQUIRED', 'FAILED'],
    values: {}
  });
});

test('a test alert shows whether it arrived and how to continue', async () => {
  let answer = { delivered: true };
  const { requests } = await open({ items: [configured] }, () => answer);

  await click(button('Send test alert'));
  assert.equal(requests.at(-1).path, '/v1/integrations/slack/test');
  assert.match(root.textContent, /Test alert sent\. Check Slack\./);

  for (const [reason, message] of [
    ['connection_failed', /couldn’t connect/],
    ['http_404 no_service', /Slack rejected the alert\. Check the settings\./]
  ]) {
    answer = { delivered: false, reason };
    await click(button('Send test alert'));
    assert.match(root.querySelector('[role="alert"]').textContent, message);
  }
});

test('Hub explains refused settings and only a conflict offers a refresh', async () => {
  let failure = [400, 'INVALID_INTEGRATION_SETTINGS', 'Enter the webhook URL from Slack.'];
  const { requests } = await open({ items: [configured] }, () => {
    const [status, code, message] = failure;

    throw new ApiError('Keeper rejected the request.', status, code, false, { status, code, message });
  });

  await click(checkbox('Expired'));
  await submit(root);
  assert.match(root.querySelector('[role="alert"]').textContent, /Enter the webhook URL from Slack\./);
  assert.equal(button('Refresh'), undefined);

  failure = [409, 'INTEGRATION_CONFLICT', 'Someone else changed this integration.'];
  await submit(root);
  assert.match(root.querySelector('[role="alert"]').textContent, /Someone else changed/);

  const before = requests.filter((item) => item.method === 'GET').length;

  await click(button('Refresh'));
  assert.equal(requests.filter((item) => item.method === 'GET').length, before + 1);
});

test('removal needs a confirmation and sends the current revision', async () => {
  const { requests } = await open({ items: [configured] }, () => ({ ...slack, revision: 5 }));

  await click(button('Remove'));
  assert.equal(requests.filter((item) => item.method !== 'GET').length, 0);

  await click([...document.querySelectorAll('dialog button')].find((item) => item.textContent.trim() === 'Remove'));
  assert.deepEqual(requests.at(-1), { path: '/v1/integrations/slack/remove', method: 'POST', body: { revision: 4 } });
  assert.match(root.textContent, /Not set up/);
});

test('deployment settings are read-only and need nothing else from the deployment', async () => {
  await open({ items: [{ ...configured, managedBy: 'DEPLOYMENT', revision: 0 }], missingConfiguration: ['HUB_SECRETS_KEY'] });

  assert.match(root.textContent, /come from the Hub deployment/);
  assert.equal(root.querySelector('input'), null);
  assert.equal(button('Save'), undefined);
  assert.equal(button('Remove'), undefined);
  assert.equal(button('Send test alert').disabled, false);
  assert.doesNotMatch(root.textContent, /HUB_SECRETS_KEY/);
});

test('missing backend variables are named and lock the form', async () => {
  await open({ items: [slack], missingConfiguration: ['HUB_PUBLIC_ORIGIN', 'HUB_SECRETS_KEY'] });

  assert.match(root.textContent, /Set HUB_PUBLIC_ORIGIN and HUB_SECRETS_KEY on every replica/);
  assert.equal(root.querySelector('fieldset').disabled, true);
  assert.equal(button('Save').disabled, true);
});

test('the status separates paused, broken and unset integrations', () => {
  const status = (patch) => integrationStatus({ ...configured, ...patch });

  assert.equal(status({}), 'On');
  assert.equal(status({ enabled: false }), 'Off');
  assert.equal(status({ configured: false }), 'Needs attention');
  assert.equal(status({ enabled: false, configured: false }), 'Not set up');
});

test('unreadable responses are refused and drafts never invent a secret', () => {
  for (const value of [null, {}, { items: [{}] }, { items: [{ ...slack, revision: '1' }] }, { items: [{ ...slack, fields: [{}] }] }])
    assert.throws(() => integrations(value));

  const [item] = integrations({ items: [configured], events: EVENTS, missingConfiguration: [] }).items;
  const draft = integrationDraft(item, EVENTS);

  assert.deepEqual(draft, { enabled: true, events: ['FAILED'], values: { webhookUrl: '' } });
  assert.deepEqual(integrationUpdate(item, draft).values, {});
});

async function open(page, respond = () => ({})) {
  const requests = [];
  const hub = {
    example: false,
    async request(path, { method = 'GET', body } = {}) {
      requests.push({ path, method, ...(body === undefined ? {} : { body }) });

      const result = method === 'GET' ? { events: EVENTS, missingConfiguration: [], ...page } : respond();

      return { status: 200, body: result, etag: null, warnings: [] };
    }
  };

  await act(() => render(null, root));
  await act(async () => {
    render(
      h(RuntimeAccessContext.Provider, { value: FULL_ACCESS }, h(IntegrationsPage, { hub }), h(ConfirmationHost, {})),
      root
    );
  });
  await settle();

  return { requests };
}

function button(label) {
  return [...root.querySelectorAll('.integration button')].find((item) => item.textContent.trim() === label);
}

function checkbox(label) {
  return [...root.querySelectorAll('.integration-option')]
    .find((item) => item.textContent.trim() === label)
    .querySelector('input');
}

async function click(element) {
  await act(async () => element.click());
  await settle();
}

async function type(input, value) {
  await act(async () => {
    input.value = value;
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
}

async function submit(container) {
  await act(async () => {
    container
      .querySelector('form')
      .dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  });
  await settle();
}

async function settle() {
  await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
}
