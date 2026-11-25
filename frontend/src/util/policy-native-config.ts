import {
  NATIVE_CONTRACT_FIELDS,
  NATIVE_EVM_ADDRESS,
  NATIVE_MERCHANT_FIELDS,
  NATIVE_METHOD_FIELDS,
  NATIVE_SUPPORTED_TYPES,
  NATIVE_TRON_ADDRESS
} from '../constant/policy-native-config.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type {
  NativeConfigCollection,
  NativeConfigEntry,
  NativeConfigGroup,
  NativeConfigIssue,
  NativeConfigModel
} from '../model/policy-native-config.ts';
import { parsePolicyDocument, policyObject } from './policy-document.ts';
import { contractArgumentTypes, contractEffectReferenceExists } from './policy-contract.ts';

export function readNativeConfig(document: JsonObject): NativeConfigModel | null {
  if (typeof document.type !== 'string' || !NATIVE_SUPPORTED_TYPES.includes(document.type)) return null;

  const invalidConfig =
    document.config !== undefined &&
    (!document.config || typeof document.config !== 'object' || Array.isArray(document.config));

  if (invalidConfig) throw new Error('Request configuration must be an object. Correct it in Source.');

  const config = policyObject(document.config);
  const groups: NativeConfigModel['groups'] = {};

  if (document.type.endsWith('.mandate')) {
    groups.merchants = collection(config.merchants ?? {}, 'merchants', document.type);
    groups.methods = collection(config.methods ?? {}, 'methods', document.type);
  } else groups.contracts = collection(config.contracts ?? [], 'contracts', document.type);

  return { document, type: document.type, groups };
}

export function nativeConfigObject(entry: NativeConfigEntry): JsonObject | null {
  return parsePolicyDocument(entry.source, 'JSON').document;
}

export function newNativeConfigEntry(group: NativeConfigGroup, type: string, advanced = false): NativeConfigEntry {
  const value =
    group === 'contracts'
      ? advanced
        ? { name: '', address: '', functions: [] }
        : { standard: type === 'tron.transaction' ? 'trc20' : 'erc20', address: '' }
      : {};

  return { uid: crypto.randomUUID(), alias: '', source: JSON.stringify(value, null, 2), advanced };
}

export function validateNativeConfig(model: NativeConfigModel): NativeConfigIssue[] {
  return Object.entries(model.groups).flatMap(([name, value]) =>
    validateCollection(name as NativeConfigGroup, value!, model.type)
  );
}

export function writeNativeConfig(model: NativeConfigModel, allowEmptyGroups = false): JsonObject {
  const issues = validateNativeConfig(model).filter((issue) => !allowEmptyGroups || issue.uid !== undefined);

  if (issues.length) throw new Error(issues[0].message);

  const config = { ...policyObject(model.document.config) };

  for (const [name, group] of Object.entries(model.groups)) {
    config[name] =
      group!.shape === 'list'
        ? group!.entries.map((entry) => nativeConfigObject(entry)!)
        : Object.fromEntries(group!.entries.map((entry) => [entry.alias, nativeConfigObject(entry)!]));
  }

  return { ...model.document, config };
}

function collection(value: Json, group: NativeConfigGroup, type: string): NativeConfigCollection {
  const invalidContractCollection = !Array.isArray(value) && (!value || typeof value !== 'object');

  if (invalidContractCollection)
    throw new Error(
      `${group} must be ${group === 'contracts' ? 'a list or named object' : 'a named object'}. Correct it in Source.`
    );
  if (group !== 'contracts' && Array.isArray(value))
    throw new Error(`${group} must be a named object. Correct it in Source.`);

  const rows = Array.isArray(value)
    ? value.map((item, index): [string, Json] => [String(index), item])
    : Object.entries(value);

  return {
    shape: Array.isArray(value) ? 'list' : 'object',
    entries: rows.map(([alias, item]) => {
      const entry = { uid: crypto.randomUUID(), alias, source: JSON.stringify(item, null, 2), advanced: false };

      return { ...entry, advanced: !simpleEntry(entry, group, type) };
    })
  };
}

