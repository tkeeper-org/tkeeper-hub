import { TASK_DECISION_MESSAGES, TASK_OUTPUT_LABELS } from '../../constant/review.ts';
import type { ApiResult } from '../../model/hub.ts';
import { object, text } from '../../util/json.ts';
import { Notice } from '../common/Feedback.tsx';
import { JsonView } from '../common/JsonView.tsx';
import { Requirements } from '../operation/Requirements.tsx';

export function TaskResult({
  result,
  example = false,
  showData = true
}: {
  result: ApiResult;
  example?: boolean;
  showData?: boolean;
}) {
  const body =
    result.body && typeof result.body === 'object' && !Array.isArray(result.body) ? object(result.body) : null;

  const validity = body && typeof body.valid === 'boolean' ? body.valid : null;
  const decision = body && typeof body.decision === 'string' ? body.decision : null;
  const requirements = body && Array.isArray(body.requirements) ? body.requirements : [];

  const rejected = decision === 'DENY' || validity === false;
  const undecided = decision === 'UNAVAILABLE' || decision === 'REQUIRES_APPROVAL';
  const tone = rejected ? 'danger' : undecided ? 'info' : 'success';

  const message = resultMessage(decision, validity, example);
  const outputs = body ? Object.entries(TASK_OUTPUT_LABELS).filter(([key]) => typeof body[key] === 'string') : [];

  return (
    <>
      <Notice tone={tone}>{message}</Notice>
      {decision && body && typeof body.reason === 'string' && <p class="field-note">{body.reason}</p>}
      {decision && requirements.length > 0 && (
        <>
          <h3 class="minor-heading">Required approvals</h3>
          <Requirements value={requirements} />
        </>
      )}
      {showData && body && outputs.map(([key, label]) => (
        <label class="field" key={key}>
          {label}
          <textarea class="editor" readOnly rows={4} value={text(body[key])} spellcheck={false} />
        </label>
      ))}
      {showData && result.body !== null && <JsonView value={result.body} label="Response details" />}
    </>
  );
}

function resultMessage(decision: string | null, valid: boolean | null, example: boolean): string {
  if (decision && Object.hasOwn(TASK_DECISION_MESSAGES, decision)) {
    return `${example ? 'Demo: ' : ''}${TASK_DECISION_MESSAGES[decision]}`;
  }

  if (example) return valid === null ? 'Demo result ready.' : 'Demo verification complete.';

  if (valid === null) return 'Completed successfully.';

  return valid ? 'The signature is valid.' : 'The signature is not valid.';
}
