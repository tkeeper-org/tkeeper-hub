import assert from 'node:assert/strict';
import test, { after, afterEach } from 'node:test';
import { JSDOM } from 'jsdom';
import { h, render as mount } from 'preact';
import { act } from 'preact/test-utils';
import './support/render.mjs';

const { TaskFlow } = await import('../src/component/workspace/TaskFlow.tsx');

const dom = new JSDOM('<!doctype html><html><body><main id="test"></main></body></html>', {
  url: 'https://hub.example',
  pretendToBeVisual: true
});
const previous = new Map();

for (const name of [
  'window',
  'document',
  'HTMLElement',
  'Element',
  'Node',
  'Event',
  'MouseEvent',
  'requestAnimationFrame',
  'cancelAnimationFrame'
]) {
  previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name));

  const value = ['requestAnimationFrame', 'cancelAnimationFrame'].includes(name)
    ? dom.window[name].bind(dom.window)
    : name === 'window'
      ? dom.window
      : name === 'document'
        ? dom.window.document
        : dom.window[name];

  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
}

const root = document.getElementById('test');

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

const body = {
  keyId: 'eth-usdc-hot-2',
  command: { type: 'evm.transaction', authorityId: 'evm-usdc-policy', artifact: { message64: 'AQ==' } }
};
const evmDetails = {
  type: '2',
  chainId: '1',
  nonce: '7',
  to: '0x1234',
  valueWei: '0',
  gasLimit: '80000',
  gasPriceWei: null,
  maxPriorityFeePerGasWei: '1',
  maxFeePerGasWei: '10',
  maximumFeeWei: '800000',
  selector: '0xa9059cbb',
  data: '0xa9059cbb',
  accessList: [],
  callStatus: 'DECODED',
  contractCall: {
    name: 'token',
    contract: '0x1234',
    method: 'transfer(address,uint256)',
    arguments: { to: '0xabcd', amount: '9007199254740993123456789' }
  }
};

const transaction = {
  format: 'evm.transaction',
  artifact: body.command.artifact,
  authorityRef: 'oci://registry/repo@sha256:abc',
  network: '1',
  details: evmDetails
};

for (const task of ['sign', 'compose']) {
  test(`Signing ${task} Review loads ABI details before any mutation and waits for preview`, async () => {
    const requests = [];
    let resolvePreview;
    const hub = {
      async request(path, options) {
        requests.push({ path, options });

        if (path === '/v1/intents/preview')
          return new Promise((resolve) => {
            resolvePreview = resolve;
          });

        return { status: 200, body: { signature64: 'AQ==' }, etag: null, warnings: [] };
      }
    };
    const path = task === 'sign' ? '/v1/signatures' : '/v1/signatures/compose';
    const action = task === 'sign' ? 'Sign request' : 'Compose artifact';

    await act(() =>
      mount(
        h(TaskFlow, {
          hub,
          title: task === 'sign' ? 'Sign a request' : 'Compose an artifact',
          action,
          prepare: () => ({ path, body, idempotent: true }),
          children: h('p', {}, 'Details')
        }),
        root
      )
    );
    await act(() => root.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));

    assert.deepEqual(
      requests.map((value) => value.path),
      ['/v1/intents/preview']
    );

    const submit = [...root.querySelectorAll('button')].find((button) => button.textContent === action);

    assert.ok(submit.disabled);

    await act(() => submit.dispatchEvent(new MouseEvent('click', { bubbles: true })));

    assert.equal(requests.length, 1);

    await act(async () => {
      resolvePreview({ status: 200, body: { transaction }, etag: null, warnings: [] });

      await Promise.resolve();
    });

    assert.match(root.textContent, /Ethereum/);
    assert.equal(root.querySelector('.intent-review h3.intent-method').textContent, 'transfer');
    assert.match(root.textContent, /9007199254740993123456789/);
    assert.doesNotMatch(root.textContent, /Gas limit|Access list|message64|Declared in policy/);
    assert.equal(root.querySelector('details'), null);
    assert.equal(submit.disabled, false);

    const button = (label) => [...root.querySelectorAll('button')].find((item) => item.textContent === label);
    await act(() => button('Data').click());
    assert.equal(button(action), undefined);
    assert.match(root.querySelector('pre').textContent, /message64/);
    await act(() => button('Decoded data').click());
    assert.match(root.querySelector('pre').textContent, /transfer\(address,uint256\)/);
    assert.equal(requests.length, 1);
    await act(() => root.querySelector('nav[aria-label="Request views"] button').click());
    assert.equal(button(action).disabled, false);
    await act(() => button(action).click());

    assert.equal(requests[1].path, path);
    assert.deepEqual(requests[1].options.body, body);
    assert.ok(requests[1].options.idempotencyKey);
  });
}

