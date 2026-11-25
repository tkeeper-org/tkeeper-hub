export const EDICT_CALCULATIONS = [
  { id: 'sum', label: 'Total a list', result: 'Number' },
  { id: 'count', label: 'Count items', result: 'Integer' },
  { id: '+', label: 'Add', result: 'Number' },
  { id: '-', label: 'Subtract', result: 'Number' },
  { id: '*', label: 'Multiply', result: 'Number' },
  { id: '/', label: 'Divide exactly', result: 'Number' },
  { id: '%', label: 'Integer remainder', result: 'Integer' },
  { id: 'divide', label: 'Divide with rounding', result: 'Number' },
  { id: 'integer', label: 'Convert to a whole number', result: 'Integer' }
];
export const EDICT_ROUNDING = ['UP', 'DOWN', 'CEILING', 'FLOOR', 'HALF_UP', 'HALF_DOWN', 'HALF_EVEN', 'UNNECESSARY'];

export const EDICT_SIMPLE_LITERAL = /^(?:"[\s\S]*"|-?\d+(?:\.\d+)?|true|false|null|\[[\s\S]*\])$/;
export const EDICT_FUNCTION_MODE_PREFIX = /^fn:/;
