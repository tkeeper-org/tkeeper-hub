import {
  INTENT_KIND_PREFIX,
  EVM_CODE_INTENTS,
  OPERATION_ACTION_ICONS,
  OPERATION_NETWORK_ICONS
} from '../../constant/operation-kind.ts';
import type { OperationSummary } from '../../model/hub.ts';
import { operationKindOf } from '../../util/operation.ts';
import { Icon } from '../common/Icon.tsx';

export function OperationIcon({ operation, codeCall }: { operation: OperationSummary; codeCall?: boolean }) {
  return <OperationKindIcon kind={operationKindOf(operation)} codeCall={codeCall || operation.codeCall} />;
}

export function OperationKindIcon({ kind: operationKind, codeCall }: { kind: string; codeCall?: boolean }) {
  const kind = operationKind.startsWith(INTENT_KIND_PREFIX) ? operationKind.slice(INTENT_KIND_PREFIX.length) : operationKind;
  const brand = Object.hasOwn(OPERATION_NETWORK_ICONS, kind) ? OPERATION_NETWORK_ICONS[kind] : null;
  const [icon, tone] = Object.hasOwn(OPERATION_ACTION_ICONS, kind) ? OPERATION_ACTION_ICONS[kind] : ['activity', 'blue'];
  const code = (codeCall || EVM_CODE_INTENTS.has(kind)) && !!brand;

  return (
    <span class="operation-icon operation-kind-icon" data-brand={brand ?? undefined} data-tone={tone}>
      {brand ? (
        <img src={`/operation-icons/${brand}.svg`} width={20} height={20} alt="" />
      ) : <Icon name={icon} size={18} />}
      {code && <span class="operation-code-icon"><Icon name="code" size={11} /></span>}
    </span>
  );
}
