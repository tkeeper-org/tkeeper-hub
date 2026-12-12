import {
  EXAMPLE_PUBLIC_KEY_ROUTE,
  EXAMPLE_APPROVAL_KEYS,
  EXAMPLE_JOURNAL_TYPES,
  EXAMPLE_KEY_POLICY,
  EXAMPLE_KEYS,
  EXAMPLE_PEERS,
  EXAMPLE_PUBLISHED_REFERENCES,
  EXAMPLE_KEY_CREATION_PATHS
} from '../constant/example.ts';
import { ApiError } from '../../../../src/exception/ApiError.ts';
import type { ApiResult, Hub, Json, JsonObject, Operation, OperationEvent, RequestOptions } from '../../../../src/model/hub.ts';
import { object, parseJson, text } from '../../../../src/util/json.ts';
import { MAX_RESPONSE_BYTES } from '../../../../src/constant/ui.ts';
import { ExamplePolicies } from './ExamplePolicies.ts';
import { ExampleApprovals } from './ExampleApprovals.ts';
import { DEMO_APPROVAL_KEY_ID, DEMO_APPROVAL_TTL_MS, DEMO_MANDATE_TTL_MS } from '../constant/approval.ts';
import { policyObject } from '../../../../src/util/policy-document.ts';
import { available, matchesOperationKind, operationBlocked, operationDeadline, operationKind } from '../../../../src/util/operation.ts';
import { exampleUnsealShares } from '../../../../src/util/system.ts';
import type { PolicyPreview } from '../../../../src/model/policy-preview.ts';

export class ExampleHub implements Hub {
  readonly example = true;
  private readonly operations: Operation[];
  private readonly keys = structuredClone(EXAMPLE_KEYS);
  private readonly keyAuthorities = new Map<string, Json>();
  private readonly keyPolicies = new Map<string, Json>();
  private readonly keyOwners = new Map<string, string>();
  private readonly promotedKeys = new Set<string>();
  private readonly approvals = new ExampleApprovals();
  private demoKeyCreated = false;
  private readonly unsealShares = new Map<string, Set<string>>();
  private readonly policies = new ExamplePolicies();
  private readonly peers = structuredClone(EXAMPLE_PEERS);
  private threshold = 1;
  private totalPeers = 1;

  constructor() {
    for (const key of this.keys) {
      this.keyAuthorities.set(
        key.keyId,
        key.authorities.map((id) => ({
          id,
          oci:
            EXAMPLE_PUBLISHED_REFERENCES[id] ?? 'oci://registry.example/authorities/' + id + '@sha256:' + 'a'.repeat(64)
        }))
      );
      this.keyPolicies.set(key.keyId, structuredClone(EXAMPLE_KEY_POLICY));
      this.keyOwners.set(key.keyId, 'Treasury');
    }

    const now = Date.now();

    const make = (
      id: string,
      minutes: number,
      state: Operation['state'],
      type: string,
      keyId: string,
      mode?: string
    ): Operation => {
      const key = EXAMPLE_KEYS.find((item) => item.keyId === keyId)!;
      const generation = mode === 'ROTATE' || type === 'destroy' ? Math.max(1, key.generation - 1) : key.generation;

      return {
        operationId: id,
        type,
        state,
        version: state === 'WAITING_APPROVALS' ? 0 : 3,
        owner: { issuer: 'demo', subject: 'Demo account' },
        approvalWorkflow: true,
        createdAt: new Date(now - minutes * 60_000).toISOString(),
        updatedAt: new Date(now - Math.max(0, minutes - 2) * 60_000).toISOString(),
        expiresAt: new Date(now - minutes * 60_000 + DEMO_MANDATE_TTL_MS).toISOString(),
        approvalExpiresAt: new Date(now - minutes * 60_000 + DEMO_APPROVAL_TTL_MS).toISOString(),
        request: {
          keyId,
          ...(type === 'dkg'
            ? {
                mode: mode!,
                generation,
                algorithm: key.algorithm,
                authorities: this.keyAuthorities.get(keyId) ?? [],
                policy: structuredClone(EXAMPLE_KEY_POLICY),
                assetOwner: 'Treasury'
              }
            : type === 'destroy'
              ? { generation }
              : { command: this.savedSigningCommand(key.keyId) }),
          approvals: { keeperId: 1, nonce: '9c873609-8cdd-4e41-90a9-451d01a14d43', timestamp: now - minutes * 60_000 }
        },
        requirements: [{ threshold: 2, keys: structuredClone(EXAMPLE_APPROVAL_KEYS), source: 'KEY_POLICY' }],
        responseStatus: state === 'SUCCEEDED' ? 204 : state === 'FAILED' ? 403 : null,
        response: null,
        errorCode: state === 'FAILED' ? 'POLICY_VIOLATION' : null,
        errorMessage: null,
        responseHeaders: {}
      };
    };

    this.operations = [
      make('f5188b26-8ee3-4ca2-9879-2d311a52a891', 1, 'WAITING_APPROVALS', 'dkg', 'treasury-production', 'REFRESH'),
      make('c29f31a4-843a-4a7b-b9c0-ae4e0f2a5b83', 2, 'WAITING_APPROVALS', 'sign', 'documents-legal'),
      make('7ed14b80-9cf6-46f4-80dd-cd7eeec14b20', 16, 'SUCCEEDED', 'sign', 'payments-europe'),
      make('b21da908-7b57-4cd8-86c0-fb75dd49ad62', 32, 'SUCCEEDED', 'dkg', 'identity-signing', 'ROTATE'),
      make('501c3eb1-1a2a-460b-89d0-8b7a3c019d90', 48, 'FAILED', 'sign', 'treasury-production'),
      make('8b0093f2-7c18-4d0c-a090-8e441a41b46a', 70, 'CANCELLED', 'destroy', 'settlement-bitcoin')
    ];

    for (const item of this.operations) if (item.state === 'WAITING_APPROVALS') this.approvals.track(item.operationId);
  }

