import { useState } from 'preact/hooks';
import type { Json } from '../../model/hub.ts';
import { pretty } from '../../util/json.ts';

export function JsonView({
  value,
  label = 'Raw data',
  open = false,
  lazy = false
}: {
  value: Json;
  label?: string;
  open?: boolean;
  lazy?: boolean;
}) {
  const [expanded, setExpanded] = useState(open);

  const showData = !lazy || expanded;

  return (
    <details class="json-view" open={open} onToggle={(event) => setExpanded(event.currentTarget.open)}>
      <summary>{label}</summary>
      {showData && <pre tabIndex={0}>{pretty(value)}</pre>}
    </details>
  );
}
