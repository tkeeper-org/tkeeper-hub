import test from 'node:test';
import assert from 'node:assert/strict';
import { LiveHub } from '../src/service/LiveHub.ts';
import { operationEvent } from '../src/util/events.ts';
import { hubPath } from '../src/util/api-path.ts';

const credentials = { accessToken: 'sso-test-token' };

test('a registry failure identifies the authority registry', async () => {
  const hub = new LiveHub(
    async () => credentials,
    async () => Response.json({ code: 'REGISTRY_UNAVAILABLE' }, { status: 502 })
  );

  await assert.rejects(hub.request('/v1/policies/registry/tags'), {
    message: 'The authority registry request could not be completed.',
    code: 'REGISTRY_UNAVAILABLE'
  });
  hub.close();
});

test('credentials use headers only with cache, cookies and redirects disabled', async () => {
  let captured;
  const hub = new LiveHub(
    async () => credentials,
    async (path, options) => {
      captured = { path, ...options };

      return new Response(null, { status: 204 });
    }
  );

  await hub.request('/v1/keys', { method: 'POST', body: { keyId: 'test' }, idempotencyKey: 'one-request' });

  assert.equal(captured.path, '/v1/keys');
  assert.equal(captured.headers.get('authorization'), 'Bearer sso-test-token');
  assert.equal(captured.headers.has('x-jwt-token'), false);
  assert.equal(captured.headers.get('idempotency-key'), 'one-request');
  assert.equal(captured.credentials, 'omit');
  assert.equal(captured.cache, 'no-store');
  assert.equal(captured.redirect, 'error');
  assert.equal(captured.referrerPolicy, 'no-referrer');

  hub.close();

  assert.equal(captured.signal.aborted, true);
});

test('an invitation recipient uses the same SSO credential without registration grants', async () => {
  let captured;
  const hub = new LiveHub(
    async () => ({ accessToken: credentials.accessToken }),
    async (path, options) => {
      captured = { path, ...options };

      return new Response('{}');
    }
  );

  await hub.request('/v1/approvers/webauthn/registration/finish', {
    method: 'POST',
    body: { invitationToken: 'opaque-secret', credential: {} }
  });

  assert.equal(captured.headers.get('authorization'), 'Bearer sso-test-token');
  assert.equal(captured.headers.has('x-jwt-token'), false);
  assert.equal(captured.credentials, 'omit');
  assert.equal(JSON.parse(captured.body).invitationToken, 'opaque-secret');

  hub.close();
});

test('mutations are sent once and transport loss is an unknown outcome', async () => {
  let calls = 0;
  const hub = new LiveHub(
    async () => credentials,
    async () => {
      calls++;

      throw new TypeError('network');
    }
  );

  await assert.rejects(
    hub.request('/v1/keys/rotate', { method: 'POST', body: {} }),
    (error) => error.unknownOutcome === true
  );
  assert.equal(calls, 1);
  await assert.rejects(hub.request('/v1/system/me'), (error) => error.unknownOutcome === false);

  hub.close();
});

test('invalid, oversized and denied responses cannot silently succeed', async () => {
  const bodies = [
    new Response('not JSON'),
    new Response('"' + 'x'.repeat(12 * 1024 * 1024) + '"'),
    new Response('{"subject":{"type":"script"},"__proto__":{}}')
  ];

  for (const response of bodies) {
    const hub = new LiveHub(
      async () => credentials,
      async () => response
    );

    await assert.rejects(hub.request('/v1/keys', { method: 'POST' }), {
      code: 'INVALID_RESPONSE',
      unknownOutcome: true
    });

    hub.close();
  }

  const denied = new LiveHub(
    async () => credentials,
    async () => new Response('{"error":"ACCESS_DENIED"}', { status: 403 })
  );

  await assert.rejects(denied.request('/v1/operations/x/execute', { method: 'POST' }), {
    status: 403,
    code: 'ACCESS_DENIED'
  });

  denied.close();
});

