import { NATIVE_EVM_ADDRESS } from '../constant/policy-native-config.ts';
import { EVM_AUTHORIZATION_NONCE, EVM_ZERO_ADDRESS, MAX_EVM_INTEGER_DIGITS, UNSIGNED_QUANTITY } from '../constant/transaction-preview.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type { EvmAuthorizationDetails } from '../model/review.ts';
import { isJsonNumber, jsonNumberSource } from './json-number.ts';
import { object } from './json.ts';
import { evmNetworkName } from './evm-review.ts';

const dateTime = new Intl.DateTimeFormat('en', {
  year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
  timeZone: 'UTC', timeZoneName: 'short'
});

export function evmAuthorizationDetails(command: JsonObject): EvmAuthorizationDetails | null {
  try {
    switch (command.type) {
      case 'evm.2612': return permit(record(command.artifact, ['permit']).permit);
      case 'evm.3009': return authorization(record(command.artifact, ['authorization']).authorization);
      case 'evm.7702': return delegation(record(command.artifact, ['authorization']).authorization);
      default: return null;
    }
  } catch {
    return null;
  }
}

function permit(value: Json): EvmAuthorizationDetails {
  const fields = record(value, ['domain', 'owner', 'spender', 'value', 'nonce', 'deadline']);

  return {
    title: 'Approve spending',
    amount: { value: formattedAmount(fields.value), label: 'Allowance in token base units' },
    main: { spender: address(fields.spender), owner: address(fields.owner) },
    validity: { deadline: time(fields.deadline) },
    contract: { ...tokenContract(fields.domain), nonce: integer(fields.nonce) }
  };
}

function authorization(value: Json): EvmAuthorizationDetails {
  const operation = object(value).operation;

  if (operation === 'cancelAuthorization') {
    const fields = record(value, ['operation', 'domain', 'authorizer', 'nonce']);

    return {
      title: 'Cancel authorization',
      main: { authorizer: address(fields.authorizer), nonce: nonce(fields.nonce) },
      contract: tokenContract(fields.domain)
    };
  }

  if (operation !== 'transferWithAuthorization' && operation !== 'receiveWithAuthorization')
    throw new Error('Unknown authorization operation.');

  const fields = record(value, ['operation', 'domain', 'from', 'to', 'value', 'validAfter', 'validBefore', 'nonce']);
  const recipientOnly = operation === 'receiveWithAuthorization';

  return {
    title: recipientOnly ? 'Authorize receipt' : 'Authorize transfer',
    amount: { value: formattedAmount(fields.value), label: 'Amount in token base units' },
    main: { recipient: address(fields.to), sender: address(fields.from), submitter: recipientOnly ? 'Recipient only' : null },
    validity: { validAfter: time(fields.validAfter), validBefore: time(fields.validBefore) },
    contract: { ...tokenContract(fields.domain), nonce: nonce(fields.nonce) }
  };
}

function delegation(value: Json): EvmAuthorizationDetails {
  const fields = record(value, ['chainId', 'address', 'nonce']);
  const delegate = address(fields.address);
  const chainId = integer(fields.chainId);
  const revoke = delegate === EVM_ZERO_ADDRESS;

  return {
    title: revoke ? 'Revoke delegation' : 'Delegate account',
    main: { delegateContract: revoke ? null : delegate, network: chainId === '0' ? 'All chains' : chain(chainId), nonce: integer(fields.nonce) }
  };
}

function tokenContract(value: Json): JsonObject {
  const fields = record(value, ['verifyingContract', 'chainId', 'name', 'version']);

  return {
    contract: address(fields.verifyingContract), network: chain(integer(fields.chainId)),
    domainName: string(fields.name), domainVersion: string(fields.version)
  };
}

function chain(id: string): string {
  const name = evmNetworkName(id);

  return name ? `${name} · Chain ${id}` : `Chain ${id}`;
}

function record(value: Json, names: string[]): JsonObject {
  const fields = object(value);

  if (Object.keys(fields).length !== names.length || !names.every((name) => Object.hasOwn(fields, name)))
    throw new Error('Unexpected authorization fields.');

  return fields;
}

function string(value: Json): string {
  if (typeof value !== 'string') throw new Error('Expected text.');

  return value;
}

function address(value: Json): string {
  const name = string(value);

  if (!NATIVE_EVM_ADDRESS.test(name)) throw new Error('Expected an EVM address.');

  return name;
}

function nonce(value: Json): string {
  const id = string(value);

  if (!EVM_AUTHORIZATION_NONCE.test(id)) throw new Error('Expected an authorization nonce.');

  return id;
}

function integer(value: Json): string {
  const source = isJsonNumber(value) ? jsonNumberSource(value) : string(value);

  if (source.length > MAX_EVM_INTEGER_DIGITS || !UNSIGNED_QUANTITY.test(source)) throw new Error('Expected an unsigned EVM integer.');

  return BigInt(source).toString();
}

function formattedAmount(value: Json): string {
  return BigInt(integer(value)).toLocaleString('en');
}

function time(value: Json): string {
  const seconds = integer(value);
  const date = new Date(Number(seconds) * 1000);

  return Number.isFinite(date.getTime()) ? dateTime.format(date) : `${seconds} Unix seconds`;
}
