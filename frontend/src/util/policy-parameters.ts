import { POLICY_PARAMETER_LABELS } from '../constant/policy-parameters.ts';
import { POLICY_ID } from '../constant/policy.ts';
import { POLICY_NUMBER_LITERAL } from '../constant/policy-language.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type { PolicyParameter, PolicyParameterIssue, PolicyParametersModel } from '../model/policy-parameters.ts';
import { parsePolicyDocument, policyLabel, policyObject } from './policy-document.ts';

function editable(value: Json): PolicyParameter['type'] | null {
  if (typeof value === 'string') return 'text';
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number' && Number.isFinite(value)) return 'number';
  if (
    Array.isArray(value) &&
    value.every((item) => typeof item === 'string' && item.length > 0 && !item.includes('\n') && !item.includes('\r'))
  )
    return 'text-list';

  return null;
}

export function readPolicyParameters(document: JsonObject): PolicyParametersModel | null {
  if (typeof document.version !== 'string') return null;

  const parameters: PolicyParameter[] = [];
  const preserved: string[] = [];

  const add = (
    path: Array<string | number>,
    value: Json | undefined,
    label: string,
    help: string,
    section: 'request' | 'rules'
  ) => {
    if (value === undefined) return;

    const type = editable(value);

    if (!type) {
      preserved.push(label);

      return;
    }

    parameters.push({
      id: JSON.stringify(path),
      path,
      label,
      help,
      section,
      type,
      value: Array.isArray(value) ? value.join('\n') : String(value),
      original: value
    });
  };

  const variables = policyObject(policyObject(document.policy).variables);

  for (const [name, value] of Object.entries(variables)) {
    const description = POLICY_PARAMETER_LABELS[name];

    add(
      ['policy', 'variables', name],
      value,
      description?.label ?? policyLabel(name),
      description?.help ?? 'A named value used by the existing rules.',
      'rules'
    );
  }

  const config = policyObject(document.config);

  if (document.type === 'bitcoin.transaction')
    add(
      ['config', 'network'],
      config.network,
      'Bitcoin network',
      'Use addresses from this network. Any network condition in a rule stays unchanged; review Read policy before switching networks.',
      'request'
    );
  if (document.type === 'evm.transaction') {
    add(
      ['config', 'chainId'],
      config.chainId,
      'Network chain ID',
      'The network used to decode the transaction. Any chain-ID condition in a rule is separate and stays unchanged.',
      'request'
    );

    if (Array.isArray(config.contracts))
      config.contracts.forEach((value, index) => {
        const contract = policyObject(value);

        add(
          ['config', 'contracts', index, 'address'],
          contract.address,
          `Decoded token ${index + 1} contract address`,
          'The contract decoded as a known token. A token address constant in a rule is separate; review both when changing tokens.',
          'request'
        );
        add(
          ['config', 'contracts', index, 'standard'],
          contract.standard,
          `Decoded token ${index + 1} standard`,
          'Keep the standard that matches this contract, such as erc20.',
          'request'
        );
      });
  }
  if (document.type === 'ap2.mandate' || document.type === 'mcintent.mandate') {
    for (const group of ['merchants', 'methods'])
      for (const [name, value] of Object.entries(policyObject(config[group]))) {
        const entry = policyObject(value);

        for (const field of group === 'merchants' ? ['id', 'website'] : ['id', 'type']) {
          add(
            ['config', group, name, field],
            entry[field],
            `${policyLabel(name)} ${field === 'id' ? 'identifier' : field}`,
            group === 'merchants'
              ? 'The checkout merchant and payment recipient are matched against these configured details.'
              : 'The payment method must match these configured details.',
            'request'
          );
        }
      }
  }

  if (typeof document.id !== 'string' || typeof document.type !== 'string') return null;
  if (!document.config || !document.policy) return null;

  const metadata = policyObject(document.metadata);

  return {
    original: document,
    id: document.id,
    title: typeof metadata.title === 'string' ? metadata.title : '',
    titleEditable: metadata.title === undefined || typeof metadata.title === 'string',
    version: document.version,
    parameters,
    preserved
  };
}

function parameterValue(parameter: PolicyParameter): Json {
  if (
    parameter.value === (Array.isArray(parameter.original) ? parameter.original.join('\n') : String(parameter.original))
  )
    return parameter.original;
  if (parameter.type === 'text') return parameter.value;

  if (parameter.type === 'boolean') {
    if (!['true', 'false'].includes(parameter.value)) throw new Error('Choose yes or no.');

    return parameter.value === 'true';
  }
  if (parameter.type === 'text-list') {
    if (!parameter.value.length) return [];

    const values = parameter.value.split('\n');

    if (values.some((value) => !value.length || value.includes('\r')))
      throw new Error('Use one value per line without empty lines.');

    return values;
  }

  if (!POLICY_NUMBER_LITERAL.test(parameter.value)) throw new Error('Enter a number without additional text.');

  const parsed = parsePolicyDocument(`{"value":${parameter.value}}`, 'JSON');
  const value = parsed.document?.value;

  if (typeof value !== 'number' || !Number.isFinite(value))
    throw new Error('Enter a finite number that can be represented exactly. Quote large exact values in Source.');

  const inexactInteger =
    typeof parameter.original === 'number' && Number.isInteger(parameter.original) && !Number.isSafeInteger(value);

  if (inexactInteger) throw new Error('Use a whole number within the exact integer range.');

  return value;
}

export function validatePolicyParameters(model: PolicyParametersModel): PolicyParameterIssue[] {
  const issues: PolicyParameterIssue[] = [];

  if (!POLICY_ID.test(model.id))
    issues.push({ id: 'id', message: 'Use a lowercase identifier such as office-purchases.' });
  if (!model.version.trim() || model.version.length > 255)
    issues.push({ id: 'version', message: 'Enter a version of 1–255 characters.' });

  for (const parameter of model.parameters) {
    try {
      parameterValue(parameter);
    } catch (failure) {
      issues.push({ id: parameter.id, message: failure instanceof Error ? failure.message : 'Review this value.' });
    }
  }

  return issues;
}

export function writePolicyParameters(model: PolicyParametersModel): JsonObject {
  const issues = validatePolicyParameters(model);

  if (issues.length) throw new Error(issues[0].message);

  const document = structuredClone(model.original);

  document.id = model.id;
  document.version = model.version;

  const shouldWriteTitle =
    model.titleEditable && (model.title || Object.hasOwn(policyObject(document.metadata), 'title'));

  if (shouldWriteTitle) document.metadata = { ...policyObject(document.metadata), title: model.title };

  for (const parameter of model.parameters) {
    let target: JsonObject | Json[] = document;

    for (const segment of parameter.path.slice(0, -1))
      target = (target as Record<string | number, Json>)[segment] as JsonObject | Json[];

    (target as Record<string | number, Json>)[parameter.path.at(-1)!] = structuredClone(parameterValue(parameter));
  }

  return document;
}