  private savedSigningCommand(keyId: string): JsonObject {
    const key = this.keys.find((item) => item.keyId === keyId)!;
    const authorityId = key.authorities[0];

    if (authorityId === 'evm-transfer')
      return { type: 'evm.transaction', authorityId, artifact: { message64: 'AQ==' } };
    if (authorityId === 'x509-server')
      return { type: 'x509.tbs-certificate', authorityId, artifact: { der64: 'MAA=' } };

    return {
      type: 'custom',
      authorityId,
      artifact: {
        scheme: key.algorithm === 'ED25519' ? 'EdDSA' : 'ECDSA',
        typed: { recipient: 'office-shop', currency: 'USD', amount: 10.5 }
      }
    };
  }

  async request(path: string, options: RequestOptions = {}): Promise<ApiResult> {
    const route = new URL(path, 'https://demo.invalid').pathname;
    const method = options.method ?? 'GET';
    const type =
      method === 'POST'
        ? EXAMPLE_JOURNAL_TYPES[route]
        : method === 'PUT' && route.startsWith('/v1/approvers/') && route.endsWith('/metadata')
          ? 'update-approver'
          : undefined;

    try {
      const result = await this.dispatch(path, options);

      if (type && result.status !== 202) this.recordCommand(type, route, options.body, result.status);

      return result;
    } catch (error) {
      if (type && error instanceof ApiError) this.recordCommand(type, route, options.body, error.status, error.code);

      throw error;
    }
  }

  private recordCommand(type: string, route: string, body: Json | undefined, status: number, errorCode?: string): void {
    const now = new Date().toISOString();
    const input = body === undefined ? {} : object(body);
    const request: JsonObject = Object.fromEntries(
      ['keyId', 'generation', 'mode', 'algorithm']
        .filter((name) => typeof input[name] === 'string' || typeof input[name] === 'number')
        .map((name) => [name, input[name]])
    );

    if (type === 'dkg')
      request.mode = route === '/v1/keys' ? 'CREATE' : route.endsWith('/rotate') ? 'ROTATE' : 'REFRESH';

    this.operations.unshift({
      operationId: crypto.randomUUID(),
      type,
      state: status < 400 ? 'SUCCEEDED' : 'FAILED',
      version: 1,
      owner: { issuer: 'demo', subject: 'Demo account' },
      approvalWorkflow: false,
      createdAt: now,
      updatedAt: now,
      expiresAt: now,
      approvalExpiresAt: null,
      request,
      requirements: [],
      response: null,
      responseStatus: status,
      responseHeaders: {},
      errorCode: errorCode ?? null,
      errorMessage: null
    });
  }

