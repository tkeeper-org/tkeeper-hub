import {
  COMMAND_SUMMARY_HIDDEN,
  COMMAND_SUMMARY_WRAPPERS,
  MAX_COMMAND_SUMMARY_DEPTH,
  MAX_COMMAND_SUMMARY_ROWS,
  REQUEST_SUMMARY_HIDDEN
} from '../../constant/review.ts';
import { INTENT_LIST_THRESHOLD } from '../../constant/transaction-preview.ts';
import type { Json, JsonObject } from '../../model/hub.ts';
import { metadataOf } from '../../util/approver.ts';
import { object, text } from '../../util/json.ts';
import { fieldLabel } from '../../util/schema.ts';
import { requiresTransactionReview } from '../../util/transaction-review.ts';
import { evmAuthorizationDetails } from '../../util/evm-authorization-review.ts';
import { isJsonNumber, jsonNumberSource } from '../../util/json-number.ts';
import { IntentListReview } from './IntentListReview.tsx';
import { EvmAuthorizationReview } from './EvmAuthorizationReview.tsx';
import type { ComponentChildren } from 'preact';

type SummaryRow = [label: string, value: string | string[]];

export function requestSigningAuthority(value: JsonObject): string {
  const command = value.command;

  return command && typeof command === 'object' && !Array.isArray(command) ? text(command.authorityId, '') : '';
}

export function RequestSummary({ value, showKey = true, showPolicies = true, showAuthority = true, panel }: {
  value: JsonObject;
  showKey?: boolean;
  showPolicies?: boolean;
  showAuthority?: boolean;
  panel?: { preview?: ComponentChildren };
}) {
  const rows: SummaryRow[] = [];

  for (const [name, item] of Object.entries(value)) {
    if (REQUEST_SUMMARY_HIDDEN.has(name)) continue;

    if (name === 'keyId' && !showKey) continue;

    if (isJsonNumber(item) || (item !== null && typeof item !== 'object')) {
      rows.push([name === 'keyId' ? 'Key' : fieldLabel(name), display(item)]);
    }
  }

  if (showPolicies && Array.isArray(value.authorities)) {
    const names = value.authorities
      .map((item) => typeof item === 'string' ? item : item && typeof item === 'object' && !Array.isArray(item) ? text(item.id, '') : '')
      .filter(Boolean);

    rows.push(['Signing policies', names]);
  }

  const command = value.command;
  const hasCommandObject = command && typeof command === 'object' && !Array.isArray(command);
  const authorization = hasCommandObject ? evmAuthorizationDetails(command) : null;

  if (hasCommandObject) {
    const authority = showAuthority ? requestSigningAuthority(value) : '';

    if (authority) rows.push(['Signing authority', authority]);

    if (!authorization && !requiresTransactionReview(value)) appendFields(command.artifact ?? command, [], rows);
  }

  if ('policy' in value) {
    const policy = value.policy;
    const hasPolicyObject = policy && typeof policy === 'object' && !Array.isArray(policy);

    if (hasPolicyObject) appendKeyProtection(policy, rows);
    else rows.push(['Key protection', 'No key approvals or expiration dates']);
  }

  const summary = rows.length ? (
    <dl class="review-list request-summary">
      {rows.map(([label, item], index) => (
        <div key={index}>
          <dt>{label}</dt>
          <dd>
            <SummaryValue label={label} value={item} />
          </dd>
        </div>
      ))}
    </dl>
  ) : null;

  const preview = authorization ? <EvmAuthorizationReview details={authorization} /> : panel?.preview;

  if (!panel) return preview ? <>{preview}{summary}</> : summary;
  if (!summary && !preview) return null;

  return (
    <section class="panel operation-request">
      {preview ? <h2 class="sr-only">Request</h2> : <div class="panel-head"><h2>Request</h2></div>}
      <div class="panel-body">
        {preview}
        {summary}
      </div>
    </section>
  );
}

function SummaryValue({ label, value }: { label: string; value: string | string[] }) {
  if (!Array.isArray(value)) return <bdi>{value}</bdi>;

  if (value.length < INTENT_LIST_THRESHOLD) return <bdi>{value.join(', ') || 'None'}</bdi>;

  return (
    <IntentListReview title={label} count={value.length}>
      {() => (
        <ul class="intent-values" role="list">
          {value.map((entry, index) => <li key={index}><bdi>{entry}</bdi></li>)}
        </ul>
      )}
    </IntentListReview>
  );
}

function appendKeyProtection(policy: JsonObject, rows: SummaryRow[]) {
  const group =
    policy.fourEye && typeof policy.fourEye === 'object' && !Array.isArray(policy.fourEye)
      ? object(policy.fourEye)
      : null;

  rows.push(['Key approvals', group ? `${String(group.m)} of ${String(group.n)} approvers` : 'None']);

  if (group) {
    rows.push(['Approval scope', group.mode === 'LENIENT' ? 'Key changes only' : 'All protected key operations']);

    if (Array.isArray(group.keys)) {
      const approvers = group.keys.map((value) => {
        const key = object(value);
        const metadata = metadataOf(key);
        const reference = text(key.ref, '').split('@')[0];

        return text(metadata.displayName, reference || text(key.algorithm, 'External credential'));
      });

      rows.push(['Approvers', approvers]);
    }
  }

  for (const [key, label] of [
    ['apply', 'New actions until'],
    ['process', 'Existing data processed until']
  ]) {
    const expiry =
      policy[key] && typeof policy[key] === 'object' && !Array.isArray(policy[key]) ? object(policy[key]) : null;
    const date =
      expiry && typeof expiry.notAfter === 'number'
        ? new Date(expiry.notAfter * (expiry.unit === 'MILLISECONDS' ? 1 : 1000))
        : null;

    rows.push([label, date && Number.isFinite(date.getTime()) ? date.toLocaleString() : 'No deadline']);
  }

  rows.push(['Process older generations', policy.allowHistoricalProcess === false ? 'No' : 'Yes']);
}

function appendFields(value: Json, path: string[], rows: SummaryRow[]) {
  if (rows.length >= MAX_COMMAND_SUMMARY_ROWS || path.length > MAX_COMMAND_SUMMARY_DEPTH) return;

  if (value === null) return;

  if (typeof value === 'object' && !Array.isArray(value) && !isJsonNumber(value)) {
    for (const [name, item] of Object.entries(value)) {
      if (COMMAND_SUMMARY_HIDDEN.has(name)) continue;

      appendFields(item, [...path, name], rows);
    }
  } else {
    const name =
      path
        .filter((part) => !COMMAND_SUMMARY_WRAPPERS.has(part))
        .map(fieldLabel)
        .join(' · ') || 'Command';

    rows.push([name, Array.isArray(value) ? `${value.length} items` : display(value)]);
  }
}

function display(value: Json): string {
  if (isJsonNumber(value)) return jsonNumberSource(value);

  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  return String(value);
}
