import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { h, render as mount } from 'preact';
import { act } from 'preact/test-utils';
import { FULL_ACCESS, render } from './support/render.mjs';

const { RuntimeAccessContext } = await import('../src/util/useAccess.ts');
const { MaintenanceTask } = await import('../src/component/system/MaintenanceTask.tsx');
const { PeerDetail } = await import('../src/component/system/PeerDetail.tsx');
const { SystemPage } = await import('../src/component/system/SystemPage.tsx');
const { keeperPeerList } = await import('../src/util/system.ts');

const peer = {
  id: 'keeper-b',
  name: 'Keeper B',
  state: 'UNINITIALIZED',
  managed: true,
  actions: { initialize: true, systemStatus: true },
  initialization: { peerId: 2, threshold: 2, total: 3 }
};

test('partial setup renders only the missing fields with the configured quorum limits', () => {
  const forms = [
    [{ peerId: 2, total: 4 }, ['Required peers'], 2, 4],
    [{ threshold: 2, total: 3 }, ['Peer ID'], 1, 3],
    [undefined, ['Peer ID', 'Required peers', 'Total peers'], 1, 3]
  ];

  for (const [initialization, fields, min, max] of forms) {
    const html = render(MaintenanceTask, {
      hub: { example: false },
      task: 'initialize',
      targetId: peer.id,
      keeperId: 0,
      threshold: 0,
      total: 0,
      initialization,
      peers: {},
      unsealThreshold: 2,
      onDone() {},
      onFinish() {}
    });
    const dom = new JSDOM(html);
    const inputs = [...dom.window.document.querySelectorAll('input[type=number]')];

    assert.deepEqual(inputs.map((input) => input.labels[0].textContent.trim()), fields);
    assert.equal(inputs[0].min, String(min));
    assert.equal(inputs[0].max, String(max));
    dom.window.close();
  }
});

test('peer discovery accepts bounded initialization settings and rejects invalid quorum metadata', () => {
  const payload = { items: [peer], serverTime: '2026-11-24T00:00:00Z' };

  assert.deepEqual(keeperPeerList(payload).items[0].initialization, peer.initialization);

  for (const initialization of [{ total: 0 }, { total: 3, threshold: 1 }, { total: 3, peerId: 4 }]) {
    assert.throws(() => keeperPeerList({ ...payload, items: [{ ...peer, initialization }] }));
  }
});

test('System opens configured review for the selected peer and keeps recovery shares after refresh', async () => {
  const mutations = [];
  let state = 'UNINITIALIZED';
  const hub = {
    example: false,
    async request(path, options) {
      switch (path) {
        case '/v1/system/peers':
          return { body: {
            items: [
              { ...peer, state, initialization: state === 'UNINITIALIZED' ? peer.initialization : undefined },
              { ...peer, id: 'keeper-c', name: 'Keeper C', actions: { initialize: false } }
            ],
            serverTime: '2026-11-24T00:00:00Z'
          } };
        case '/v1/system/status?peerId=keeper-b':
          return { body: { state } };
        case '/v1/system/config?peerId=keeper-b':
          return { body: { threshold: 2, total: 3 } };
        case '/v1/system/initialize?peerId=keeper-b':
          mutations.push(options);
          state = 'SEALED';
          return { status: 200, body: { shares64: ['test-share'] }, warnings: [] };
        default:
          throw Error(`Unexpected request ${path}`);
      }
    }
  };

  await withScreen(SystemPage, { hub }, async (root, window) => {
    const initialize = root.querySelector('[aria-label="Initialize Keeper B"]');
    assert.ok(initialize, root.textContent);
    assert.match(root.textContent, /Cluster needs initialization/);
    assert.equal(root.querySelector('[aria-label="Initialize Keeper C"]'), null);
    await act(() => initialize.click());

    assert.match(root.querySelector('h1').textContent, /Initialize/);
    assert.equal(document.activeElement, root.querySelector('h1'));
    assert.equal(root.querySelector('input[type=number]'), null);
    assert.match(root.querySelector('.review-list').textContent, /Peer ID2Quorum2 of 3 peers/);
    assert.deepEqual(mutations, []);

    const confirmation = root.querySelector('.review-overview input');
    confirmation.value = 'initialize';

    await act(() => confirmation.dispatchEvent(new window.Event('input', { bubbles: true })));
    await act(() => root.querySelector('.review-overview .task-actions button').click());
    await act(async () => {});

    assert.deepEqual(mutations, [{ method: 'POST', body: { peerId: 2, threshold: 2, total: 3 } }]);
    assert.equal(root.querySelector('textarea').value, 'test-share');

    const finish = root.querySelector('.workspace-result .task-actions .primary');
    assert.equal(finish.disabled, true);

    await act(() => root.querySelector('.workspace-result input[type=checkbox]').click());
    assert.equal(finish.disabled, false);
    await act(() => finish.click());
    assert.equal(root.querySelector('h1').textContent, peer.name);
  });
});

