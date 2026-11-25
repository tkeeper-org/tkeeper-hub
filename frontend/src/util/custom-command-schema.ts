import type { JsonObject } from '../model/hub.ts';
import { policyObject } from './policy-document.ts';

export function customCommandFields(fields: JsonObject): JsonObject {
  return {
    type: 'object',
    additionalProperties: false,
    required: Object.keys(fields).filter((name) => {
      const field = policyObject(fields[name]);

      return field.required !== false && !Object.hasOwn(field, 'default');
    }),
    properties: Object.fromEntries(
      Object.entries(fields).map(([name, field]) => [name, customFieldSchema(policyObject(field))])
    )
  };
}

function customFieldSchema(field: JsonObject): JsonObject {
  const type = field.type;
  let schema: JsonObject;

  if (type === 'object') schema = customCommandFields(policyObject(field.fields));
  else if (type === 'list') schema = { type: 'array', items: customFieldSchema(policyObject(field.items)) };
  else if (type === 'bool') schema = { type: 'boolean' };
  else if (type === 'int') schema = { type: 'integer', minimum: -2147483648, maximum: 2147483647 };
  else if (type === 'bytes') schema = { type: 'string', contentEncoding: 'base64' };
  else if (type === 'decimal' || type === 'bigint') {

    schema = { type: 'string', description: type === 'decimal' ? 'Exact decimal amount.' : 'Exact whole number.' };
  } else schema = { type: 'string', ...(type === 'time' ? { format: 'date-time' } : {}) };
  if (field.nullable === true) schema.type = [schema.type as string, 'null'];

  return schema;
}
