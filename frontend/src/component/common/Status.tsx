import { FIRST_CHARACTER } from '../../constant/text.ts';
import { STATE_LABELS } from '../../constant/ui.ts';
import type { Json, OperationState } from '../../model/hub.ts';
import { text } from '../../util/json.ts';

export function Status({ state, blocked = false }: { state: OperationState; blocked?: boolean }) {
  return (
    <span class={`status status-${state.toLowerCase()}`}>
      <span class="status-dot" />
      {blocked ? 'Blocked' : STATE_LABELS[state]}
    </span>
  );
}

export function StateLabel({ value }: { value: Json | undefined }) {
  const label = text(value).toLowerCase()
    .replaceAll('_', ' ')
    .replace(FIRST_CHARACTER, (letter) => letter.toUpperCase());

  return <>{label}</>;
}