test('native warning headers and response body are preserved', async () => {
  const hub = new LiveHub(
    async () => credentials,
    async () => new Response('{"result":"partial"}', { status: 299, headers: { warning: 'Quorum warning' } })
  );

  assert.deepEqual(await hub.request('/v1/keys', { method: 'POST' }), {
    status: 299,
    body: { result: 'partial' },
    warnings: ['Quorum warning'],
    etag: null
  });

  hub.close();
});

test('only Hub paths are accepted and tokens reject whitespace before sending', async () => {
  const hub = new LiveHub(
    async () => credentials,
    async () => {
      throw new Error('must not send');
    }
  );

  for (const path of ['https://evil.test/v1/keys', '//evil.test', '/api/v1/keys', '/v1/keys#secret'])
    await assert.rejects(hub.request(path), /Invalid Hub path/);

  const invalid = new LiveHub(
    async () => ({ accessToken: 'token\r\nheader' }),
    async () => {
      throw new Error('must not send');
    }
  );

  await assert.rejects(invalid.request('/v1/keys'), { code: 'HUB_SESSION_REQUIRED' });

  hub.close();
});

test('canonical API paths cannot escape the Hub namespace or read credentials before being rejected', async () => {
  let reads = 0;
  let requests = 0;
  const hub = new LiveHub(
    async () => {
      reads++;

      return credentials;
    },
    async () => {
      requests++;

      return new Response('{}');
    }
  );
  const paths = [
    '/v1/../auth/config',
    '/v1/%2e%2e/auth/config',
    '/v1/operations/../../auth/config',
    '/v1/./keys',
    '/v1/\\..\\auth/config',
    '/v1/keys\r\n',
    '/v1/keys?token=anything#fragment',
    'https://evil.example/v1/session',
    '//evil.example/v1/session'
  ];

  for (const path of paths) await assert.rejects(hub.request(path), /Invalid Hub path/, path);

  assert.equal(reads, 0);
  assert.equal(requests, 0);

  const pinned = '/v1/policies/registry/policy?tag=sha256%3A' + 'a'.repeat(64);

  assert.equal(hubPath(pinned), pinned);
  assert.equal(
    hubPath('/v1/identities/treasury/authorities/team%2Fpayment'),
    '/v1/identities/treasury/authorities/team%2Fpayment'
  );

  hub.close();
});

test('operation stream parameters cannot normalize into a different resource or use an invalid version', async () => {
  let reads = 0;
  const hub = new LiveHub(
    async () => {
      reads++;

      return credentials;
    },
    async () => assert.fail('Invalid stream must not connect.')
  );

  for (const id of ['.', '..', '../secret', '//evil.example', '<svg>', 'a'.repeat(129)])
    await assert.rejects(
      hub.watch(id, 0, () => {}, new AbortController().signal),
      /Invalid operation stream/
    );

  for (const version of [-1, 0.5, Number.MAX_SAFE_INTEGER + 1])
    await assert.rejects(
      hub.watch('operation-id', version, () => {}, new AbortController().signal),
      /Invalid operation stream/
    );

  assert.equal(reads, 0);

  hub.close();
});

test('SSE parser ignores malformed events and event data never carries credentials', () => {
  assert.equal(operationEvent('event: keepalive\n: ping'), null);
  assert.equal(operationEvent('data: {"operationId":"a","version":0,"state":"invented"}'), null);
  assert.equal(operationEvent('data: {"operationId":{},"version":1,"state":"READY"}'), null);
  assert.deepEqual(operationEvent('data: {"operationId":"a","version":2,"state":"READY","token":"ignored"}'), {
    operationId: 'a',
    version: 2,
    state: 'READY'
  });
});

