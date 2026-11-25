import { OPERATION_ACTION_ICONS, OPERATION_NETWORK_ICONS } from '../../constant/operation-kind.ts';
import { Icon } from '../common/Icon.tsx';
import { OperationKindIcon } from '../operation/OperationIcon.tsx';

export function AuthorityIcon({ type }: { type?: string | null }) {
  if (type && (Object.hasOwn(OPERATION_NETWORK_ICONS, type) || Object.hasOwn(OPERATION_ACTION_ICONS, type)))
    return <OperationKindIcon kind={type} />;

  return <span class="operation-icon operation-kind-icon"><Icon name="shield" size={18} /></span>;
}
