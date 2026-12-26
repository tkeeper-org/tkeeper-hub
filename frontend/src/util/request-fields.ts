import { COMMAND_SUMMARY_HIDDEN, COMMAND_SUMMARY_WRAPPERS } from '../constant/review.ts';
import {
  TOKEN_CLAIM_LABELS,
  TOKEN_CLAIMS_FIELD,
  TOKEN_HEADER_LABELS,
  TOKEN_INTENT,
  TOKEN_LEADING_CLAIMS,
  TOKEN_TIME_CLAIMS,
  TOKEN_TRAILING_CLAIMS
} from '../constant/token-claims.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type { RequestField } from '../model/request-field.ts';
import { isJsonInteger, isJsonNumber, jsonNumberSource } from './json-number.ts';
import { fieldLabel } from './schema.ts';

const dateTime = new Intl.DateTimeFormat('en', {
  year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
});

export function isRecord(value: Json): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && !isJsonNumber(value);
}

/** The fields an approver reviews. Every value of the command is present, except its type and authority. */
export function commandFields(command: JsonObject): RequestField[] {
  const source = command.artifact ?? command;

  if (!isRecord(source)) return [{ path: [], label: 'Command', value: source }];

  if (command.type === TOKEN_INTENT && isRecord(source[TOKEN_CLAIMS_FIELD])) return tokenFields(source);

  const fields = unwrap(source, COMMAND_SUMMARY_WRAPPERS);

  if (source !== command) return distinct(fields);

  return distinct(fields.filter(({ path }) => path.length > 1 || !COMMAND_SUMMARY_HIDDEN.has(path[0])));
}

export function recordFields(value: JsonObject): RequestField[] {
  return distinct(Object.entries(value).map(([name, item]) => field([name], item)));
}

export function unixTime(value: Json): Date | null {
  if (!isJsonInteger(value)) return null;

  const date = new Date(Number(jsonNumberSource(value)) * 1000);

  return Number.isFinite(date.getTime()) ? date : null;
}

export function formatTime(date: Date): string {
  return dateTime.format(date);
}

function tokenFields(artifact: JsonObject): RequestField[] {
  const fields = unwrap(artifact, new Set([TOKEN_CLAIMS_FIELD])).map((item) => {
    const claim = item.path.length > 1;
    const name = item.path.at(-1)!;
    const labels = claim ? TOKEN_CLAIM_LABELS : TOKEN_HEADER_LABELS;

    return {
      ...item,
      label: Object.hasOwn(labels, name) ? labels[name] : item.label,
      time: claim && TOKEN_TIME_CLAIMS.has(name)
    };
  });

  return distinct(fields.sort((left, right) => tokenOrder(left) - tokenOrder(right)));
}

function tokenOrder({ path }: RequestField): number {
  if (path.length === 1) return TOKEN_TRAILING_CLAIMS.length + 1;

  const leading = TOKEN_LEADING_CLAIMS.indexOf(path[1]);

  return leading >= 0 ? leading - TOKEN_LEADING_CLAIMS.length : TOKEN_TRAILING_CLAIMS.indexOf(path[1]) + 1;
}

/** Lifts the fields of the outer wrappers. Deeper objects keep their name, so they can't pose as outer fields. */
function unwrap(value: JsonObject, wrappers: ReadonlySet<string>): RequestField[] {
  return Object.entries(value).flatMap(([name, item]) =>
    wrappers.has(name) && isRecord(item) && Object.keys(item).length
      ? Object.entries(item).map(([inner, nested]) => field([name, inner], nested))
      : [field([name], item)]
  );
}

function field(path: string[], value: Json): RequestField {
  return { path, label: fieldLabel(path.at(-1)!), value };
}

/** Two fields never share a label: a claim named "issuer" must not read as the token issuer. */
function distinct(fields: RequestField[]): RequestField[] {
  const counts = new Map<string, number>();

  for (const { label } of fields) counts.set(label, (counts.get(label) ?? 0) + 1);

  return fields.map((item) =>
    counts.get(item.label)! > 1 ? { ...item, label: `${item.label} (${item.path.join('.')})` } : item
  );
}
