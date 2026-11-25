import { KEY_ID_PATTERN, MAX_RESPONSE_BYTES, TOKEN_WHITESPACE } from '../constant/ui.ts';
import type { Json, JsonObject, Operation } from '../model/hub.ts';
import { object, parseJson } from './json.ts';

export function verificationRequest(input: Json): JsonObject {
  const row = object(input);

  if (
    Object.keys(row).some((key) => !['keyId', 'command', 'signature64', 'generation', 'tweak'].includes(key)) ||
    typeof row.keyId !== 'string'
  )
    throw new Error('Choose a signed request downloaded from a completed signing operation.');
  if (row.keyId.length > 255 || !KEY_ID_PATTERN.test(row.keyId))
    throw new Error('Choose a signed request downloaded from a completed signing operation.');

  const command = object(row.command);

  if (Object.keys(command).some((key) => !['type', 'artifact'].includes(key)) || typeof command.type !== 'string')
    throw new Error('The signed request is missing its request type.');
  if (!command.type.trim()) throw new Error('The signed request is missing its request type.');

  object(command.artifact);

  if (typeof row.signature64 !== 'string' || !row.signature64)
    throw new Error('The signed request is missing its signature.');
  if (TOKEN_WHITESPACE.test(row.signature64)) throw new Error('The signed request is missing its signature.');

  try {
    if (!atob(row.signature64)) throw new Error();
  } catch {
    throw new Error('The signed request contains an unreadable signature.');
  }

  const invalidGeneration =
    row.generation !== undefined && (!Number.isSafeInteger(row.generation) || Number(row.generation) < 1);

  if (invalidGeneration) throw new Error('The signed request contains an invalid key generation.');

  const invalidTweak = row.tweak !== undefined && (typeof row.tweak !== 'string' || !row.tweak.trim());

  if (invalidTweak) throw new Error('The signed request contains an invalid key tweak.');
  if (new TextEncoder().encode(JSON.stringify(row)).length > MAX_RESPONSE_BYTES)
    throw new Error('This signed request exceeds the file size limit.');

  return row;
}

export function readSignedRequest(source: string): JsonObject {
  try {
    return verificationRequest(parseJson(source, MAX_RESPONSE_BYTES));
  } catch (failure) {
    throw new Error(
      failure instanceof Error && failure.message !== 'The server returned an invalid response.'
        ? failure.message
        : 'Choose a signed request downloaded from a completed signing operation.'
    );
  }
}

export function signedRequestFile(value: Operation): JsonObject | null {
  if (value.type !== 'sign' || value.state !== 'SUCCEEDED') return null;
  if (!value.response || typeof value.response !== 'object') return null;
  if (Array.isArray(value.response)) return null;

  return signedCommandFile(value.request, value.response);
}

export function signedCommandFile(input: JsonObject, responseBody: Json): JsonObject | null {
  if (!responseBody || typeof responseBody !== 'object') return null;
  if (Array.isArray(responseBody)) return null;

  const command = input.command;

  if (!command || typeof command !== 'object') return null;
  if (Array.isArray(command)) return null;

  const response = responseBody;
  const request: JsonObject = {
    keyId: input.keyId ?? null,
    command: { type: command.type ?? null, artifact: command.artifact ?? null },
    signature64: response.signature64 ?? null
  };

  if (response.generation !== undefined) request.generation = response.generation;
  if (input.tweak !== undefined) request.tweak = input.tweak;

  try {
    return verificationRequest(request);
  } catch {
    return null;
  }
}
