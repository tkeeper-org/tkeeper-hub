import {
  DEMO_APPROVER_ID,
  DEMO_APPROVAL_STORAGE_KEY,
  REGISTRATION_TTL_MS,
  WEBAUTHN_ALGORITHM,
  WEBAUTHN_FLAGS
} from '../constant/approval.ts';
import { EXAMPLE_APPROVAL_KEYS } from '../constant/example.ts';
import { ApiError } from '../../../../src/exception/ApiError.ts';
import type { ApprovalStatus } from '../../../../src/model/approval.ts';
import type {
  DemoApprovalChallenge,
  DemoCollectedApproval,
  DemoInvitation,
  DemoPasskey,
  DemoRegistration
} from '../model/approval.ts';
import type { Json, JsonObject, Operation } from '../../../../src/model/hub.ts';
import { checkAuthenticatorData, checkClientData, verifyDemoAssertion } from '../util/demo-webauthn.ts';
import { object, text } from '../../../../src/util/json.ts';
import { available } from '../../../../src/util/operation.ts';
import { decodeBase64Url, encodeBase64Url, hex, randomChallenge, sha256 } from '../../../../src/util/webauthn.ts';

export class ExampleApprovals {
  private readonly invitations = new Map<string, DemoInvitation>();
  private readonly challenges = new Map<string, DemoApprovalChallenge>();
  private readonly received = new Map<string, Map<string, DemoCollectedApproval>>();
  private rows: JsonObject[] = EXAMPLE_APPROVAL_KEYS.map((credential, index) => ({
    id: ['treasury-01', 'security-01', 'operations-01'][index],
    ref: `${['treasury-01', 'security-01', 'operations-01'][index]}@sha256:${['a', 'b', 'd'][index].repeat(64)}`,
    metadataRevision: 1,
    credential: { type: 'SIGNATURE', ...credential },
    metadata: { displayName: ['Treasury service', 'Security service', 'Operations service'][index] }
  }));
  private passkey: DemoPasskey | null = null;
  private closed = false;
  private registering = false;
  readonly origin: string;

  constructor(origin = globalThis.location?.origin ?? 'http://localhost:4173') {
    this.origin = new URL(origin).origin;
    this.sync();
  }

  me(): JsonObject[] {
    this.sync();

    return this.rows.filter((row) => row.ref === this.passkey?.ref);
  }

  track(operationId: string): void {
    this.received.set(operationId, new Map());
  }

  async registry(
    route: string,
    method: string,
    input: JsonObject,
    match?: string,
    params?: URLSearchParams
  ): Promise<{ body: Json; etag: string | null }> {
    const work = () => this.registryRequest(route, method, input, match, params);

    return globalThis.navigator?.locks ? navigator.locks.request(DEMO_APPROVAL_STORAGE_KEY, work) : work();
  }

