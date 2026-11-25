import type { EdictType } from '../model/edict.ts';
import type { JsonObject } from '../model/hub.ts';

export function edictJsonSchema(type: EdictType): JsonObject {
  if (type.kind === 'Optional') {
    const schema = edictJsonSchema(type.element ?? { kind: 'Unknown' });

    return { ...schema, type: [schema.type as string, 'null'] };
  }

  if (type.kind === 'Record')
    return {
      type: 'object',
      additionalProperties: false,
      required: Object.entries(type.fields ?? {})
        .filter(([, field]) => field.kind !== 'Optional' && field.defaultSource == null)
        .map(([name]) => name),
      properties: Object.fromEntries(
        Object.entries(type.fields ?? {}).map(([name, field]) => [name, edictJsonSchema(field)])
      )
    };
  if (type.kind === 'Map')
    return { type: 'object', additionalProperties: edictJsonSchema(type.element ?? { kind: 'Unknown' }) };
  if (type.kind === 'List') return { type: 'array', items: edictJsonSchema(type.element ?? { kind: 'Unknown' }) };
  if (type.kind === 'Bytes') return { type: 'string', contentEncoding: 'base64' };
  if (type.kind === 'Time') return { type: 'string', format: 'date-time' };
  if (type.kind === 'Duration') return { type: 'string', format: 'duration' };

  return {
    type:
      type.kind === 'Integer'
        ? 'integer'
        : type.kind === 'Number'
          ? 'number'
          : type.kind === 'Boolean'
            ? 'boolean'
            : 'string'
  };
}