function simpleEntry(entry: NativeConfigEntry, group: NativeConfigGroup, type: string): boolean {
  const row = nativeConfigObject(entry);

  if (!row) return false;

  const allowed =
    group === 'merchants'
      ? NATIVE_MERCHANT_FIELDS
      : group === 'methods'
        ? NATIVE_METHOD_FIELDS
        : NATIVE_CONTRACT_FIELDS;

  if (
    Object.keys(row).some((key) => !allowed.includes(key)) ||
    Object.values(row).some((value) => typeof value !== 'string')
  )
    return false;
  if (group !== 'contracts') return true;

  const standard = row.standard ?? row.type ?? row.builtin;

  return typeof standard === 'string' && standard.toLowerCase() === (type === 'tron.transaction' ? 'trc20' : 'erc20');
}

function validateCollection(
  group: NativeConfigGroup,
  collection: NativeConfigCollection,
  type: string
): NativeConfigIssue[] {
  const issues: NativeConfigIssue[] = [];

  const add = (message: string, uid?: string, field?: string) => issues.push({ group, uid, field, message });

  if (group !== 'contracts' && !collection.entries.length)
    add(`Add at least one ${group === 'merchants' ? 'merchant' : 'payment method'}.`);

  const aliases = new Set<string>();
  const identities = new Set<string>();

  for (const entry of collection.entries) {
    if (collection.shape === 'object') {
      if (!entry.alias.trim()) add('Give this entry a name.', entry.uid, 'alias');
      else if (aliases.has(entry.alias)) add('Another entry already uses this name.', entry.uid, 'alias');

      aliases.add(entry.alias);
    }

    const row = nativeConfigObject(entry);

    if (!row) {
      add('Enter one valid JSON object without duplicate fields.', entry.uid, 'source');

      continue;
    }
    if (group === 'contracts') validateContract(row, entry, type, identities, add);
    else validateIdentity(row, entry, group, identities, add);
  }

  return issues;
}

function validateIdentity(
  row: JsonObject,
  entry: NativeConfigEntry,
  group: NativeConfigGroup,
  seen: Set<string>,
  add: (message: string, uid?: string, field?: string) => void
) {
  const allowed = group === 'merchants' ? NATIVE_MERCHANT_FIELDS : NATIVE_METHOD_FIELDS;

  if (Object.keys(row).some((key) => !allowed.includes(key))) {
    add(`Only ${allowed.join(' and ')} are supported for this identity.`, entry.uid, 'source');

    return;
  }

  for (const [key, value] of Object.entries(row))
    if (typeof value !== 'string' || !value.trim()) add('Enter a nonempty text value.', entry.uid, key);

  const missingMerchantIdentity = group === 'merchants' && !row.id && !row.website;

  if (missingMerchantIdentity) add('Enter a merchant ID or website.', entry.uid, 'id');
  if (group === 'methods' && !row.id) add('Enter the payment method ID.', entry.uid, 'id');
  if (typeof row.website === 'string' && row.website) {
    try {
      const url = new URL(row.website);

      if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) throw new Error();
      if (url.username || url.password) throw new Error();
      if (url.hash) throw new Error();
    } catch {
      add('Use an HTTP or HTTPS website without sign-in details or a fragment.', entry.uid, 'website');
    }
  }

  const identity = JSON.stringify(Object.entries(row).sort(([a], [b]) => a.localeCompare(b)));

  if (seen.has(identity)) add('This identity is already configured under another name.', entry.uid, 'id');

  seen.add(identity);
}

