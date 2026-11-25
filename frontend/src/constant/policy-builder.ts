import type { BuilderFieldType, BuilderOperator } from '../model/policy-builder.ts';

export const BUILDER_FIELD_TYPES: Array<{ value: BuilderFieldType; label: string; help: string }> = [
  { value: 'string', label: 'Text', help: 'Names, recipients, currencies and references.' },
  { value: 'decimal', label: 'Exact amount', help: 'Amounts such as 10.50. Compared without rounding.' },
  { value: 'int', label: 'Whole number', help: 'Counts and quantities, within the signed 64-bit range.' },
  { value: 'bigint', label: 'Large whole number', help: 'Blockchain amounts and integers of any size.' },
  { value: 'bool', label: 'Yes or no', help: 'A choice such as whether a request is urgent.' }
];

export const BUILDER_OPERATORS: Array<{ value: BuilderOperator; label: string; symbol: string }> = [
  { value: 'eq', label: 'is equal to', symbol: '==' },
  { value: 'ne', label: 'is not equal to', symbol: '!=' },
  { value: 'lt', label: 'is less than', symbol: '<' },
  { value: 'lte', label: 'is at most', symbol: '<=' },
  { value: 'gt', label: 'is greater than', symbol: '>' },
  { value: 'gte', label: 'is at least', symbol: '>=' }
];

export const BUILDER_FIELD_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
export const BUILDER_RESERVED_NAMES = new Set([
  'effects',
  'true',
  'false',
  'null',
  'in',
  'as',
  'break',
  'const',
  'continue',
  'else',
  'for',
  'function',
  'if',
  'import',
  'let',
  'loop',
  'package',
  'namespace',
  'return',
  'var',
  'void',
  'while'
]);
export const BUILDER_INTEGER = /^-?(?:0|[1-9]\d*)$/;
export const BUILDER_DECIMAL = /^-?(?:\d+)(?:\.\d+)?$/;
export const BUILDER_NUMERIC_CALL = /^(decimal|bigint)\.(eq|ne|lt|lte|gt|gte)\(\s*([A-Za-z_]\w*)\s*,\s*(.+)\s*\)$/;
export const BUILDER_COMPARISON = /^([A-Za-z_]\w*)\s*(==|!=|<=|>=|<|>)\s*(.+)$/;
export const BUILDER_BOOLEAN = /^(!)?([A-Za-z_]\w*)$/;
export const BUILDER_QUOTED_STRING = /^'(?:[^\x00-\x1f'\\]|\\['\\nrt])*'$/;
export const BUILDER_STRING_ESCAPES = /\\(['\\nrt])/g;
export const BUILDER_REF = /^[^\s@]+@sha256:[a-fA-F0-9]{64}$/;
export const BUILDER_CAMEL_WORDS = /([a-z\d])([A-Z])/g;
export const BUILDER_UNDERSCORES = /_/g;
export const POLICY_EXAMPLE_APPROVER_PUBLIC_KEY = '11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo=';
export const POLICY_EXAMPLE_APPROVER_WARNING =
  'An approval group uses an example manager whose private signing key is publicly known. Remove this example approver from the group and choose your own registered approver before using this policy.';
export const BUILDER_BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}(?:==)?|[A-Za-z0-9+/]{3}=?)?$/;
export const BUILDER_CEL_TYPES = new Set([
  'bool',
  'bytes',
  'double',
  'duration',
  'int',
  'list',
  'map',
  'null_type',
  'string',
  'timestamp',
  'uint',
  'type'
]);
export const BUILDER_SEARCH_WORDS = /\s+/;
export const BUILDER_FUNCTION_CALL = /^([A-Za-z_][\w.]*)\(([\s\S]*)\)$/;
export const BUILDER_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

export const BUILDER_BYTES = /^b"(?:\\x[a-fA-F\d]{2})*"$/;
export const BUILDER_HEX_BYTE = /\\x([a-fA-F\d]{2})/g;