test('Signing Review does not allow signing when decoding fails', async () => {
  const calls = [];
  const hub = {
    async request(path) {
      calls.push(path);

      throw new Error('Could not decode transaction');
    }
  };

  await act(() =>
    mount(
      h(TaskFlow, {
        hub,
        title: 'Sign a request',
        action: 'Sign request',
        prepare: () => ({ path: '/v1/signatures', body }),
        children: h('p', {}, 'Details')
      }),
      root
    )
  );
  await act(() => root.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  await act(async () => {
    await new Promise((resolve) => setImmediate(resolve));
  });

  assert.match(root.textContent, /Could not decode transaction/);

  const submit = [...root.querySelectorAll('button')].find((button) => button.textContent === 'Sign request');

  assert.ok(submit.disabled);

  await act(() => submit.dispatchEvent(new MouseEvent('click', { bubbles: true })));

  assert.deepEqual(calls, ['/v1/intents/preview']);
});

test('Signing Review rejects malformed EVM quantities before rendering or enabling submission', async () => {
  const calls = [];
  const invalid = { ...transaction, details: { ...evmDetails, maximumFeeWei: '0x100' } };
  const hub = {
    async request(path) {
      calls.push(path);

      return { status: 200, body: { transaction: invalid } };
    }
  };

  await act(() =>
    mount(
      h(TaskFlow, {
        hub,
        title: 'Sign a request',
        action: 'Sign request',
        prepare: () => ({ path: '/v1/signatures', body })
      }),
      root
    )
  );
  await act(() => root.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  await act(async () => {
    await new Promise((resolve) => setImmediate(resolve));
  });

  const submit = [...root.querySelectorAll('button')].find((button) => button.textContent === 'Sign request');

  assert.match(root.textContent, /Invalid EVM quantity/);
  assert.ok(submit.disabled);

  await act(() => submit.click());

  assert.deepEqual(calls, ['/v1/intents/preview']);
});

for (const format of [
  'bitcoin.transaction',
  'xlm.transaction',
  'tron.transaction',
  'solana.transaction',
  'xrp.transaction',
  'x509.tbs-certificate',
  'ap2.mandate',
  'mcintent.mandate'
]) {
  const payment = format === 'ap2.mandate' || format === 'mcintent.mandate';
  const artifact = payment
    ? { mode: 'PAYMENTS', signingInput: 'header.payload', disclosures: ['encoded'] }
    : format === 'x509.tbs-certificate' ? { der64: 'AQ==' } : { transaction: 'AQ==' };

  test(`${format} Review waits before sign and rejects a mismatched artifact`, async () => {
    let resolvePreview;
    const calls = [];
    const request = { keyId: 'key', command: { type: format, authorityId: 'authority', artifact } };
    const hub = {
      async request(path) {
        calls.push(path);

        return new Promise((resolve) => {
          resolvePreview = resolve;
        });
      }
    };

    await act(() =>
      mount(
        h(TaskFlow, {
          hub,
          title: 'Sign',
          action: 'Sign request',
          prepare: () => ({ path: '/v1/signatures', body: request }),
          children: h('p', {}, 'Details')
        }),
        root
      )
    );
    await act(() => root.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));

    const submit = [...root.querySelectorAll('button')].find((button) => button.textContent === 'Sign request');

    assert.ok(submit.disabled);

    await act(async () => {
      resolvePreview({
        status: 200,
        body: {
          transaction: {
            format,
            artifact: { changed: true },
            authorityRef: 'oci://registry/repo@sha256:abc',
            network: null,
            details: { amount: '18446744073709551615' }
          }
        }
      });

      await new Promise((resolve) => setImmediate(resolve));
    });

    assert.ok(submit.disabled);
    assert.match(root.textContent, /does not match/);
    assert.deepEqual(calls, ['/v1/intents/preview']);
  });

  test(`${format} Review displays exact operations before compose becomes available`, async () => {
    const calls = [];
    const request = { keyId: 'key', command: { type: format, authorityId: 'authority', artifact } };
    const hub = {
      async request(path) {
        calls.push(path);

        return {
          status: 200,
          body: {
            transaction: {
              format,
              artifact,
              authorityRef: 'oci://registry/repo@sha256:abc',
              network: null,
              details: payment ? {
                actions: [{
                  kind: 'payment',
                  payment: { currency: 'USD', amount: '18446744073709551615', payee: { name: 'Office shop' } }
                }]
              } : {
                fee: '10',
                outputs: [{ amount: '18446744073709551615', address: 'recipient' }],
                effects: [{ type: 'native.transfer', to: 'recipient', amount: '18446744073709551615', destinationTag: '0' }],
                subject: { commonName: 'test.example' }
              }
            }
          }
        };
      }
    };

    await act(() =>
      mount(
        h(TaskFlow, {
          hub,
          title: 'Compose',
          action: 'Compose artifact',
          prepare: () => ({ path: '/v1/signatures/compose', body: request }),
          children: h('p', {}, 'Details')
        }),
        root
      )
    );
    await act(() => root.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    await act(async () => {
      await new Promise((resolve) => setImmediate(resolve));
    });

    const expected = {
      'bitcoin.transaction': '184467440737.09551615 BTC',
      'xrp.transaction': '18446744073709.551615 XRP',
      'x509.tbs-certificate': 'test.example',
      'ap2.mandate': '184467440737095516.15 USD',
      'mcintent.mandate': '184467440737095516.15 USD'
    };

    assert.ok(root.textContent.includes(expected[format] ?? '18446744073709551615'));

    const submit = [...root.querySelectorAll('button')].find((button) => button.textContent === 'Compose artifact');

    assert.equal(submit.disabled, false);
    assert.deepEqual(calls, ['/v1/intents/preview']);
  });
}

test('a native signed file goes directly to verification without a signing authority', async () => {
  const request = { ...body, command: { type: body.command.type, artifact: body.command.artifact }, signature64: 'AQ==' };
  const calls = [];
  const hub = {
    async request(path, options) {
      calls.push([path, options.body]);

      return { status: 200, body: { valid: true }, etag: null, warnings: [] };
    }
  };

  await act(() => mount(h(TaskFlow, {
    hub, title: 'Verify', action: 'Verify signature', reviewRequired: false,
    prepare: () => ({ path: '/v1/signatures/verify', body: request }), children: h('p', {}, 'Signed request')
  }), root));
  await act(() => root.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));

  assert.deepEqual(calls, [['/v1/signatures/verify', request]]);
  assert.equal(root.querySelector('.intent-review'), null);
});

test('a decoded transaction from a previous Hub session cannot enable signing', async () => {
  const resolved = { status: 200, body: { transaction }, etag: null, warnings: [] };
  const firstHub = { request: async () => resolved };
  let resolve;
  const secondHub = { request: async () => new Promise((done) => { resolve = done; }) };
  const review = (hub) => h(TaskFlow, {
    hub, title: 'Sign', action: 'Sign request', children: h('p'),
    prepare: () => ({ path: '/v1/signatures', body })
  });
  const submit = () => [...root.querySelectorAll('button')].find((button) => button.textContent === 'Sign request');

  await act(() => mount(review(firstHub), root));
  await act(() => root.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  await act(() => new Promise((done) => setImmediate(done)));
  assert.equal(submit().disabled, false);

  await act(() => mount(review(secondHub), root));
  assert.equal(submit().disabled, true);
  assert.equal(root.querySelector('.intent-review h4'), null);

  await act(async () => {
    resolve(resolved);
    await new Promise((done) => setImmediate(done));
  });
  assert.equal(submit().disabled, false);
});
