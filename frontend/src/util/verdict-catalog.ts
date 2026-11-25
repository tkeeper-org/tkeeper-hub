import { BUILDER_CAMEL_WORDS, BUILDER_UNDERSCORES } from '../constant/policy-builder.ts';
import { VERDICT_FIELDS, VERDICT_FUNCTIONS } from '../constant/verdict-catalog.ts';
import type { JsonObject } from '../model/hub.ts';
import type { VerdictCatalog, VerdictField, VerdictFunction, VerdictValueType } from '../model/verdict-catalog.ts';

export function functionsForAuthority(type: string): VerdictFunction[] {
  return VERDICT_FUNCTIONS.filter((entry) => !entry.authorityTypes || entry.authorityTypes.includes(type));
}

export function rootsForAuthority(type: string, config?: JsonObject): VerdictField[] {
  const native = VERDICT_FIELDS[type] ?? [];

  if (type !== 'custom' || !config) return native;

  return [...typedFields(asObject(config.fields)), ...native];
}

export function getVerdictCatalog(type: string, config?: JsonObject): VerdictCatalog {
  return { fields: rootsForAuthority(type, config), functions: functionsForAuthority(type) };
}

export function verdictFunctionExpression(fn: VerdictFunction, args: string[], receiver?: string): string {
  if (args.length !== fn.arguments.length || args.some((value) => !value.trim()))
    throw new Error('Provide every function argument.');

  const name = receiver && fn.receiver ? `${receiver}.${fn.name.slice(fn.name.lastIndexOf('.') + 1)}` : fn.name;

  return `${name}(${args.map((value) => value.trim()).join(', ')})`;
}

export function verdictFunctionSignature(fn: VerdictFunction): string {
  return `${fn.name}(${fn.arguments.map((arg) => `${arg.name}: ${arg.type}`).join(', ')}) → ${fn.returns}`;
}

function typedFields(fields: JsonObject, prefix = '', parentOptional = false): VerdictField[] {
  return Object.entries(fields).flatMap(([name, value]) => {
    const field = asObject(value);
    const path = prefix ? `${prefix}.${name}` : name;
    const optional = parentOptional || field.required === false || field.nullable === true;
    const type = typeof field.type === 'string' ? (field.type as VerdictValueType) : 'any';
    const row: VerdictField = {
      path,
      label: name.replace(BUILDER_CAMEL_WORDS, '$1 $2').replace(BUILDER_UNDERSCORES, ' '),
      type,
      optional,
      description: optional
        ? 'This field may be null. Check for a value before using a helper.'
        : 'Required field from your request schema.',
      source: 'Authority config.fields · docs/intents/typed.md'
    };

    if (type === 'list' && typeof asObject(field.items).type === 'string')
      row.items = asObject(field.items).type as VerdictValueType;

    return type === 'object' ? [row, ...typedFields(asObject(field.fields), path, optional)] : [row];
  });
}

function asObject(value: unknown): JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonObject) : {};
}
