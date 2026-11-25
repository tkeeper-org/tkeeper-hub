import { ActionButton } from '../common/ActionButton.tsx';
import { SYSTEM_TASKS as TASKS } from '../../constant/system.ts';
import { systemTaskSafety } from '../../util/system.ts';
import { Icon } from '../common/Icon.tsx';

export function MaintenanceActions({
  tasks,
  onSelect
}: {
  tasks: Array<(typeof TASKS)[number] & { reason?: string }>;
  onSelect: (task: string) => void;
}) {
  const groups = [
    { title: 'Maintenance', dangerous: false, items: tasks.filter((item) => !systemTaskSafety(item.id).destructive) },
    {
      title: 'Dangerous actions',
      dangerous: true,
      items: tasks.filter((item) => systemTaskSafety(item.id).destructive)
    }
  ];

  return (
    <div class="section-stack">
      {groups
        .filter((group) => group.items.length)
        .map((group) => (
          <section
            key={group.title}
            class={`panel ${group.dangerous ? 'maintenance-danger' : ''}`}
            aria-label={group.title}
          >
            <div class="panel-head">
              <h2>{group.title}</h2>
            </div>
            <div class="maintenance-list">
              {group.items.map((item) => (
                <ActionButton
                  reason={item.reason}
                  key={item.id}
                  class={`maintenance-row ${group.dangerous ? 'danger-text' : ''}`}
                  onClick={() => onSelect(item.id)}
                >
                  <span>
                    <span class="cell-title">{item.title}</span>
                    <span class="cell-subtitle">{item.detail}</span>
                  </span>
                  <Icon name="chevron" size={18} />
                </ActionButton>
              ))}
            </div>
          </section>
        ))}
    </div>
  );
}
