import type { ApiResult, Hub, JsonObject } from '../model/hub.ts';
import { object, text } from '../util/json.ts';
import { assertionOptions, creationOptions, encodeBase64Url } from '../util/webauthn.ts';
import { MAX_REGISTRATION_TIMEOUT_MS } from '../constant/approval.ts';
import { ApiError } from '../exception/ApiError.ts';
import { WebAuthnCancelledError } from '../exception/WebAuthnCancelledError.ts';

function checkSupport(): void {
  const supported = globalThis.isSecureContext && globalThis.PublicKeyCredential && navigator.credentials;

  if (supported) return;

  throw new Error('Open this page on localhost or HTTPS in a browser that supports passkeys.');
}

async function browserCredential(request: () => Promise<Credential | null>): Promise<PublicKeyCredential> {
  try {
    const result = await request();

    if (result?.type === 'public-key') return result as PublicKeyCredential;
  } catch (failure) {
    if (!(failure instanceof DOMException) || !['NotAllowedError', 'AbortError'].includes(failure.name)) throw failure;
  }

  throw new WebAuthnCancelledError('Passkey confirmation was cancelled. You can try again.');
}

export async function registerSecurityKey(
  hub: Hub,
  details: JsonObject,
  signal?: AbortSignal,
  onPrepared?: (body: JsonObject) => void
): Promise<ApiResult> {
  checkSupport();

  const response = await hub.request('/v1/approvers/webauthn/registration/options', {
    method: 'POST',
    body: details,
    signal
  });

  const options = object(response.body);
  const result = await registrationCredential(options, signal);

  const attestation = result.response as AuthenticatorAttestationResponse;

  const credential: JsonObject = {
    id: result.id,
    rawId: encodeBase64Url(result.rawId),
    type: result.type,
    response: {
      clientDataJSON: encodeBase64Url(attestation.clientDataJSON),
      attestationObject: encodeBase64Url(attestation.attestationObject),
      transports: attestation.getTransports?.() ?? []
    },
    clientExtensionResults: result.getClientExtensionResults() as unknown as JsonObject
  };

  if (result.authenticatorAttachment) credential.authenticatorAttachment = result.authenticatorAttachment;

  if (hub.example) {
    const key = attestation.getPublicKey?.();

    if (!key || !attestation.getAuthenticatorData)
      throw new Error('Use an up-to-date browser that supports passkey public key export.');

    Object.assign(object(credential.response), {
      publicKey: encodeBase64Url(key),
      publicKeyAlgorithm: attestation.getPublicKeyAlgorithm(),
      authenticatorData: encodeBase64Url(attestation.getAuthenticatorData())
    });
  }

  const body = { invitationToken: details.invitationToken ?? null, credential };

  onPrepared?.(body);

  return finishSecurityKeyRegistration(hub, body, signal);
}

export async function finishSecurityKeyRegistration(
  hub: Hub,
  body: JsonObject,
  signal?: AbortSignal
): Promise<ApiResult> {
  const result = await hub.request('/v1/approvers/webauthn/registration/finish', { method: 'POST', body, signal });

  try {
    const row = object(result.body);

    if (!text(row.ref, '') || object(row.credential).type !== 'WEBAUTHN') throw new Error('Invalid enrollment result.');
  } catch {
    throw new ApiError(
      'Registration could not be confirmed. Check its status before trying again.',
      result.status,
      'INVALID_RESPONSE',
      true
    );
  }

  return result;
}

async function registrationCredential(options: JsonObject, signal?: AbortSignal): Promise<PublicKeyCredential> {
  const serverTime = typeof options.serverTime === 'string' ? Date.parse(options.serverTime) : NaN;

  if (!Number.isFinite(serverTime) || !Number.isSafeInteger(options.expiresAt))
    throw new Error('The invitation deadline could not be checked.');

  const remaining = Number(options.expiresAt) - serverTime;

  if (remaining <= 0) throw new Error('This invitation expired. Ask your administrator for a new link.');

  const deadline = AbortSignal.timeout(Math.min(remaining, MAX_REGISTRATION_TIMEOUT_MS));
  const browserSignal = AbortSignal.any([deadline, ...(signal ? [signal] : [])]);

  const publicKey = creationOptions(object(options.publicKey));

  publicKey.timeout = Math.min(publicKey.timeout ?? remaining, remaining);

  try {
    return await browserCredential(() => navigator.credentials.create({ publicKey, signal: browserSignal }));
  } catch (failure) {
    if (deadline.aborted && !signal?.aborted)
      throw new Error('This invitation expired. Ask your administrator for a new link.');

    throw failure;
  }
}

export async function approveWithPasskey(
  hub: Hub,
  operationId: string,
  ref: string,
  signal?: AbortSignal
): Promise<ApiResult> {
  checkSupport();

  const path = `/v1/operations/${encodeURIComponent(operationId)}/approvals/webauthn`;
  const response = await hub.request(`${path}/options`, { method: 'POST', body: { ref }, signal });

  const options = object(response.body);

  const result = await browserCredential(() =>
    navigator.credentials.get({ publicKey: assertionOptions(object(options.publicKey)), signal })
  );

  const assertion = result.response as AuthenticatorAssertionResponse;

  const credential: JsonObject = {
    id: result.id,
    rawId: encodeBase64Url(result.rawId),
    type: result.type,
    response: {
      clientDataJSON: encodeBase64Url(assertion.clientDataJSON),
      authenticatorData: encodeBase64Url(assertion.authenticatorData),
      signature: encodeBase64Url(assertion.signature),
      userHandle: assertion.userHandle ? encodeBase64Url(assertion.userHandle) : null
    },
    clientExtensionResults: result.getClientExtensionResults() as unknown as JsonObject
  };

  if (result.authenticatorAttachment) credential.authenticatorAttachment = result.authenticatorAttachment;

  return hub.request(path, { method: 'POST', body: { approvalId: text(options.approvalId), credential }, signal });
}
