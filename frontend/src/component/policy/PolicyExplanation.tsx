import type { PolicyFormat } from '../../model/policy.ts';
import type { EdictAnalysis } from '../../model/edict.ts';
import type { Hub } from '../../model/hub.ts';
import { EdictExplanation } from './EdictExplanation.tsx';
import { LegacyPolicyExplanation } from './LegacyPolicyExplanation.tsx';

export function PolicyExplanation(props: {
  hub?: Hub;
  source: string;
  format: PolicyFormat;
  analysis?: EdictAnalysis;
  onSourceLine?: (line: number) => void;
  showType?: boolean;
  detail?: boolean;
}) {
  return props.format === 'EDICT' ? <EdictExplanation {...props} /> : <LegacyPolicyExplanation {...props} />;
}