function validateContract(
  row: JsonObject,
  entry: NativeConfigEntry,
  type: string,
  seen: Set<string>,
  add: (message: string, uid?: string, field?: string) => void
) {
  const address =
    typeof row.address === 'string' ? row.address : NATIVE_EVM_ADDRESS.test(entry.alias) ? entry.alias : '';
  const evm = type === 'evm.transaction';

  if (!(evm ? NATIVE_EVM_ADDRESS : NATIVE_TRON_ADDRESS).test(address))
    add(
      evm
        ? 'Enter a 0x address with 40 hexadecimal characters.'
        : 'Enter a 34-character TRON Base58 address beginning with T.',
      entry.uid,
      'address'
    );

  const key = evm ? address.toLowerCase() : address;

  if (address && seen.has(key)) add('This contract address is already configured.', entry.uid, 'address');

  seen.add(key);

  if (!evm) {
    if (row.standard !== 'trc20' || Object.keys(row).some((key) => !['standard', 'address'].includes(key)))
      add('TRON supports a TRC20 standard and address only.', entry.uid, 'source');

    return;
  }
  if (Object.keys(row).some((key) => ![...NATIVE_CONTRACT_FIELDS, 'functions'].includes(key)))
    add('This contract has unsupported settings. Keep it in Source to review them.', entry.uid, 'source');

  const standard = row.standard ?? row.type ?? row.builtin;

  if (typeof standard === 'string' && standard.toLowerCase() === 'erc20') return;

  if (!(typeof row.name === 'string' && row.name.trim()) && !entry.alias.trim())
    add('Give this custom contract a name.', entry.uid, 'name');

  const invalidFunctions = !Array.isArray(row.functions) && (!row.functions || typeof row.functions !== 'object');

  if (invalidFunctions) add('Define the custom ABI functions and their effects.', entry.uid, 'source');
  else if (abiIssues(row.functions).length) add(abiIssues(row.functions)[0], entry.uid, 'source');
}

function abiIssues(value: Json): string[] {
  const issues: string[] = [];
  const list = Array.isArray(value);
  const functions: Array<[string, Json]> = list
    ? value.map((row, index) => [String(index), row])
    : Object.entries(policyObject(value));

  for (const [key, value] of functions) {
    const row = policyObject(value);
    const invalidFunctionShape =
      !value ||
      typeof value !== 'object' ||
      Array.isArray(value) ||
      Object.keys(row).some((name) => !['signature', 'arguments', 'argumentNames', 'args', 'effects'].includes(name));

    if (invalidFunctionShape) {
      issues.push('Every ABI function must be an object with a signature, arguments and effects.');

      continue;
    }

    const signature = row.signature ?? (!list ? key : undefined);
    const invalidSignature =
      typeof signature !== 'string' ||
      signature.replaceAll(' ', '').indexOf('(') < 1 ||
      !signature.replaceAll(' ', '').endsWith(')') ||
      contractArgumentTypes(signature).some((type) => !type);

    if (invalidSignature)
      issues.push('Enter a function name and its argument types, such as withdraw(address,uint256).');

    const argumentsValue = row.arguments ?? row.argumentNames ?? row.args;

    if (
      !Array.isArray(argumentsValue) ||
      argumentsValue.some((argument) => typeof argument !== 'string' || !argument.trim())
    )
      issues.push('Give every function argument a name.');
    else if (typeof signature === 'string' && argumentsValue.length !== contractArgumentTypes(signature).length)
      issues.push('Give one name to each argument in the function signature.');
    else if (new Set(argumentsValue).size !== argumentsValue.length)
      issues.push('Function argument names must be unique.');
    if (!Array.isArray(row.effects) || !row.effects.length) {
      issues.push('Describe at least one effect for every custom ABI function.');

      continue;
    }

    for (const effect of row.effects) {
      const definition = policyObject(effect);
      const invalidEffectShape =
        !effect ||
        typeof effect !== 'object' ||
        Array.isArray(effect) ||
        Object.keys(definition).some((name) => !['type', 'fields'].includes(name)) ||
        typeof definition.type !== 'string' ||
        !definition.type.trim() ||
        !definition.fields ||
        typeof definition.fields !== 'object' ||
        Array.isArray(definition.fields);

      if (invalidEffectShape) issues.push('Every ABI effect needs a type and an object of described fields.');
      else if (Array.isArray(argumentsValue))
        for (const [name, reference] of Object.entries(policyObject(definition.fields))) {
          if (!contractEffectReferenceExists(reference, argumentsValue.map(String)))
            issues.push(
              `Action field ${name} refers to an unavailable request field, ${String(reference)}. Choose another request field.`
            );
        }
    }
  }

  return issues;
}