  private async registryRequest(
    route: string,
    method: string,
    input: JsonObject,
    match?: string,
    params?: URLSearchParams
  ): Promise<{ body: Json; etag: string | null }> {
    this.sync();

    if (route === '/v1/approvers/capabilities' && method === 'GET')
      return { body: { canRegister: true, canEditMetadata: true }, etag: null };
    if (route === '/v1/approvers/invitations' && method === 'POST')
      return { body: await this.invite(input), etag: null };
    if (route === '/v1/approvers/invitations' && method === 'GET')
      return {
        body: {
          items: Array.from(this.invitations.values()).map((invite) => this.invitationView(invite)),
          nextCursor: null
        },
        etag: null
      };
    if (route.startsWith('/v1/approvers/invitations/') && method === 'GET')
      return { body: this.invitationView(await this.invitation(decodeURIComponent(route.split('/')[4]))), etag: null };
    if (route === '/v1/approvers/me' && method === 'GET')
      return { body: { items: this.me(), nextCursor: null }, etag: null };
    if (route.endsWith('/webauthn/registration/options') && method === 'POST')
      return { body: await this.registrationOptions(input), etag: null };
    if (route.endsWith('/webauthn/registration/finish') && method === 'POST')
      return { body: await this.finishRegistration(input), etag: '"1"' };
    if (route === '/v1/approvers' && method === 'GET')
      return {
        body: {
          items: this.rows.filter(
            (row) =>
              (!params?.get('type') || object(row.credential).type === params.get('type')) &&
              (!params?.get('id') || row.id === params.get('id'))
          ),
          nextCursor: null
        },
        etag: null
      };

    if (route === '/v1/approvers' && method === 'POST') {
      const credential = object(input.credential);

      if (credential.type !== 'SIGNATURE')
        throw new ApiError('Register a person with their passkey.', 400, 'WEBAUTHN_REGISTRATION_REQUIRED');

      const id = text(input.id, '').trim();
      const key = text(credential.publicKey64, '');
      const lengths: Record<string, number> = { ED25519: 32, P256: 33, SECP256K1: 33 };
      let bytes = '';

      try {
        bytes = atob(key);
      } catch {}

      if (!id || !lengths[text(credential.algorithm)])
        throw new ApiError('Enter a valid public key for the selected algorithm.', 400, 'INVALID_APPROVER');
      if (
        bytes.length !== lengths[text(credential.algorithm)] &&
        !(credential.algorithm !== 'ED25519' && bytes.length === 65)
      )
        throw new ApiError('Enter a valid public key for the selected algorithm.', 400, 'INVALID_APPROVER');
      if (this.rows.some((row) => row.id === id))
        throw new ApiError('This approver ID is already registered.', 409, 'APPROVER_EXISTS');

      const digest = hex(await sha256(new TextEncoder().encode(JSON.stringify(credential))));
      const row = {
        ...input,
        id,
        ref: `${id}@sha256:${digest}`,
        metadataRevision: 1,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      this.rows.push(row);
      this.persist();

      return { body: row, etag: '"1"' };
    }

    const ref = decodeURIComponent(route.split('/')[3]);
    const row = this.rows.find((item) => item.ref === ref || item.id === ref);

    if (!row) throw new ApiError('Approver not found.', 404, 'NOT_FOUND');

    if (method === 'PUT' && route.endsWith('/metadata')) {
      if (match !== `"${row.metadataRevision}"`)
        throw new ApiError('This approver changed. Reload before saving.', 412, 'METADATA_CONFLICT');

      row.metadata = input.metadata ?? {};
      row.metadataRevision = Number(row.metadataRevision) + 1;
      row.updatedAt = Date.now();
    } else if (method !== 'GET') throw new ApiError('Approver action not found.', 404, 'NOT_FOUND');

    this.persist();

    return { body: row, etag: `"${row.metadataRevision}"` };
  }

  status(item: Operation): ApprovalStatus {
    this.sync();

    const received = this.received.get(item.operationId) ?? new Map<string, DemoCollectedApproval>();
    const requirements = item.requirements.map((value) => {
      const group = object(value);
      const keys = Array.isArray(group.keys) ? group.keys.map(object) : [];
      const approvers = [
        ...new Map(
          keys
            .map((key) => {
              const row = this.rows.find(
                (row) =>
                  row.ref === key.ref ||
                  (!key.ref &&
                    object(row.credential).algorithm === key.algorithm &&
                    object(row.credential).publicKey64 === key.publicKey64)
              );

              return {
                ref: text(row?.ref, text(key.ref, JSON.stringify(key))),
                displayName: row
                  ? text(object(row.metadata).displayName, text(row.id))
                  : text(key.ref, 'External credential').split('@')[0],
                type: row ? text(object(row.credential).type) : key.webAuthn ? 'WEBAUTHN' : 'SIGNATURE',
                received: received.has(text(row?.ref, text(key.ref, '')))
              };
            })
            .map((person) => [person.ref, person])
        ).values()
      ];

      return {
        threshold: group.threshold ?? 0,
        total: approvers.length,
        received: approvers.filter((row) => row.received).length,
        approvers
      };
    });
    const eligible = Boolean(
      this.passkey && requirements.some((group) => group.approvers.some((row) => row.ref === this.passkey!.ref))
    );
    const needsPerson = requirements.some((group) => group.approvers.some((row) => row.type === 'WEBAUTHN'));
    const receivedByMe = Boolean(this.passkey && received.has(this.passkey.ref));
    const active = !this.closed && available(item);
    const complete = this.complete(requirements);
    const row = this.me()[0];

    return {
      canApprove: active && eligible && !receivedByMe && !complete,
      canExecute: active && complete && !item.automaticExecution,
      canCancel: active,
      canPrepare: false,
      receivedByMe,
      reason: !active
        ? 'OPERATION_NOT_AVAILABLE'
        : receivedByMe
          ? 'ALREADY_RECEIVED'
          : eligible
            ? null
            : !this.passkey && needsPerson
              ? 'APPROVER_REGISTRATION_REQUIRED'
              : 'NOT_ELIGIBLE',
      credentials:
        eligible && row && this.passkey
          ? [
              {
                ref: this.passkey.ref,
                fingerprint: this.passkey.fingerprint,
                displayName: text(object(row.metadata).displayName, 'Your passkey')
              }
            ]
          : [],
      approvalExpiresAt: item.approvalExpiresAt ?? null,
      serverTime: new Date(Date.now()).toISOString(),
      requirements: !active && !this.received.has(item.operationId) ? item.requirements.map(object) : requirements
    };
  }

  options(item: Operation, ref: string): JsonObject {
    if (!this.status(item).canApprove || !this.passkey)
      throw new ApiError('You cannot approve this request.', 403, 'NOT_ELIGIBLE');
    if (ref !== this.passkey.ref) throw new ApiError('You cannot approve this request.', 403, 'NOT_ELIGIBLE');

    this.prune();

    const approvalId = crypto.randomUUID();
    const challenge = randomChallenge();
    const expiresAt = Date.parse(item.approvalExpiresAt ?? item.expiresAt);

    this.challenges.set(approvalId, {
      operationId: item.operationId,
      context: this.context(item),
      ref,
      challenge,
      expiresAt
    });

    return {
      approvalId,
      fingerprint: this.passkey.fingerprint,
      expiresAt,
      publicKey: {
        challenge,
        rpId: new URL(this.origin).hostname,
        allowCredentials: [{ type: 'public-key', id: this.passkey.credentialId }],
        userVerification: 'required',
        timeout: Math.max(1, Math.min(Date.parse(item.expiresAt), expiresAt) - Date.now())
      }
    };
  }

  async approve(item: Operation, input: JsonObject): Promise<ApprovalStatus> {
    const id = text(input.approvalId, '');
    const session = this.challenges.get(id);

    this.challenges.delete(id);

    if (!session || session.operationId !== item.operationId)
      throw new ApiError('The approval expired or changed. Try again.', 409, 'APPROVAL_CHANGED');
    if (session.context !== this.context(item) || session.expiresAt <= Date.now())
      throw new ApiError('The approval expired or changed. Try again.', 409, 'APPROVAL_CHANGED');
    if (!this.passkey || session.ref !== this.passkey.ref)
      throw new ApiError('The approval expired or changed. Try again.', 409, 'APPROVAL_CHANGED');
    if (!this.status(item).canApprove)
      throw new ApiError('The approval expired or changed. Try again.', 409, 'APPROVAL_CHANGED');

    const credential = structuredClone(object(input.credential));
    const received = this.received.get(item.operationId) ?? new Map<string, DemoCollectedApproval>();

    received.set(this.passkey.ref, { session, credential });
    this.received.set(item.operationId, received);

    const updated = this.status(item);

    if (this.complete(updated.requirements)) item.state = 'READY';

    item.version++;
    item.updatedAt = new Date().toISOString();

    return this.status(item);
  }

  private complete(requirements: ApprovalStatus['requirements']): boolean {
    return requirements.length > 0 && requirements.every((group) => {
      const { threshold, received } = group;

      return typeof threshold === 'number' && Number.isSafeInteger(threshold) && threshold > 0
        && typeof received === 'number' && received >= threshold;
    });
  }

  async verifyExecution(item: Operation): Promise<void> {
    const collected = this.received.get(item.operationId);

    if (!collected?.size || !this.passkey) throw new Error('Approvals are missing.');
    if (this.closed) throw new Error('Approvals are missing.');

    for (const [ref, proof] of collected) {
      if (ref !== this.passkey.ref || proof.session.context !== this.context(item))
        throw new Error('The collected approval is not valid for this request.');
      if (proof.session.expiresAt <= Date.now())
        throw new Error('The collected approval is not valid for this request.');

      const count = await verifyDemoAssertion(proof.credential, this.passkey, proof.session.challenge, this.origin);

      if (proof.session.expiresAt <= Date.now()) throw new Error('The collected approval expired.');

      this.passkey.signCount = Math.max(this.passkey.signCount, count);
    }

    this.persist();
  }

  close(): void {
    this.closed = true;
    this.challenges.clear();
    this.received.clear();
    this.passkey = null;
  }

  private async registrationOptions(input: JsonObject): Promise<JsonObject> {
    if (this.closed || this.passkey)
      throw new ApiError('Your passkey is already registered. Reset the demo to start again.', 409, 'APPROVER_EXISTS');

    const invitationToken = text(input.invitationToken, '');

    const invite = await this.invitation(invitationToken);

    if (Object.keys(input).some((key) => key !== 'invitationToken'))
      throw new ApiError('Use the invitation provided by your administrator.', 400, 'INVALID_REGISTRATION');
    if (invite.state !== 'PENDING')
      throw new ApiError('This invitation has already been used.', 409, 'INVITATION_USED');
    if (!invite.registration || invite.expiresAt <= Date.now())
      throw new ApiError('This invitation expired. Ask your administrator for a new link.', 410, 'INVITATION_EXPIRED');

    const { registrationId, expiresAt, publicKey } = invite.registration;

    return {
      registrationId,
      expiresAt,
      serverTime: new Date(Date.now()).toISOString(),
      publicKey: { ...publicKey, timeout: expiresAt - Date.now() }
    };
  }

  private async finishRegistration(input: JsonObject): Promise<JsonObject> {
    if (Object.keys(input).some((key) => !['invitationToken', 'credential'].includes(key)))
      throw new ApiError(
        'Use the invitation and browser credential to finish registration.',
        400,
        'INVALID_REGISTRATION'
      );

    const invite = await this.invitation(text(input.invitationToken, ''));

    const credential = object(input.credential);
    const response = object(credential.response);

    const credentialDigest = hex(await sha256(new TextEncoder().encode(JSON.stringify(credential))));

    if (invite.state === 'REGISTERED') {
      const existing = this.rows.find((row) => row.ref === invite.completedRef);

      if (existing && invite.completedCredentialDigest === credentialDigest) return existing;

      throw new ApiError('This invitation has already been used.', 409, 'INVITATION_USED');
    }

    const session = invite.registration;

    if (!session || session.expiresAt <= Date.now())
      throw new ApiError('Start passkey registration again.', 409, 'REGISTRATION_EXPIRED');
    if (this.closed || this.passkey)
      throw new ApiError('Start passkey registration again.', 409, 'REGISTRATION_EXPIRED');
    if (this.registering) throw new ApiError('Start passkey registration again.', 409, 'REGISTRATION_EXPIRED');

    this.registering = true;

    try {
      checkClientData(credential, 'webauthn.create', session.challenge, this.origin);

      const authData = new Uint8Array(
        await checkAuthenticatorData(text(response.authenticatorData, ''), new URL(this.origin).hostname)
      );

      if (response.publicKeyAlgorithm !== WEBAUTHN_ALGORITHM || authData.length < 55)
        throw new Error('Use a browser that supports passkey public key export.');
      if (!(authData[32] & WEBAUTHN_FLAGS.ATTESTED))
        throw new Error('Use a browser that supports passkey public key export.');

      const length = new DataView(authData.buffer).getUint16(53);

      if (!length || authData.length <= 55 + length) throw new Error('Invalid passkey credential.');
      if (encodeBase64Url(authData.slice(55, 55 + length).buffer) !== credential.rawId)
        throw new Error('Invalid passkey credential.');

      const spki = decodeBase64Url(text(response.publicKey, ''));

      await crypto.subtle.importKey('spki', spki, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);

      const fingerprint = hex(await sha256(spki));
      const ref = `${DEMO_APPROVER_ID}@sha256:${fingerprint}`;

      if (this.closed || session.expiresAt <= Date.now()) throw new Error('Start passkey registration again.');

      this.passkey = {
        ref,
        fingerprint,
        credentialId: text(credential.rawId),
        userHandle: session.userHandle,
        publicKey64: text(response.publicKey),
        signCount: new DataView(authData.buffer).getUint32(33),
        backupEligible: Boolean(authData[32] & WEBAUTHN_FLAGS.BACKUP_ELIGIBLE)
      };

      const row = {
        id: DEMO_APPROVER_ID,
        ref,
        fingerprint,
        credential: { type: 'WEBAUTHN', credentialId: credential.rawId, userHandle: session.userHandle },
        metadata: session.metadata,
        metadataRevision: 1,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      this.rows.push(row);
      invite.state = 'REGISTERED';
      invite.completedCredentialDigest = credentialDigest;
      invite.completedRef = ref;
      this.persist();

      return row;
    } catch (failure) {
      throw new ApiError(
        failure instanceof Error ? failure.message : 'Passkey registration failed.',
        400,
        'INVALID_REGISTRATION'
      );
    } finally {
      this.registering = false;
    }
  }

  private async invite(input: JsonObject): Promise<JsonObject> {
    const metadata = object(input.metadata);

    if (!text(metadata.displayName, '').trim() || Object.values(metadata).some((value) => typeof value !== 'string'))
      throw new ApiError('Enter the person’s name.', 400, 'NAME_REQUIRED');

    const token = randomChallenge();
    const challenge = randomChallenge();
    const userHandle = randomChallenge();
    const expiresAt = Date.now() + REGISTRATION_TTL_MS;

    const publicKey = {
      challenge,
      rp: { id: new URL(this.origin).hostname, name: 'TKeeper Hub demo' },
      user: { id: userHandle, name: DEMO_APPROVER_ID, displayName: text(metadata.displayName) },
      pubKeyCredParams: [{ type: 'public-key', alg: WEBAUTHN_ALGORITHM }],
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      attestation: 'none',
      timeout: REGISTRATION_TTL_MS
    };
    const registration: DemoRegistration = {
      registrationId: crypto.randomUUID(),
      challenge,
      userHandle,
      metadata,
      expiresAt,
      publicKey
    };
    const invite: DemoInvitation = {
      invitationId: crypto.randomUUID(),
      metadata,
      expiresAt,
      state: 'PENDING',
      registration
    };

    this.invitations.set(await this.tokenHash(token), invite);
    this.persist();

    return { ...this.invitationView(invite), token };
  }

  private async invitation(token: string): Promise<DemoInvitation> {
    if (!token)
      throw new ApiError('Use the invitation link provided by your administrator.', 403, 'INVITATION_REQUIRED');

    const invite = this.invitations.get(await this.tokenHash(token));

    if (!invite)
      throw new ApiError(
        'This invitation could not be found. Ask your administrator for a new link.',
        404,
        'INVITATION_NOT_FOUND'
      );

    return invite;
  }

  private invitationView(invite: DemoInvitation): JsonObject {
    const state =
      invite.state === 'REGISTERED'
        ? 'REGISTERED'
        : invite.expiresAt <= Date.now() || !invite.registration
          ? 'EXPIRED'
          : 'PENDING';

    return {
      invitationId: invite.invitationId,
      metadata: invite.metadata,
      expiresAt: new Date(invite.expiresAt).toISOString(),
      serverTime: new Date(Date.now()).toISOString(),
      state,
      reason: state === 'EXPIRED' ? 'INVITATION_EXPIRED' : null
    };
  }

  private async tokenHash(token: string): Promise<string> {
    return hex(await sha256(new TextEncoder().encode(token)));
  }

  private sync(): void {
    if (this.closed) return;

    try {
      const stored = globalThis.localStorage?.getItem(DEMO_APPROVAL_STORAGE_KEY);

      if (!stored) return;

      const data = JSON.parse(stored);

      if (!Array.isArray(data.rows) || !Array.isArray(data.invitations)) return;

      this.rows = data.rows;
      this.passkey = data.passkey;
      this.invitations.clear();

      for (const [hash, invite] of data.invitations) this.invitations.set(hash, invite);
    } catch {}
  }

  private persist(): void {
    try {
      globalThis.localStorage?.setItem(
        DEMO_APPROVAL_STORAGE_KEY,
        JSON.stringify({ rows: this.rows, passkey: this.passkey, invitations: Array.from(this.invitations) })
      );
    } catch {}
  }

  private context(item: Operation): string {
    return JSON.stringify([item.request, item.requirements, item.expiresAt, item.approvalExpiresAt]);
  }

  private prune(): void {
    for (const [id, session] of this.challenges) if (session.expiresAt <= Date.now()) this.challenges.delete(id);
  }
}
