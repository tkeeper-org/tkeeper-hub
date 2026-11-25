import { canNavigate, confirmDiscard } from '../../util/confirmation.ts';
import { ActionButton } from './ActionButton.tsx';

export function WorkspaceTabs({
  value,
  items,
  onChange,
  label,
  disabled = {}
}: {
  disabled?: Record<string, string | undefined>;
  value: string;
  items: readonly { id: string; label: string }[];
  onChange: (value: string) => void;
  label: string;
}) {
  async function navigate(id: string) {
    if (id === value) return;

    if (!canNavigate() && !(await confirmDiscard())) return;

    onChange(id);
  }

  return (
    <nav class="workspace-tabs" aria-label={label}>
      {items.map((item) => (
        <ActionButton
          reason={disabled[item.id]}
          key={item.id}
          class={value === item.id ? 'active' : ''}
          aria-current={value === item.id ? 'page' : undefined}
          onClick={() => navigate(item.id)}
        >
          {item.label}
        </ActionButton>
      ))}
    </nav>
  );
}
