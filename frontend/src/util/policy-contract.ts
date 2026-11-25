import type { Json, JsonObject } from '../model/hub.ts';
import { policyObject } from './policy-document.ts';

export function contractFunctionRows(value: Json | undefined): JsonObject[] {
  if (Array.isArray(value)) return value.map(policyObject);

  return Object.entries(policyObject(value)).map(([signature, row]) => ({
    ...policyObject(row),
    signature: policyObject(row).signature ?? signature
  }));
}

export function contractArgumentTypes(signature: string): string[] {
  signature = signature.replaceAll(' ', '');

  const open = signature.indexOf('(');

  if (open < 1 || !signature.endsWith(')')) return [];

  const content = signature.slice(open + 1, -1).trim();

  if (!content) return [];

  return content.split(',').map((type) => type.trim());
}

export function contractEffectSources(argumentsList: string[]): Array<{ value: string; label: string }> {
  return [
    ...argumentsList.filter(Boolean).map((name) => ({ value: '$' + name, label: 'Argument · ' + name })),
    ...[
      'to',
      'value',
      'chainId',
      'nonce',
      'gasLimit',
      'gasPrice',
      'maxFeePerGas',
      'maxPriorityFeePerGas',
      'data',
      'selector',
      'type'
    ].map((name) => ({ value: '$transaction.' + name, label: 'Transaction · ' + name })),
    ...['contract', 'function', 'signature', 'selector'].map((name) => ({
      value: '$call.' + name,
      label: 'Contract call · ' + name
    }))
  ];
}

export function contractEffectReferenceExists(value: Json, argumentsList: string[]): boolean {
  if (typeof value !== 'string' || !value.startsWith('$')) return true;
  if (value.startsWith('$$')) return true;

  let path = value.slice(1);

  if (!path.includes('.')) return argumentExists(path, argumentsList);

  if (path.startsWith('arguments.')) path = 'call.' + path;

  const parts = path.split('.');

  if (parts[0] === 'call' && parts[1] === 'arguments')
    return parts.length === 2 || (parts.length === 3 && argumentExists(parts[2], argumentsList));

  if (parts[0] === 'tx') parts[0] = 'transaction';

  return parts.length === 2 && contractEffectSources([]).some((source) => source.value === '$' + parts.join('.'));
}

function argumentExists(name: string, names: string[]): boolean {
  if (names.includes(name)) return true;

  const position = Number(name);

  return Number.isSafeInteger(position) && position >= 0 && position < names.length && String(position) === name;
}

export function renameContractArgument(effects: JsonObject[], previous: string, next: string): JsonObject[] {
  if (!previous || !next) return effects;
  if (previous === next) return effects;
  if (Number.isSafeInteger(Number(previous)) && String(Number(previous)) === previous) return effects;

  const references = new Map(
    ['$', '$arguments.', '$call.arguments.'].map((prefix) => [prefix + previous, prefix + next])
  );

  return effects.map((effect) => ({
    ...effect,
    fields: Object.fromEntries(
      Object.entries(policyObject(effect.fields)).map(([name, value]) => [
        name,
        typeof value === 'string' && references.has(value) ? references.get(value)! : value
      ])
    )
  }));
}

export function editableContractFunctions(value: Json | undefined): boolean {
  if (value === undefined) return true;
  if (!value || typeof value !== 'object') return false;

  const rows = Array.isArray(value) ? value : Object.values(value);

  return rows.every((item) => {
    if (!item || typeof item !== 'object') return false;
    if (Array.isArray(item)) return false;
    if (Object.keys(item).some((key) => !['signature', 'arguments', 'argumentNames', 'args', 'effects'].includes(key)))
      return false;

    const args = item.arguments ?? item.argumentNames ?? item.args;

    return (
      (args === undefined || (Array.isArray(args) && args.every((value) => typeof value === 'string'))) &&
      (item.effects === undefined ||
        (Array.isArray(item.effects) &&
          item.effects.every(
            (effect) =>
              effect &&
              typeof effect === 'object' &&
              !Array.isArray(effect) &&
              Object.keys(effect).every((key) => ['type', 'fields'].includes(key)) &&
              (effect.fields === undefined ||
                (effect.fields !== null && typeof effect.fields === 'object' && !Array.isArray(effect.fields)))
          )))
    );
  });
}