test('SSE handles split CRLF, ignores another operation and resumes from version', async () => {
  const encoder = new TextEncoder();
  const signal = new AbortController();
  const events = [];
  let options;
  const hub = new LiveHub(
    async () => credentials,
    async (_path, received) => {
      options = received;

      const stream = new ReadableStream({
        start(controller) {
          for (const item of [
            'data: {"operationId":"other","version":9,"state":"FAILED"}\r',
            '\n\r\n',
            'data: {"operationId":"a","version":1,"state":"READY"}\r\n\r',
            '\n',
            'data: {"operationId":"a","version":2,"state":"SUCCEEDED"}\r',
            '\n\r\n'
          ])
            controller.enqueue(encoder.encode(item));

          controller.close();
        }
      });

      return new Response(stream, { headers: { 'content-type': 'text/event-stream' } });
    }
  );

  await hub.watch(
    'a',
    1,
    (event) => {
      events.push(event);
      signal.abort();
    },
    signal.signal
  );

  assert.deepEqual(events, [{ operationId: 'a', version: 2, state: 'SUCCEEDED' }]);
  assert.equal(options.headers.get('Last-Event-ID'), '1');
  assert.equal(options.credentials, 'omit');

  hub.close();
});

test('metadata updates send If-Match and policy diagnostics survive an error response', async () => {
  let captured;
  const diagnostics = { valid: false, errors: [{ stage: 'compile', message: 'Unknown variable: recipient' }] };
  const hub = new LiveHub(
    async () => credentials,
    async (_path, options) => {
      captured = options;

      return new Response(JSON.stringify(diagnostics), { status: 422 });
    }
  );

  await assert.rejects(
    hub.request('/v1/approvers/treasury/metadata', {
      method: 'PUT',
      headers: { 'If-Match': '"3"' },
      body: { metadata: {} }
    }),
    (error) => {
      assert.deepEqual(error.details, diagnostics);

      return error.status === 422;
    }
  );
  assert.equal(captured.headers.get('If-Match'), '"3"');

  hub.close();
});

test('each request uses current memory credentials after token renewal', async () => {
  let access = 'first';
  const seen = [];
  const hub = new LiveHub(
    async () => ({ accessToken: access }),
    async (_path, options) => {
      seen.push(options.headers.get('authorization'));

      return new Response('{}');
    }
  );

  await hub.request('/v1/keys');

  access = 'renewed';

  await hub.request('/v1/keys');

  assert.deepEqual(seen, ['Bearer first', 'Bearer renewed']);

  hub.close();
});

test('native browser fetch receives its global receiver instead of the Hub instance', async () => {
  const hub = new LiveHub(
    async () => credentials,
    async function () {
      assert.equal(this, globalThis);

      return new Response('{}');
    }
  );

  assert.equal((await hub.request('/v1/session')).status, 200);

  hub.close();
});

test('only a Hub authentication challenge requests sign-in and a mutation is never replayed', async () => {
  let required = 0;
  let calls = 0;
  const hub = new LiveHub(
    async () => credentials,
    async () => {
      calls++;

      return new Response('{"error":"HUB_SESSION_REQUIRED"}', {
        status: 401,
        headers: { 'X-Hub-Session': 'required' }
      });
    },
    () => required++
  );

  await assert.rejects(hub.request('/v1/keys/rotate', { method: 'POST', body: {} }), {
    code: 'HUB_SESSION_REQUIRED',
    unknownOutcome: false
  });
  assert.equal(calls, 1);
  assert.equal(required, 1);

  const native = new LiveHub(
    async () => credentials,
    async () => new Response('{"error":"KEEPER_REJECTED"}', { status: 401 }),
    () => required++
  );

  await assert.rejects(native.request('/v1/keys'), { code: 'KEEPER_REJECTED' });
  assert.equal(required, 1);

  hub.close();
  native.close();
});

test('a late rejection of an old JWT does not expire a freshly authenticated account', async () => {
  let access = 'old';
  let finish;
  let sent;
  let calls = 0;
  let required = 0;
  const started = new Promise((resolve) => {
    sent = resolve;
  });
  const hub = new LiveHub(
    async () => ({ accessToken: access }),
    async () => {
      calls++;
      sent();

      return new Promise((resolve) => {
        finish = resolve;
      });
    },
    () => required++
  );
  const result = hub.request('/v1/keys/rotate', { method: 'POST', body: {} });

  await started;

  access = 'new';
  finish(new Response('{}', { status: 401, headers: { 'X-Hub-Session': 'required' } }));

  await assert.rejects(result, { code: 'HUB_SESSION_REQUIRED', unknownOutcome: false });
  assert.equal(required, 0);
  assert.equal(calls, 1);

  hub.close();
});
