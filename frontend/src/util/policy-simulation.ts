import { SCENARIO_HEX, SCENARIO_NUMBER_DEFAULTS, SIMULATION_DECISIONS } from '../constant/policy-simulation.ts';
import { UNSAFE_KEYS } from '../constant/ui.ts';
import { ApiError } from '../exception/ApiError.ts';
import type { EdictType } from '../model/edict.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type {
  ScenarioRecord,
  ScenarioValue,
  SimulationFields,
  SimulationResult,
  SimulationSchema
} from '../model/policy-simulation.ts';
import { edictLabel } from './edict-explain.ts';
import { number, object, parseJson, text } from './json.ts';
import { compareJsonNumbers, exactNumber, isJsonInteger } from './json-number.ts';

export function simulationSchema(value: Json): SimulationSchema {
  const row = object(value);

  if (!Array.isArray(row.methods)) throw new Error('The scenario could not be loaded.');

  return {
    intent: text(row.intent),
    fields: object(row.fields) as unknown as SimulationFields,
    methods: row.methods.map((value) => {
      const method = object(value);

      return {
        id: number(method.id),
        name: text(method.name),
        namespace: text(method.namespace),
        signature: text(method.signature),
        address: text(method.address),
        fields: object(method.fields) as unknown as SimulationFields
      };
    }),
    multipleCalls: row.multipleCalls === true,
    externalPdp: row.externalPdp === true,
    chainId: typeof row.chainId === 'string' ? row.chainId : null
  };
}

export function simulationResult(value: Json): SimulationResult {
  const row = object(value);
  const decision = text(row.decision);

  if (!Object.hasOwn(SIMULATION_DECISIONS, decision) || !Array.isArray(row.matches) || !Array.isArray(row.approvals))
    throw new Error('The simulation result could not be read.');

  return {
    decision: decision as SimulationResult['decision'],
    matches: row.matches.map((value) => {
      const rule = object(value);

      return { policyId: text(rule.policyId), source: text(rule.source), effect: text(rule.effect) };
    }),
    approvals: row.approvals.map((value) => {
      const approval = object(value);

      return { source: text(approval.source), threshold: number(approval.threshold), total: number(approval.total) };
    }),
    externalPdpAssumed: row.externalPdpAssumed === true
  };
}

export function simulationError(failure: unknown, fallback: string): string {
  if (failure instanceof ApiError && failure.status === 422 && failure.details) {
    const issues = object(failure.details).errors;

    if (Array.isArray(issues) && issues.length) return text(object(issues[0]).message, fallback);
  }

  return fallback;
}

export function initialScenario(fields: SimulationFields, sample = false): ScenarioRecord {
  return Object.fromEntries(Object.entries(fields).map(([name, type]) => [name, initialValue(type, sample, name)]));
}

export function initialValue(type: EdictType, sample = false, name = ''): ScenarioValue {
  if (type.literal !== undefined || type.kind === 'Optional') return undefined;
  if (!sample && type.defaultSource !== undefined) return undefined;

  switch (type.kind) {
    case 'Record':
      return initialScenario(type.fields ?? {}, sample);
    case 'List':
    case 'Map':
      return [];
    case 'Boolean':
      return false;
    case 'Null':
      return null;
    case 'Text':
      return sample ? '' : undefined;
    case 'Integer':
    case 'Number':
      return sample ? sampleNumber(type, name) : '';
    default:
      return '';
  }
}

function sampleNumber(type: EdictType, name: string): string {
  if (type.minimum && BigInt(type.minimum) > 0n) return type.minimum;

  return Object.hasOwn(SCENARIO_NUMBER_DEFAULTS, name) ? SCENARIO_NUMBER_DEFAULTS[name] : '0';
}

export function scenarioRecord(fields: SimulationFields, values: ScenarioRecord, sample = false): JsonObject {
  const entries: [string, Json][] = [];

  for (const [name, type] of Object.entries(fields)) {
    const value = Object.hasOwn(values, name) ? values[name] : undefined;
    const converted = scenarioValue(type, value, edictLabel(name), sample);

    if (converted !== undefined) entries.push([name, converted]);
  }

  return Object.fromEntries(entries);
}

