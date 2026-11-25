import {
  POLICY_INPUT_DEPTH,
  POLICY_INPUT_NAME,
  POLICY_INPUT_RESERVED,
  POLICY_INPUT_TYPES
} from '../constant/policy-input.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type { PolicyInputModel, PolicyInputNode, PolicyInputType } from '../model/policy-input.ts';
import { policyObject } from './policy-document.ts';

function inputNode(name: string, value: Json, depth: number): PolicyInputNode {
  if (depth > POLICY_INPUT_DEPTH) throw new Error('This schema is too deeply nested for the field editor.');

  const original = policyObject(value);

  if (!POLICY_INPUT_TYPES.some((type) => type.id === original.type))
    throw new Error(`The input ${name || 'item'} has a type that needs Source.`);

  return {
    uid: crypto.randomUUID(),
    name,
    type: original.type as PolicyInputType,
    required: original.required !== false,
    nullable: original.nullable === true,
    original,
    fields: Object.entries(policyObject(original.fields)).map(([name, field]) => inputNode(name, field, depth + 1)),
    ...(original.type === 'list' ? { item: inputNode('', original.items ?? { type: 'string' }, depth + 1) } : {})
  };
}

export function readPolicyInputs(document: JsonObject): PolicyInputModel {
  if (document.type !== 'custom') throw new Error('Input fields belong to custom actions.');

  return {
    original: document,
    fields: Object.entries(policyObject(policyObject(document.config).fields)).map(([name, field]) =>
      inputNode(name, field, 0)
    )
  };
}

export function newPolicyInput(name = ''): PolicyInputNode {
  return {
    uid: crypto.randomUUID(),
    name,
    type: 'string',
    required: true,
    nullable: false,
    original: { type: 'string' },
    fields: []
  };
}

export function changePolicyInputType(node: PolicyInputNode, type: PolicyInputType): PolicyInputNode {
  const original: JsonObject = { ...node.original, type };

  delete original.fields;
  delete original.items;
  delete original.default;

  return {
    ...node,
    type,
    original,
    fields: [],
    ...(type === 'list' ? { item: newPolicyInput() } : { item: undefined })
  };
}

export function validatePolicyInputs(model: PolicyInputModel): string[] {
  const issues: string[] = [];

  function fields(nodes: PolicyInputNode[], depth: number) {
    const names = new Set<string>();

    for (const node of nodes) {
      if (!POLICY_INPUT_NAME.test(node.name) || POLICY_INPUT_RESERVED.has(node.name))
        issues.push(
          `Give ${node.name || 'each input'} a name beginning with a letter, using letters, numbers or underscores.`
        );
      if (names.has(node.name)) issues.push(`The input name ${node.name} appears more than once in this group.`);

      names.add(node.name);
      check(node, depth);
    }
  }

  function check(node: PolicyInputNode, depth: number) {
    if (depth > POLICY_INPUT_DEPTH) {
      issues.push('Use fewer than nine levels of nested inputs.');

      return;
    }
    if (node.original.default === null && !node.nullable)
      issues.push(`Allow an empty value for ${node.name || 'this item'} before using a null default.`);
    if (node.type === 'object') fields(node.fields, depth + 1);
    if (node.type === 'list') {
      if (!node.item) issues.push(`Choose an item type for ${node.name}.`);
      else check(node.item, depth + 1);
    }
  }

  fields(model.fields, 0);

  const constants = Object.keys(policyObject(policyObject(model.original.policy).variables));

  for (const field of model.fields)
    if (constants.includes(field.name)) issues.push(`The name ${field.name} is already used by a policy constant.`);

  return issues;
}

function writeNode(node: PolicyInputNode): JsonObject {
  const result: JsonObject = { ...node.original, type: node.type };

  if ('required' in result || !node.required) result.required = node.required;
  if ('nullable' in result || node.nullable) result.nullable = node.nullable;
  if (node.type === 'object')
    result.fields = Object.fromEntries(node.fields.map((field) => [field.name, writeNode(field)]));
  if (node.type === 'list' && node.item) result.items = writeNode(node.item);

  return result;
}

export function writePolicyInputs(model: PolicyInputModel): JsonObject {
  const issues = validatePolicyInputs(model);

  if (issues.length) throw new Error(issues[0]);

  return {
    ...model.original,
    config: {
      ...policyObject(model.original.config),
      fields: Object.fromEntries(model.fields.map((field) => [field.name, writeNode(field)]))
    }
  };
}
