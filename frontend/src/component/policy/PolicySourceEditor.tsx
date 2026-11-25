import type { PolicyFormat, PolicyIssue } from '../../model/policy.ts';
import type { EdictCompletionContext, EdictType } from '../../model/edict.ts';
import { LegacyPolicySourceEditor } from './LegacyPolicySourceEditor.tsx';
import { EdictSourceEditor } from './EdictSourceEditor.tsx';
import { EdictCode } from './EdictCode.tsx';
import type { Hub } from '../../model/hub.ts';

export function PolicySourceEditor(props: {
  source: string;
  format: PolicyFormat;
  onChange: (source: string) => void;
  roots: string[];
  issues: PolicyIssue[];
  readOnly?: boolean;
  focusLine?: number;
  inputTypes?: Record<string, EdictType>;
  compact?: boolean;
  completionContext?: EdictCompletionContext;
  onOpenFile?: () => void;
  checking?: boolean;
  compiled?: boolean;
  hub?: Hub;
  onPendingChange?: (pending: boolean) => void;
  active?: boolean;
}) {
  if (props.format !== 'EDICT') return <LegacyPolicySourceEditor {...props} />;

  return props.compact && props.readOnly ? (
    <div class="edict-source compact">
      <EdictCode source={props.source} />
    </div>
  ) : (
    <EdictSourceEditor {...props} />
  );
}