function scenarioValue(type: EdictType, value: ScenarioValue, label: string, sample: boolean): Json | undefined {
  if (type.literal !== undefined) return parseJson(type.literal);
  if (value === undefined && type.defaultSource !== undefined) return undefined;
  if (type.kind === 'Optional') return value == null ? value : scenarioValue(type.element!, value, label, sample);

  switch (type.kind) {
    case 'Record':
      return scenarioRecord(type.fields ?? {}, value as ScenarioRecord, sample);
    case 'List':
      return arrayValue(type, value as ScenarioValue[], label, sample);
    case 'Map':
      return mapValue(type, value as ScenarioValue[][], label, sample);
    case 'Boolean':
      return value === true;
    case 'Null':
      return null;
    default:
      return scalarValue(type, value, label);
  }
}

export function scenarioScalarError(type: EdictType, value: ScenarioValue, label: string): string {
  try {
    scalarValue(type, value, label);
    return '';
  } catch (failure) {
    return failure instanceof Error ? failure.message : 'Check this value.';
  }
}

function scalarValue(type: EdictType, input: ScenarioValue, label: string): Json {
  const value = typeof input === 'string' ? input : '';

  if (type.kind === 'Integer' || type.kind === 'Number') return numericValue(type, value.trim(), label);
  if (type.kind === 'Bytes') return bytesValue(type, value.trim(), label);
  if (type.kind === 'Time') {
    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) throw new Error(`Enter a date and time for ${label}.`);

    return date.toISOString();
  }

  if (input === undefined || (type.kind !== 'Text' && !value.trim())) throw new Error(`Enter ${label}.`);

  return value;
}

function numericValue(type: EdictType, value: string, label: string): Json {
  let number: Json;

  try {
    number = exactNumber(value);
  } catch {
    throw new Error(`Enter a valid number for ${label}.`);
  }

  if (type.kind === 'Integer' && !isJsonInteger(number)) throw new Error(`Enter a whole number for ${label}.`);

  if (type.minimum && compareJsonNumbers(number, exactNumber(type.minimum)) < 0)
    throw new Error(`${label} must be at least ${type.minimum}.`);

  if (type.maximum && compareJsonNumbers(number, exactNumber(type.maximum)) > 0)
    throw new Error(`${label} must be at most ${type.maximum}.`);

  return number;
}

function bytesValue(type: EdictType, value: string, label: string): string {
  const hex = value.startsWith('0x') ? value.slice(2) : value;

  if (!SCENARIO_HEX.test(hex)) throw new Error(`Enter complete hexadecimal bytes for ${label}.`);

  checkLength(type, hex.length / 2, label, 'bytes');

  return btoa(Array.from({ length: hex.length / 2 }, (_, i) => String.fromCharCode(Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16))).join(''));
}

function arrayValue(type: EdictType, values: ScenarioValue[], label: string, sample: boolean): Json[] {
  checkLength(type, values.length, label, 'items');

  return values.map((entry, index) => scenarioValue(type.element!, entry, `${label} ${index + 1}`, sample) ?? null);
}

function checkLength(type: EdictType, length: number, label: string, unit: string) {
  const minimum = Number(type.minimum ?? 0);
  const maximum = Number(type.maximum ?? Infinity);

  if (minimum === maximum && length !== minimum) throw new Error(`Enter ${minimum} ${unit} for ${label}.`);
  if (length < minimum) throw new Error(`Enter at least ${minimum} ${unit} for ${label}.`);
  if (length > maximum) throw new Error(`Enter up to ${maximum} ${unit} for ${label}.`);
}

function mapValue(type: EdictType, pairs: ScenarioValue[][], label: string, sample: boolean): JsonObject {
  const entries = new Map<string, Json>();

  for (const [key, value] of pairs) {
    if (typeof key !== 'string' || !key.trim() || UNSAFE_KEYS.has(key))
      throw new Error(`Name each entry in ${label}.`);
    if (entries.has(key)) throw new Error(`Use unique names in ${label}.`);

    entries.set(key, scenarioValue(type.element!, value, key, sample) ?? null);
  }

  return Object.fromEntries(entries);
}
