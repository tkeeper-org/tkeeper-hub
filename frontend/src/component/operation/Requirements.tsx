import type { Json, JsonObject } from '../../model/hub.ts';
import { distinctApprovalRequirements } from '../../util/approval.ts';
import { metadataOf } from '../../util/approver.ts';
import { number, object, text } from '../../util/json.ts';
import { shortId } from '../../util/operation.ts';
import { Icon } from '../common/Icon.tsx';
import { JsonView } from '../common/JsonView.tsx';
import { IntentListReview } from './IntentListReview.tsx';

export function Requirements({ value, pending = true }: { value: Json[]; pending?: boolean }) {
  const groups = distinctApprovalRequirements(value);

  return (
    <IntentListReview title="Approval groups" count={groups.length}>
      {() => (
        <div class="requirement-groups">
          {groups.map((value, index) => <Requirement key={index} value={value} index={index} pending={pending} />)}
        </div>
      )}
    </IntentListReview>
  );
}

function Requirement({ value, index, pending }: { value: Json; index: number; pending: boolean }) {
  try {
    const row = object(value);
    const threshold = number(row.threshold);

    if (Array.isArray(row.approvers)) {
      return (
        <section class="requirement-group">
          <h3>{number(row.received)} of {threshold} confirmations received</h3>
          <ApprovalParticipants approvers={row.approvers.map(object)} pending={pending} />
        </section>
      );
    }

    const keys = Array.isArray(row.keys) ? row.keys : [];

    if (threshold && !keys.length) {
      return (
        <section class="requirement-group">
          <h3>{threshold} {threshold === 1 ? 'approval' : 'approvals'} required</h3>
          {typeof row.policyId === 'string' && <p class="field-note">{row.policyId}</p>}
        </section>
      );
    }

    if (threshold && keys.length) {
      return <ApprovalCredentials credentials={keys.map(object)} threshold={threshold} />;
    }
  } catch {
    return <JsonView value={value} label={`Requirement ${index + 1}`} />;
  }

  return <JsonView value={value} label={`Requirement ${index + 1}`} />;
}

function ApprovalParticipants({ approvers, pending }: { approvers: JsonObject[]; pending: boolean }) {
  return (
    <IntentListReview title="Approvers" count={approvers.length}>
      {() => (
        <div class="approval-participants">
          {approvers.map((person, position) => {
            const human = person.type === 'WEBAUTHN';
            const received = person.received === true;
            const state = received ? 'Received' : !pending ? 'Not received' : human ? 'Waiting' : 'Waiting for API approval';

            return (
              <div class="credential-row" key={text(person.ref, String(position))}>
                <span class="credential-icon">
                  <Icon name={received ? 'check' : human ? 'people' : 'server'} size={16} />
                </span>
                <div>
                  <span class="cell-title">{text(person.displayName, 'Approver')}</span>
                  <span class="cell-subtitle">{human ? 'Person' : 'Machine'} · {state}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </IntentListReview>
  );
}

function ApprovalCredentials({ credentials, threshold }: { credentials: JsonObject[]; threshold: number }) {
  return (
    <section class="requirement-group">
      <div class="requirement-head">
        <h3>{threshold} of {credentials.length} credentials</h3>
      </div>
      <IntentListReview title="Credentials" count={credentials.length}>
        {() => credentials.map((key, index) => <ApprovalCredential key={index} value={key} position={index + 1} />)}
      </IntentListReview>
    </section>
  );
}

function ApprovalCredential({ value, position }: { value: JsonObject; position: number }) {
  const publicKey = text(value.publicKey64, '');
  const reference = text(value.ref, '');
  const metadata = metadataOf(value);
  const kind = value.webAuthn ? 'Security key' : text(value.algorithm, 'Signing key');
  const label = text(metadata.displayName, text(value.id, reference ? reference.split('@')[0] : kind));
  const detail = reference ? kind : publicKey ? `${kind} · ${shortId(publicKey)}` : `Credential ${position}`;

  return (
    <div class="credential-row">
      <span class="credential-icon">
        <Icon name={value.webAuthn ? 'lock' : 'key'} size={16} />
      </span>
      <div>
        <span class="cell-title">{label}</span>
        <span class="cell-subtitle" title={reference || publicKey}>{detail}</span>
      </div>
    </div>
  );
}
