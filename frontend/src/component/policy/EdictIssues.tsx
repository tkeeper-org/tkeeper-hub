import { useState } from 'preact/hooks';
import type { PolicyIssue } from '../../model/policy.ts';
import { Icon } from '../common/Icon.tsx';

export function EdictIssues({
  issues,
  onSourceLine,
  onTarget,
  onFix
}: {
  issues: PolicyIssue[];
  onSourceLine?: (line: number) => void;
  onTarget?: (target: NonNullable<PolicyIssue['target']>) => void;
  onFix?: (action: NonNullable<PolicyIssue['action']>) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  if (!issues.length) return null;

  const visible = expanded ? issues : issues.slice(0, 4);

  return (
    <section class="edict-issues" aria-label="Policy issues">
      <ul>
        {visible.map((issue, index) => (
          <li key={`${index}:${issue.message}`}>
            <Icon name="warning" size={17} />
            <div>
              <p>{issue.message}</p>
              {issue.detail && issue.detail !== issue.message && <p class="edict-issue-detail">{issue.detail}</p>}
              <div class="edict-issue-actions">
                {issue.target && onTarget ? (
                  <button type="button" class="text-button" onClick={() => onTarget(issue.target!)}>
                    Edit {issue.target.name}
                  </button>
                ) : onSourceLine && issue.line ? (
                  <button type="button" class="text-button" onClick={() => onSourceLine(issue.line!)}>
                    Line {issue.line}
                    {issue.column ? ':' + issue.column : ''}
                  </button>
                ) : null}
                {issue.action && onFix && (
                  <button type="button" class="text-button" onClick={() => onFix(issue.action!)}>
                    {issue.action.label}
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {issues.length > 4 && (
        <button type="button" class="text-button edict-more-issues" onClick={() => setExpanded((value) => !value)}>
          {expanded ? 'Show fewer' : `Show all ${issues.length} issues`}
        </button>
      )}
    </section>
  );
}