  private async dispatch(path: string, options: RequestOptions): Promise<ApiResult> {
    if (options.signal?.aborted) throw new DOMException('Aborted', 'AbortError');

    const url = new URL(path, 'https://demo.invalid');
    const route = url.pathname;
    const method = options.method ?? 'GET';
    const input = options.body === undefined ? {} : object(options.body);
    let body: Json = null;
    let status = 200;
    let etag: string | null = null;
    const warnings: string[] = [];

    this.expireOperations();

    if (route === '/v1/demo/approvals' && method === 'POST') {
      body = this.demoApproval() as unknown as Json;
      status = 202;
    } else if (route.startsWith('/v1/policies')) body = await this.policies.request(url, method, options.body ?? null);
    else if (route.startsWith('/v1/identities')) {
      const authorityId = decodeURIComponent(route.split('/').at(-1)!);
      const keyId = decodeURIComponent(route.split('/')[3] ?? '');
      const authorities = this.keyAuthorities.get(keyId);
      const reference = Array.isArray(authorities) ? authorities.find((row) => object(row).id === authorityId) : null;

      if (route.includes('/authorities/') && !reference)
        throw new ApiError('This authority is not attached to the selected key.', 404, 'AUTHORITY_NOT_FOUND');

      body = route.includes('/authorities/')
        ? {
            isError: false,
            result: {
              id: authorityId,
              commandSchema: this.policies.commandSchema(authorityId, text(object(reference).oci))
            }
          }
        : { isError: false, result: { items: this.keys as unknown as Json, nextCursor: null } };
    } else if (route === '/v1/operations/stats') {
      body = {
        total: this.operations.length,
        blocked: this.operations.filter(operationBlocked).length,
        requiresReview: this.operations.filter((item) => item.state === 'WAITING_APPROVALS' && available(item)).length
      };
    } else if (route.startsWith('/v1/operations/')) {
      const item = this.operations.find((row) => row.operationId === route.split('/')[3]);

      if (!item) throw new ApiError('Operation not found.', 404, 'NOT_FOUND');

      if (route.endsWith('/history'))
        body = [
          {
            eventId: `${item.operationId}-${item.version}`,
            operationId: item.operationId,
            type: item.type,
            state: item.state,
            version: item.version,
            occurredAt: item.updatedAt
          }
        ];
      else if (route.endsWith('/approvals') && method === 'GET') body = this.approvals.status(item) as unknown as Json;
      else if (route.endsWith('/approvals/webauthn/options') && method === 'POST')
        body = this.approvals.options(item, text(input.ref, ''));
      else if (route.endsWith('/approvals/webauthn') && method === 'POST') {
        const approval = await this.approvals.approve(item, input);

        if (item.automaticExecution && item.state === 'READY') await this.executeOperation(item);

        body = approval as unknown as Json;
      }
      else if (route.includes('/approvals/'))
        throw new ApiError(
          'Use the registered passkey to approve. Machine approvals require their service API.',
          400,
          'UNSUPPORTED_APPROVAL'
        );
      else {
        if (method === 'POST') {
          if (!available(item)) throw new ApiError('This operation is no longer available.', 409, 'OPERATION_CHANGED');

          if (route.endsWith('/cancel')) {
            item.state = 'CANCELLED';
            item.version++;
            item.updatedAt = new Date().toISOString();
          } else if (route.endsWith('/execute')) {
            if (input.proofs !== undefined)
              throw new ApiError('Approve this request with your registered passkey.', 400, 'PROOF_IMPORT_UNSUPPORTED');
            if (!this.approvals.status(item).canExecute)
              throw new ApiError('Wait for all required approvals before executing.', 409, 'APPROVALS_REQUIRED');

            await this.executeOperation(item);
          } else throw new ApiError('Operation action not found.', 404, 'NOT_FOUND');
        } else if (route !== `/v1/operations/${item.operationId}` || method !== 'GET')
          throw new ApiError('Operation not found.', 404, 'NOT_FOUND');

        body = item as unknown as Json;
      }
    } else if (route === '/v1/operations') {
      const summaries = this.operations
        .map((item) => {
          const status = this.approvals.status(item);
          const {
            request,
            requirements: _requirements,
            response: _response,
            errorMessage: _message,
            responseHeaders: _headers,
            ...summary
          } = item;

          return {
            ...summary,
            kind: operationKind(item.type, request),
            keyId: typeof request.keyId === 'string' ? request.keyId : null,
            mode: typeof request.mode === 'string' ? request.mode : null,
            owner: { issuer: 'demo', subject: 'Demo account' },
            needsMyApproval: status.canApprove && !status.receivedByMe,
            receivedByMe: status.receivedByMe
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.operationId.localeCompare(a.operationId));
      const query = (url.searchParams.get('search') ?? '').toLowerCase();
      const kind = url.searchParams.get('kind');
      const filtered = summaries.filter(
        (item) =>
          (url.searchParams.get('view') !== 'needs_approval' || item.needsMyApproval) &&
          (!url.searchParams.get('state') || item.state === url.searchParams.get('state')) &&
          (!kind || matchesOperationKind(item.kind, kind)) &&
          `${item.operationId} ${item.type} ${item.keyId ?? ''} ${item.owner.subject}`.toLowerCase().includes(query)
      );
      const cursor = url.searchParams.get('cursor');
      const start = cursor ? filtered.findIndex((item) => item.operationId === cursor) + 1 : 0;
      const limit = Math.max(1, Math.min(1000, Number(url.searchParams.get('limit') ?? 50)));
      const items = filtered.slice(start, start + limit);

      body = {
        items: items as unknown as Json,
        nextCursor: start + limit < filtered.length ? items.at(-1)!.operationId : null,
        pendingCount: summaries.filter((item) => item.needsMyApproval).length,
        approvalParticipant: true,
        canReadAll: true
      };
    } else if (route.startsWith('/v1/system/')) {
      body = this.system(url, method, input);

      if (body === null) status = 204;
    } else if (route === '/v1/keys/quorum/promote') {
      const peer = this.peers.find((peer) => peer.id === (url.searchParams.get('peerId') ?? 'node-1'));

      if (!peer) throw new ApiError('Peer not found.', 404, 'PEER_NOT_FOUND');
      if (peer.state !== 'UNSEALED')
        throw new ApiError('Unseal this peer before changing its quorum.', 409, 'PEER_NOT_READY');
      if (peer.threshold !== 1 || peer.totalPeers !== 1)
        throw new ApiError('Only a single-peer setup can be promoted to a threshold quorum.', 409, 'NOT_MONO');

      const threshold = Number(input.threshold);
      const total = Number(input.total);

      if (![threshold, total].every(Number.isSafeInteger) || threshold < 2)
        throw new ApiError('Choose a valid target quorum.', 400, 'INVALID_QUORUM');
      if (total < threshold || total > 255) throw new ApiError('Choose a valid target quorum.', 400, 'INVALID_QUORUM');

      const targets = Array.from({ length: total - 1 }, (_, index) => index + 2);

      if (
        targets.some(
          (id) =>
            !this.peers.some(
              (row) =>
                row.id !== peer.id &&
                row.keeperId === id &&
                row.state === 'UNSEALED' &&
                row.threshold === threshold &&
                row.totalPeers === total
            )
        )
      )
        throw new ApiError(
          'Initialize and unseal the target peers with the same quorum before promotion.',
          409,
          'TARGET_PEERS_NOT_READY'
        );

      this.threshold = Number(input.threshold);
      this.totalPeers = Number(input.total);
      peer.threshold = this.threshold;
      peer.totalPeers = this.totalPeers;
      peer.keeperId = 1;
      peer.restartRequired = true;
      this.keys.forEach((key) => {
        key.generation++;
        this.promotedKeys.add(key.keyId);
      });
      body = {
        peerId: 1,
        threshold: this.threshold,
        total: this.totalPeers,
        promotedKeys: this.keys.length,
        restartRequired: true
      };
    } else if (EXAMPLE_PUBLIC_KEY_ROUTE.test(route) && method === 'GET')
      body = { data64: 'MCowBQYDK2VwAyEAlQ3a7k4sX3Examp1ePub1icKeyOnlyYxL8LkY=' };
    else if (EXAMPLE_KEY_CREATION_PATHS.has(route) && method === 'POST') {
      if (this.keys.some((row) => row.keyId === input.keyId))
        throw new ApiError('A key with this ID already exists.', 409, 'KEY_EXISTS');

      const authorities = this.resolveAuthorities(input.authorities);

      this.keys.unshift({
        keyId: text(input.keyId),
        algorithm: text(input.algorithm),
        generation: 1,
        authorities: authorities.map((row) => text(row.id))
      });
      this.keyAuthorities.set(text(input.keyId), authorities);
      this.keyPolicies.set(text(input.keyId), input.policy ?? null);
      this.keyOwners.set(text(input.keyId), text(input.assetOwner, ''));
      body = { keyId: input.keyId ?? '', generation: 1 };
    } else if (
      ['/v1/keys/refresh', '/v1/keys/rotate', '/v1/keys/destroy', '/v1/signatures', '/v1/signatures/compose'].includes(
        route
      )
    ) {
      const type = route.includes('/keys/')
        ? route.endsWith('/destroy')
          ? 'destroy'
          : 'dkg'
        : route.endsWith('/compose')
          ? 'compose'
          : 'sign';
      const request = {
        ...input,
        ...(type === 'dkg' ? { mode: route.endsWith('/rotate') ? 'ROTATE' : 'REFRESH' } : {})
      };

      if (type === 'sign' || type === 'compose') {
        const preview = this.commandPreview(request);

        if (preview?.outcome === 'blocked')
          throw new ApiError(
            preview.reason + ' Review the request or use a different published policy.',
            403,
            'POLICY_DENIED'
          );

        if (!preview) warnings.push('The selected authority uses expressions outside the demo evaluator.');
      }
      if (this.approvalRequirements(type, request).length) {
        body = this.newOperation(type, request) as unknown as Json;
        status = 202;
      } else body = this.applyKeyCommand(type, request);
    } else if (route.startsWith('/v1/approvers')) {
      const result = await this.approvals.registry(
        route,
        method,
        input,
        options.headers?.['If-Match'],
        url.searchParams
      );

      body = result.body;
      etag = result.etag;
    } else if (route === '/v1/compliance/inventory') body = this.inventory(url);
    else if (route.startsWith('/v1/compliance/audit/')) body = this.verifyAudit(url, input);
    else if (route.startsWith('/v1/expirations')) body = this.expirations(url);
    else if (route === '/v1/signatures/verify') body = { valid: true };
    else if (route === '/v1/signatures/emulate') {
      const preview = this.commandPreview(input);

      if (preview) {
        const requirements = preview.outcome === 'blocked' ? [] : this.approvalRequirements('sign', input);

        body = {
          allowed: preview.outcome !== 'blocked',
          decision: preview.outcome === 'blocked' ? 'DENY' : requirements.length ? 'REQUIRES_APPROVAL' : 'ALLOW',
          reason: preview.reason,
          requirements,
          matches: preview.rules
            .filter((rule) => rule.matched)
            .map((rule) => ({ id: rule.id, effect: rule.outcome.toUpperCase() })),
          effects: [],
          intent: input.command ?? {}
        };
      } else {
        body = {
          allowed: null,
          decision: 'UNAVAILABLE',
          reason:
            'This authority needs Keeper to evaluate its expressions. Try example in Policies supports simple custom rules.',
          requirements: [],
          effects: [],
          intent: input.command ?? {}
        };
        warnings.push('The selected authority uses expressions outside the demo evaluator.');
      }
    } else throw new ApiError('This resource is not available.', 404, 'NOT_FOUND');

    return { status, body: parseJson(JSON.stringify(body), MAX_RESPONSE_BYTES), etag, warnings };
  }

  private newOperation(type: string, request: JsonObject): Operation {
    const now = new Date().toISOString();
    const item: Operation = {
      operationId: crypto.randomUUID(),
      type,
      state: 'WAITING_APPROVALS',
      version: 0,
      owner: { issuer: 'demo', subject: 'Demo account' },
      approvalWorkflow: true,
      automaticExecution: true,
      createdAt: now,
      updatedAt: now,
      expiresAt: new Date(Date.parse(now) + DEMO_MANDATE_TTL_MS).toISOString(),
      approvalExpiresAt: new Date(Date.parse(now) + DEMO_APPROVAL_TTL_MS).toISOString(),
      request: { ...request, approvals: { keeperId: 1, nonce: crypto.randomUUID(), timestamp: Date.parse(now) } },
      signingPolicies: type === 'dkg' && Array.isArray(request.authorities) ? request.authorities.flatMap((reference) => {
        if (typeof reference !== 'string') return [];

        const authority = this.policies.resolveAuthority(reference);

        return [{ reference, id: text(authority.id) || null, version: text(authority.version) || null, type: text(authority.type) || null }];
      }) : null,
      requirements: this.approvalRequirements(type, request),
      response: null,
      responseStatus: null,
      errorCode: null,
      errorMessage: null,
      responseHeaders: {}
    };

    this.operations.unshift(item);
    this.approvals.track(item.operationId);

    return item;
  }

  private async executeOperation(item: Operation): Promise<void> {
    item.state = 'EXECUTING';
    item.version++;
    item.updatedAt = new Date().toISOString();

    try {
      await this.approvals.verifyExecution(item);

      if (operationDeadline(item) <= Date.now())
        throw new ApiError('The approval deadline has passed.', 409, 'EXECUTION_EXPIRED');

      item.response = this.applyKeyCommand(item.type, item.request);
      item.state = 'SUCCEEDED';
      item.responseStatus = 200;
    } catch (failure) {
      item.state = 'FAILED';
      item.responseStatus = failure instanceof ApiError ? failure.status : 403;
      item.errorCode = failure instanceof ApiError ? failure.code : 'POLICY_VIOLATION';
      item.errorMessage =
        failure instanceof ApiError
          ? failure.message
          : 'This request failed during execution. Start a new request if it is still needed.';
      item.response = { error: item.errorCode };
    }

    item.version++;
    item.updatedAt = new Date().toISOString();
  }

  private resolveAuthorities(value: Json | undefined): JsonObject[] {
    return Array.isArray(value)
      ? value.map((row) => (typeof row === 'string' ? this.policies.resolveAuthority(row) : object(row)))
      : [];
  }

  private applyKeyCommand(type: string, request: JsonObject): Json {
    const key = this.keys.find((row) => row.keyId === request.keyId);

    if (type === 'dkg' && key) {
      if (request.mode === 'REFRESH' && request.algorithm !== key.algorithm)
        throw new ApiError('A share refresh must preserve the key algorithm.', 400, 'KEY_ALGORITHM_MISMATCH');

      key.generation++;

      const authorities = this.resolveAuthorities(request.authorities);

      key.authorities = authorities.map((row) => text(row.id));
      this.keyAuthorities.set(key.keyId, authorities);
      this.keyPolicies.set(key.keyId, request.policy ?? null);
      this.keyOwners.set(key.keyId, text(request.assetOwner, ''));

      return { keyId: key.keyId, generation: key.generation };
    }

    const destroysCurrentGeneration = type === 'destroy' && key && key.generation === request.generation;

    if (destroysCurrentGeneration) this.keys.splice(this.keys.indexOf(key), 1);

    return type === 'sign' || type === 'compose'
      ? { signature64: 'ZGVtby1zaWduYXR1cmU=', keyId: request.keyId ?? '' }
      : null;
  }

  private verifyAudit(url: URL, input: JsonObject): Json {
    const peer = this.peers.find((row) => row.id === (url.searchParams.get('peerId') ?? 'node-1'));

    if (!peer) throw new ApiError('Peer not found.', 404, 'PEER_NOT_FOUND');

    const verify = (line: JsonObject): JsonObject => {
      const event = object(line.event);

      if (event.peerId !== peer.keeperId)
        throw new ApiError('This audit record belongs to a different Keeper.', 409, 'AUDIT_PEER_MISMATCH');

      return { valid: !!line.proof && object(line.proof).mac === btoa(`Demo audit MAC for ${text(event.id)}`) };
    };

    return url.pathname.endsWith('/verify-batch') && Array.isArray(input.logs)
      ? Object.fromEntries(input.logs.map((row) => [text(object(object(row).event).id), verify(object(row))]))
      : verify(input);
  }

  private system(url: URL, method: string, input: JsonObject): Json {
    const command = url.pathname.split('/').at(-1)!;

    if (command === 'peers' && method === 'GET') return { items: this.peers };

    const peer = this.peers.find((peer) => peer.id === (url.searchParams.get('peerId') ?? 'node-1'));

    if (!peer) throw new ApiError('Peer not found.', 404, 'PEER_NOT_FOUND');

    if (method === 'POST') {
      if (!['initialize', 'unseal', 'auto-unseal', 'seal', 'rotate', 'fix', 'recovery', 'restart'].includes(command))
        throw new ApiError('System action not found.', 404, 'NOT_FOUND');

      if (command === 'restart') {
        if (!peer.restartRequired) throw new ApiError('This peer has no pending restart.', 409, 'RESTART_NOT_REQUIRED');

        peer.restartRequired = false;

        return { state: peer.state, restartRequired: false };
      }
      if (command === 'initialize') {
        if (peer.state !== 'UNINITIALIZED')
          throw new ApiError('This peer is already initialized.', 409, 'PEER_ALREADY_INITIALIZED');

        const id = Number(input.peerId);
        const threshold = Number(input.threshold);
        const total = Number(input.total);

        if (![id, threshold, total].every(Number.isSafeInteger) || id < 1)
          throw new ApiError('Choose a valid peer identity and quorum.', 400, 'INVALID_INITIALIZATION');
        if (threshold < 1 || total < threshold)
          throw new ApiError('Choose a valid peer identity and quorum.', 400, 'INVALID_INITIALIZATION');
        if (total > 255 || id > total)
          throw new ApiError('Choose a valid peer identity and quorum.', 400, 'INVALID_INITIALIZATION');

        const invalidSinglePeer = threshold === 1 && (id !== 1 || total !== 1);

        if (invalidSinglePeer)
          throw new ApiError('Choose a valid peer identity and quorum.', 400, 'INVALID_INITIALIZATION');

        peer.state = 'SEALED';
        peer.threshold = threshold;
        peer.totalPeers = total;
        peer.keeperId = id;
        peer.sealedBy = 'shamir';
        this.unsealShares.set(text(peer.id), new Set());

        return { threshold, total, shares64: exampleUnsealShares(text(peer.id), total) };
      }
      if (['unseal', 'auto-unseal'].includes(command)) {
        if (peer.state !== 'SEALED')
          throw new ApiError('Only a sealed peer can be unsealed.', 409, 'PEER_STATE_CHANGED');

        const missingUnsealShares =
          command === 'unseal' && (!Array.isArray(input.payloads64) || !input.payloads64.length);

        if (missingUnsealShares) throw new ApiError('Enter unseal shares for this peer.', 400, 'SHARES_REQUIRED');

        if (command === 'unseal') {
          const shares =
            input.reset === true ? new Set<string>() : (this.unsealShares.get(text(peer.id)) ?? new Set<string>());

          for (const share of input.payloads64 as Json[]) shares.add(text(share));

          this.unsealShares.set(text(peer.id), shares);

          const progress = {
            threshold: peer.threshold ?? 2,
            total: peer.totalPeers ?? 3,
            progress: shares.size,
            ready: shares.size >= Number(peer.threshold ?? 2)
          };

          if (!progress.ready) return progress;
        }

        peer.state = 'UNSEALED';
      } else {
        if (peer.state !== 'UNSEALED')
          throw new ApiError('Unseal this peer before performing maintenance.', 409, 'PEER_NOT_READY');

        if (command === 'seal') {
          peer.state = 'SEALED';
          this.unsealShares.set(text(peer.id), new Set());
        }
        if (command === 'rotate') {
          this.peers.forEach((row) => {
            if (row.state !== 'UNINITIALIZED') row.restartRequired = true;
          });

          return null;
        }
        if (command === 'fix') {
          const key = this.keys.find((key) => key.keyId === url.searchParams.get('keyId'));

          return {
            verdict: key ? 'OK' : 'MISSING',
            targetGeneration: key?.generation ?? null,
            versions: key
              ? Object.fromEntries(
                  this.peers.map((row) => [
                    row.keeperId == null ? text(row.id) : String(row.keeperId),
                    { activeGen: key.generation, pendingGen: null }
                  ])
                )
              : {}
          };
        }
        if (command === 'recovery') {
          const helpers = Array.isArray(input.helperIds) ? input.helperIds.map(Number) : [];

          if (
            !(Number(peer.threshold) > 1 && Number(peer.threshold) < Number(peer.totalPeers)) ||
            helpers.length !== peer.threshold
          )
            throw new ApiError(
              'Choose exactly the required number of other peers in identity order.',
              400,
              'INVALID_RECOVERY_HELPERS'
            );
          if (
            new Set(helpers).size !== helpers.length ||
            helpers.some(
              (id, index) =>
                !Number.isSafeInteger(id) ||
                id < 1 ||
                id > Number(peer.totalPeers) ||
                id === peer.keeperId ||
                (index > 0 && id < helpers[index - 1])
            )
          )
            throw new ApiError(
              'Choose exactly the required number of other peers in identity order.',
              400,
              'INVALID_RECOVERY_HELPERS'
            );
          if (
            helpers.some(
              (id) =>
                !this.peers.some(
                  (row) =>
                    row.keeperId === id &&
                    row.state === 'UNSEALED' &&
                    !row.restartRequired &&
                    row.threshold === peer.threshold &&
                    row.totalPeers === peer.totalPeers
                )
            )
          )
            throw new ApiError(
              'The selected helpers must be ready and use the same quorum as this peer.',
              409,
              'HELPER_NOT_READY'
            );

          const key = this.keys.find((key) => key.keyId === input.keyId);

          if (!key) throw new ApiError('The key was not found on the selected helpers.', 404, 'KEY_NOT_FOUND');

          return {
            keyId: key.keyId,
            algorithm: key.algorithm,
            targetPeerId: peer.keeperId ?? 1,
            currentGeneration: key.generation,
            recoveredGenerations: this.promotedKeys.has(key.keyId)
              ? [key.generation]
              : Array.from({ length: key.generation }, (_, index) => index + 1),
            helpers
          };
        }
      }

      return { state: peer.state, completed: true };
    }

    if (command === 'me') return { subject: 'alex.morgan', permissions: [] };
    if (command === 'status')
      return {
        state: peer.state,
        sealedBy: peer.sealedBy ?? null,
        ...(peer.state === 'SEALED'
          ? {
              progress: {
                threshold: peer.threshold ?? 2,
                total: peer.totalPeers ?? 3,
                progress: this.unsealShares.get(text(peer.id))?.size ?? 0,
                ready: false
              }
            }
          : { progress: { ready: peer.state === 'UNSEALED' } })
      };

    if (command === 'controls') {
      if (peer.state === 'UNINITIALIZED')
        throw new ApiError('Initialize this peer first.', 409, 'PEER_NOT_INITIALIZED');

      return {
        id: peer.keeperId == null ? peer.id : String(peer.keeperId),
        state: peer.state === 'UNSEALED' && !peer.restartRequired ? 'READY' : 'NOT_READY',
        threshold: peer.threshold ?? 0,
        totalPeers: peer.totalPeers ?? 0,
        peers:
          Number(peer.totalPeers) === 1
            ? {}
            : Object.fromEntries(
                this.peers
                  .filter((row) => row.id !== peer.id)
                  .map((row) => [
                    row.keeperId == null ? text(row.id) : String(row.keeperId),
                    row.state === 'UNSEALED' && !row.restartRequired ? 'READY' : 'NOT_READY'
                  ])
              )
      };
    }

    if (command === 'capabilities')
      return {
        algorithms: ['ED25519', 'SECP256K1', 'P256'],
        features: ['mandate', 'dry-run', 'recovery', 'authority-x509', 'digital-assets'],
        quorumMode: 'threshold'
      };
    if (command === 'authorization')
      return {
        id: 'OIDC',
        header: 'Authorization',
        clientId: 'tkeeper-ui',
        audience: 'tkeeper',
        discoveryUrl: 'https://sso.example/.well-known/openid-configuration',
        callbackUrl: 'https://keeper.example/ui/callback'
      };
    if (command === 'audit-sinks') return { enabled: true, sinks: [{ id: 'database', available: true }] };
    if (command === 'peer-id') return { serviceId: peer.keeperId ?? -1, result: peer.keeperId ?? null };

    const peerNotReady = command === 'readiness' && (peer.state !== 'UNSEALED' || peer.restartRequired);

    if (peerNotReady)
      throw new ApiError(
        peer.restartRequired
          ? 'Restart this peer before key operations resume.'
          : 'This peer is not ready for key operations.',
        503,
        'NOT_READY'
      );
    if (command === 'ping')
      return { ready: peer.state === 'UNSEALED' && !peer.restartRequired, peerId: peer.keeperId ?? null };
    if (['health', 'readiness'].includes(command)) return null;

    throw new ApiError('System resource not found.', 404, 'NOT_FOUND');
  }

  private demoApproval(): Operation {
    const person = this.approvals.me()[0];

    if (!person) throw new ApiError('Register your passkey first.', 403, 'APPROVER_REGISTRATION_REQUIRED');

    let key = this.keys.find((row) => row.keyId === DEMO_APPROVAL_KEY_ID);

    if (key && !this.demoKeyCreated)
      throw new ApiError('The demo key ID is already in use. Choose another key in Keys.', 409, 'KEY_EXISTS');

    if (!key) {
      key = { keyId: DEMO_APPROVAL_KEY_ID, algorithm: 'ED25519', generation: 1, authorities: ['typed-purchase'] };
      this.keys.unshift(key);
      this.demoKeyCreated = true;
      this.keyAuthorities.set(key.keyId, [
        { id: 'typed-purchase', oci: EXAMPLE_PUBLISHED_REFERENCES['typed-purchase'] }
      ]);
      this.keyPolicies.set(key.keyId, {
        fourEye: { m: 1, n: 1, keys: [{ ref: person.ref }], mode: 'STRICT' },
        allowHistoricalProcess: true
      });
      this.keyOwners.set(key.keyId, 'Demo account');
    }

    const pending = this.operations.find((row) => row.request.keyId === key!.keyId && available(row));

    if (pending) return pending;

    return this.newOperation('dkg', {
      keyId: key.keyId,
      algorithm: key.algorithm,
      mode: 'REFRESH',
      authorities: this.keyAuthorities.get(key.keyId) ?? [],
      policy: this.keyPolicies.get(key.keyId) ?? null,
      assetOwner: this.keyOwners.get(key.keyId) ?? ''
    });
  }

  private expireOperations(): void {
    for (const item of this.operations) {
      if (['WAITING_APPROVALS', 'READY'].includes(item.state) && operationDeadline(item) <= Date.now()) {
        item.state = 'EXPIRED';
        item.version++;
        item.updatedAt = new Date().toISOString();
      }
    }
  }

  private inventory(url: URL): Json {
    const logicalId = url.searchParams.get('logicalId');
    const assetOwner = url.searchParams.get('assetOwner');

    return {
      inventory: {
        generatedAt: new Date().toISOString(),
        peerId: 'node-1',
        threshold: this.threshold,
        totalPeers: this.totalPeers,
        items: this.keys
          .filter(
            (key) =>
              (!logicalId || key.keyId === logicalId) && (!assetOwner || assetOwner === this.keyOwners.get(key.keyId))
          )
          .map((key) => ({
            logicalId: key.keyId,
            status: 'ACTIVE',
            currentGeneration: key.generation,
            algorithm: key.algorithm,
            hasActiveKey: true,
            tampered: false,
            assetOwner: this.keyOwners.get(key.keyId) || null,
            authorities: this.keyAuthorities.get(key.keyId) ?? [],
            policy: this.keyPolicies.get(key.keyId) ?? null,
            createdAt: new Date(Date.now() - 30 * 86400_000).toISOString(),
            updatedAt: new Date().toISOString()
          }))
      },
      nextCursor: null,
      hasMore: false
    };
  }

  private expirations(url: URL): Json {
    const type = url.pathname.endsWith('/process') || url.searchParams.get('type') === 'process' ? 'PROCESS' : 'APPLY';
    const now = Math.floor(Date.now() / 1000);
    const expired = url.pathname.endsWith('/expired');
    const window = Number(url.searchParams.get('windowSec') ?? 2592000);
    const from = Number(url.searchParams.get('from') ?? (expired ? 0 : now));
    const to = Number(url.searchParams.get('to') ?? (expired ? now : now + window));

    return {
      items: this.keys
        .slice(0, 3)
        .map((key, index) => ({
          type,
          logicalId: key.keyId,
          generation: key.generation,
          expiresAt: now + (index === 0 ? -2 : index * 4) * 86400
        }))
        .filter((row) => row.expiresAt >= from && row.expiresAt <= to),
      next: null
    };
  }

  private selectedAuthority(request: JsonObject): JsonObject | null {
    const keyId = text(request.keyId);

    if (!this.keys.some((key) => key.keyId === keyId))
      throw new ApiError('Choose a key that exists in this workspace.', 404, 'KEY_NOT_FOUND');

    const id = text(policyObject(request.command).authorityId, '');
    const authorities = this.keyAuthorities.get(keyId);
    const authority = Array.isArray(authorities) ? authorities.map(policyObject).find((row) => row.id === id) : null;

    if (!authority) throw new ApiError('Choose a signing authority attached to this key.', 422, 'AUTHORITY_NOT_FOUND');

    return authority;
  }

  private commandPreview(request: JsonObject): PolicyPreview | null {
    const authority = this.selectedAuthority(request);

    return authority
      ? this.policies.previewCommand(text(authority.id), text(authority.oci), policyObject(request.command))
      : null;
  }

  private approvalRequirements(type: string, request: JsonObject): Json[] {
    const keyId = text(request.keyId);
    const policy = this.keyPolicies.get(keyId);
    const fourEye =
      policy && typeof policy === 'object' && !Array.isArray(policy) && policy.fourEye ? object(policy.fourEye) : null;
    const requirements: Json[] = [];
    const requiresFourEyeApproval = fourEye && (fourEye.mode !== 'LENIENT' || ['dkg', 'destroy'].includes(type));

    if (requiresFourEyeApproval)
      requirements.push({ threshold: fourEye.m ?? 1, keys: fourEye.keys ?? [], source: 'KEY_POLICY' });
    if (type === 'sign' || type === 'compose') {
      const authority = this.selectedAuthority(request);
      const preview = this.commandPreview(request);

      if (authority && preview)
        requirements.push(...this.policies.previewRequirements(text(authority.id), text(authority.oci), preview));
      else if (authority && this.policies.requiresApprovals(text(authority.id), text(authority.oci)))
        requirements.push({ threshold: 2, keys: EXAMPLE_APPROVAL_KEYS, source: 'AUTHORITY' });
    } else {
      const authorities = this.keyAuthorities.get(keyId);

      if (
        Array.isArray(authorities) &&
        authorities.some((row) => this.policies.requiresApprovals(text(object(row).id), text(object(row).oci)))
      )
        requirements.push({ threshold: 2, keys: EXAMPLE_APPROVAL_KEYS, source: 'AUTHORITY' });
    }

    return requirements;
  }

  async watch(
    _id: string,
    _version: number,
    _onEvent: (event: OperationEvent) => void,
    _signal: AbortSignal
  ): Promise<void> {}
  close(): void {
    this.approvals.close();
  }
}
