import { INTEGRATION_ERROR_CODES, TEST_FAILURE_HINTS } from '../constant/integration.ts';
import { ApiError } from '../exception/ApiError.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type {
  Integration,
  IntegrationDraft,
  IntegrationField,
  Integrations,
  IntegrationTestResult
} from '../model/integration.ts';
import { object, strings, text } from './json.ts';

export function integrations(value: Json): Integrations {
  const page = object(value);

  if (!Array.isArray(page.items)) throw new Error('Integrations could not be read.');

  return {
    items: page.items.map(integration),
    events: strings(page.events),
    missingConfiguration: strings(page.missingConfiguration)
  };
}

export function integration(value: Json): Integration {
  const row = object(value);
  const revision = row.revision;

  if (typeof row.id !== 'string' || !Array.isArray(row.fields)) throw new Error('Integrations could not be read.');
  if (typeof revision !== 'number' || !Number.isSafeInteger(revision))
    throw new Error('Integrations could not be read.');

  return {
    id: row.id,
    name: text(row.name, row.id),
    description: text(row.description, ''),
    fields: row.fields.map(field),
    events: strings(row.events),
    enabled: row.enabled === true,
    configured: row.configured === true,
    managedBy: row.managedBy === 'DEPLOYMENT' ? 'DEPLOYMENT' : 'HUB',
    revision,
    ...(typeof row.updatedAt === 'string' ? { updatedAt: row.updatedAt } : {}),
    ...(row.updatedBy ? { updatedBy: text(object(row.updatedBy).subject) } : {})
  };
}

export function integrationTest(value: Json): IntegrationTestResult {
  const row = object(value);

  return { delivered: row.delivered === true, ...(typeof row.reason === 'string' ? { reason: row.reason } : {}) };
}

/** A new integration starts with every event on. A saved secret stays blank. */
export function integrationDraft(item: Integration, events: string[]): IntegrationDraft {
  const saved = item.configured || item.events.length > 0;

  return {
    enabled: saved ? item.enabled : true,
    events: saved ? item.events : events,
    values: Object.fromEntries(item.fields.map((field) => [field.id, field.value ?? '']))
  };
}

export function integrationUpdate(item: Integration, draft: IntegrationDraft): JsonObject {
  const values = item.fields
    .filter((field) => !field.secret || draft.values[field.id]?.trim())
    .map((field) => [field.id, (draft.values[field.id] ?? '').trim()]);

  return {
    revision: item.revision,
    enabled: draft.enabled,
    events: draft.events,
    values: Object.fromEntries(values)
  };
}

export function integrationStatus(item: Integration): string {
  if (item.enabled) return item.configured ? 'On' : 'Needs attention';

  return item.configured ? 'Off' : 'Not set up';
}

/** Hub explains these errors itself, so its text is more useful than the general one for the status. */
export function integrationError(failure: unknown): Error {
  if (!(failure instanceof ApiError)) return failure instanceof Error ? failure : new Error('The request failed.');
  if (!INTEGRATION_ERROR_CODES.has(failure.code)) return failure;

  return new ApiError(text(object(failure.details).message, failure.message), failure.status, failure.code);
}

export function testFailure(item: Integration, reason: string | undefined): string {
  return (reason && TEST_FAILURE_HINTS[reason]) || `${item.name} rejected the alert. Check the settings.`;
}

function field(value: Json): IntegrationField {
  const row = object(value);

  if (typeof row.id !== 'string' || !row.id) throw new Error('Integrations could not be read.');

  return {
    id: row.id,
    label: text(row.label, row.id),
    help: text(row.help, ''),
    placeholder: text(row.placeholder, ''),
    secret: row.secret === true,
    required: row.required === true,
    configured: row.configured === true,
    ...(typeof row.value === 'string' ? { value: row.value } : {})
  };
}
