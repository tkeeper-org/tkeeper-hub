import type { PolicyInputType } from '../model/policy-input.ts';

export const POLICY_INPUT_TYPES: Array<{ id: PolicyInputType; label: string; help: string }> = [
  { id: 'string', label: 'Text', help: 'Names, recipient identifiers and other text.' },
  { id: 'bool', label: 'Yes or no', help: 'A true-or-false value.' },
  { id: 'int', label: 'Whole number', help: 'A signed 64-bit count or quantity.' },
  { id: 'bigint', label: 'Large whole number', help: 'Exact integers, including token base units.' },
  { id: 'decimal', label: 'Exact amount', help: 'Decimal amounts without floating-point rounding.' },
  {
    id: 'time',
    label: 'Date and time',
    help: 'An instant such as 2026-10-13T12:00:00Z. Use time functions to compare it.'
  },
  {
    id: 'bytes',
    label: 'Binary data',
    help: 'Bytes encoded as Base64 in the request. Hash and cryptographic functions accept bytes.'
  },
  { id: 'object', label: 'Group of fields', help: 'Related fields such as a customer name and country.' },
  {
    id: 'list',
    label: 'List of items',
    help: 'Repeated items of one declared type. List functions can check every item.'
  }
];
export const POLICY_INPUT_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
export const POLICY_INPUT_RESERVED = new Set([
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
export const POLICY_INPUT_DEPTH = 8;
