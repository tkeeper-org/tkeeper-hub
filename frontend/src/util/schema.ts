import {
  CAMEL_CASE_PATTERN,
  FIELD_LABELS,
  FIELD_SEPARATOR_PATTERN,
  MAX_SCHEMA_DEPTH,
  MAX_SCHEMA_FIELDS
} from '../constant/schema.ts';
import { BUILDER_BASE64 } from '../constant/policy-builder.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type { FieldValues, SchemaField } from '../model/schema.ts';
import { object, parseJson, pretty, strings, text } from './json.ts';
import { compareJsonNumbers, exactNumber, isJsonInteger, isJsonNumber } from './json-number.ts';

export function fieldLabel(name: string): string {
  if (Object.hasOwn(FIELD_LABELS, name)) return FIELD_LABELS[name];

  const words = name.replace(CAMEL_CASE_PATTERN, '$1 $2').replace(FIELD_SEPARATOR_PATTERN, ' ');

  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function fieldType(schema: JsonObject): string {
  return typeof schema.type === 'string'
    ? schema.type
    : (strings(schema.type).find((type) => type !== 'null') ?? 'json');
}

export function schemaFields(schema: JsonObject): SchemaField[] {
  const fields: SchemaField[] = [];

  function visit(node: JsonObject, path: string[], required: boolean) {
    if (path.length > MAX_SCHEMA_DEPTH || fields.length >= MAX_SCHEMA_FIELDS)
      throw new Error('This command schema is too complex for the form.');
    if ('const' in node) return;

    if (fieldType(node) === 'object' && node.properties) {
      const requiredNames = strings(node.required);

      for (const [name, value] of Object.entries(object(node.properties)))
        visit(object(value), [...path, name], required && requiredNames.includes(name));
    } else fields.push({ path, schema: node, required });
  }

  visit(schema, [], true);

  return fields;
}

export function commandFrom(schema: JsonObject, values: FieldValues): JsonObject {
  function build(node: JsonObject, path: string[], required: boolean): Json | undefined {
    if (path.length > MAX_SCHEMA_DEPTH) throw new Error('This command schema is too complex for the form.');
    if ('const' in node) return node.const;

    const type = fieldType(node);

    if (type === 'object' && node.properties) {
      if (!required && !hasFieldInput(values, path)) return undefined;

      const result: JsonObject = Object.create(null);
      const requiredNames = strings(node.required);

      for (const [name, value] of Object.entries(object(node.properties))) {
        const child = build(object(value), [...path, name], requiredNames.includes(name));

        if (child !== undefined) result[name] = child;
      }

      return !required && Object.keys(result).length === 0 ? undefined : result;
    }

    const input = values[JSON.stringify(path)] ?? '';

    if (!input && !required) return undefined;
    if (!input) throw new Error(`Enter ${fieldLabel(path.at(-1) ?? 'command').toLowerCase()}.`);

    let value: Json;

    if (type === 'string') value = input;
    else if (type === 'boolean') {
      if (!['true', 'false'].includes(input)) throw new Error('Choose true or false.');

      value = input === 'true';
    } else if (type === 'number' || type === 'integer') {
      value = exactNumber(input.trim());
    } else value = parseJson(input);

    validateValue(node, value, path.length);

    return value;
  }

  return object(build(schema, [], true));
}

function hasFieldInput(values: FieldValues, path: string[]): boolean {
  const key = JSON.stringify(path);
  const nested = key.slice(0, -1) + ',';

  return Object.entries(values).some(([name, value]) => value !== '' && (name === key || name.startsWith(nested)));
}

export function validateValue(schema: JsonObject, value: Json, depth = 0): void {
  if (depth > MAX_SCHEMA_DEPTH) throw new Error('The command exceeds the nesting limit.');
  if ('const' in schema && pretty(value) !== pretty(schema.const))
    throw new Error('A fixed command field was changed.');
  if (Array.isArray(schema.enum) && !schema.enum.some((item) => pretty(item) === pretty(value)))
    throw new Error('Choose a value from the list.');

  const type = fieldType(schema);

  if (value === null && strings(schema.type).includes('null')) return;
  if (type === 'string' && typeof value !== 'string') throw new Error('Expected text.');
  if (type === 'boolean' && typeof value !== 'boolean') throw new Error('Expected true or false.');

  const invalidNumericValue = (type === 'number' || type === 'integer') && !isJsonNumber(value);

  if (invalidNumericValue) throw new Error('Expected a number.');
  if (type === 'integer' && !isJsonInteger(value)) throw new Error('Enter a whole number.');

  if (isJsonNumber(value)) {
    const belowMinimum =
      schema.minimum !== undefined && isJsonNumber(schema.minimum) && compareJsonNumbers(value, schema.minimum) < 0;

    if (belowMinimum) throw new Error(`Minimum: ${pretty(schema.minimum)}.`);

    const aboveMaximum =
      schema.maximum !== undefined && isJsonNumber(schema.maximum) && compareJsonNumbers(value, schema.maximum) > 0;

    if (aboveMaximum) throw new Error(`Maximum: ${pretty(schema.maximum)}.`);
  }
  if (typeof value === 'string') {
    if (schema.contentEncoding === 'base64' && !BUILDER_BASE64.test(value))
      throw new Error('Enter data encoded as Base64.');
    if (typeof schema.minLength === 'number' && value.length < schema.minLength)
      throw new Error(`Enter at least ${schema.minLength} characters.`);
    if (typeof schema.maxLength === 'number' && value.length > schema.maxLength)
      throw new Error(`Enter no more than ${schema.maxLength} characters.`);
  }
  if (type === 'array') {
    if (!Array.isArray(value)) throw new Error('Expected a JSON array.');
    if (value.length > 128) throw new Error('The array exceeds the item limit.');
    if (typeof schema.minItems === 'number' && value.length < schema.minItems)
      throw new Error(`Add at least ${schema.minItems} ${schema.minItems === 1 ? 'item' : 'items'}.`);
    if (typeof schema.maxItems === 'number' && value.length > schema.maxItems)
      throw new Error(`Use no more than ${schema.maxItems} ${schema.maxItems === 1 ? 'item' : 'items'}.`);

    if (schema.items) for (const item of value) validateValue(object(schema.items), item, depth + 1);
  }
  if (type === 'object') {
    const row = object(value);
    const properties = schema.properties ? object(schema.properties) : {};

    for (const name of strings(schema.required))
      if (!(name in row)) throw new Error(`Missing ${fieldLabel(name).toLowerCase()}.`);

    for (const [name, item] of Object.entries(row)) {
      if (properties[name]) validateValue(object(properties[name]), item, depth + 1);
      else if (schema.additionalProperties === false) throw new Error('The command contains an unexpected field.');
    }
  }
}

export function authoritySchema(value: Json): JsonObject {
  const envelope = object(value);

  if (envelope.isError) throw new Error('Keeper could not load this authority.');

  const schema = object(object(envelope.result).commandSchema);

  if (text(schema.type) !== 'object') throw new Error('Keeper returned an unsupported command schema.');

  schemaFields(schema);

  return schema;
}