for (const scenario of [
  { task: 'unseal', entry: 'Unseal with shares', from: 'SEALED', to: 'UNSEALED', sealedBy: 'shamir' },
  { task: 'auto-unseal', entry: 'Automatic unseal', from: 'SEALED', to: 'UNSEALED', sealedBy: 'aws' },
  { task: 'seal', entry: 'Seal peer', from: 'UNSEALED', to: 'SEALED', sealedBy: 'shamir' }
]) {
  test(`${scenario.task} keeps the result when the peer changes state`, async () => {
    let state = scenario.from;
    const hub = {
      example: false,
      async request(path) {
        if (path === '/v1/system/status?peerId=keeper-b') return { body: { state, sealedBy: scenario.sealedBy } };
        if (path === '/v1/system/config?peerId=keeper-b') return { body: { threshold: 2, total: 3 } };
        if (path === '/v1/system/controls?peerId=keeper-b') return { body: { id: 2 } };
        if (path === `/v1/system/${scenario.task}?peerId=keeper-b`) {
          state = scenario.to;
          return { status: 200, body: {}, warnings: [] };
        }
        throw Error(`Unexpected request ${path}`);
      }
    };

    await withScreen(PeerDetail, {
      hub,
      peer: { id: peer.id, name: peer.name, state, managed: true, sealProvider: scenario.sealedBy },
      initialTab: scenario.task === 'seal' ? 'maintenance' : 'overview',
      onBack() {},
      onChanged() {}
    }, async (root, window) => {
      const entry = [...root.querySelectorAll('button')].find((button) => button.textContent.includes(scenario.entry));
      await act(() => entry.click());

      if (scenario.task === 'unseal') {
        const input = root.querySelector('textarea');
        input.value = 'AQ==:AD3+/w==:AQE=';
        await act(() => input.dispatchEvent(new window.Event('input', { bubbles: true })));
      }
      await act(() => root.querySelector('form button[type=submit]').click());

      if (scenario.task === 'seal') {
        const confirmation = root.querySelector('.review-overview input');
        confirmation.value = 'seal';
        await act(() => confirmation.dispatchEvent(new window.Event('input', { bubbles: true })));
      }
      await act(() => root.querySelector('.review-overview .task-actions button:last-child').click());
      await act(async () => {});
      assert.equal(state, scenario.to);
      assert.match(root.querySelector('.workspace-result').textContent, /This peer is (sealed|unsealed)\./);
    });
  });
}

async function withScreen(component, props, run) {
  const dom = new JSDOM('<main></main>', { pretendToBeVisual: true });
  const previous = { window: globalThis.window, document: globalThis.document };
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  const root = document.querySelector('main');

  try {
    await act(() => mount(h(RuntimeAccessContext.Provider, { value: FULL_ACCESS }, h(component, props)), root));
    await act(async () => {});
    await run(root, dom.window);
  } finally {
    await act(() => mount(null, root));
    dom.window.close();
    globalThis.window = previous.window;
    globalThis.document = previous.document;
  }
}
