import type { JSX } from 'preact';
import { useId, useRef } from 'preact/hooks';

export function ActionButton({
  reason,
  disabled,
  ...props
}: JSX.IntrinsicElements['button'] & { reason?: string | null }) {
  const id = useId();

  const tooltip = useRef<HTMLSpanElement>(null);

  function place(event: Event) {
    const hint = tooltip.current;

    if (!hint) return;

    const target = event.currentTarget as HTMLElement;
    const box = target.getBoundingClientRect();
    const { width, height } = hint.getBoundingClientRect();

    const left = Math.max(8, Math.min(box.right - width, window.innerWidth - width - 8));
    const fitsBelow = box.bottom + height + 14 <= window.innerHeight;
    const top = fitsBelow ? box.bottom + 6 : Math.max(8, box.top - height - 6);

    hint.style.left = `${left}px`;
    hint.style.top = `${top}px`;
  }

  if (!reason) return <button type="button" {...props} disabled={disabled} />;

  return (
    <span class="permission-action" onMouseEnter={place} onFocusCapture={place}>
      <button
        type="button"
        {...props}
        disabled={disabled}
        aria-disabled="true"
        aria-describedby={id}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
      />
      <span class="permission-tooltip" role="tooltip" id={id} ref={tooltip}>
        {reason}
      </span>
    </span>
  );
}
