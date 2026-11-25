import type { TargetedKeyboardEvent } from 'preact';

export function keepFocusInside(event: TargetedKeyboardEvent<HTMLElement>) {
  if (event.key !== 'Tab' || event.defaultPrevented) return;

  if (event.altKey || event.ctrlKey) return;

  if (event.metaKey) return;

  const container = event.currentTarget;
  const controls = Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable="true"]'
    )
  ).filter((control) => control.tabIndex >= 0 && !control.matches(':disabled') && control.getClientRects().length > 0);

  const first = controls[0];
  const last = controls.at(-1);
  const active = container.ownerDocument.activeElement;

  const wrapFocus = !first || (event.shiftKey && active === first) || (!event.shiftKey && active === last);

  if (wrapFocus) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();

    if (!first) container.focus();
  }
}

export function scrollOptionIntoView(list: HTMLElement, option: HTMLElement) {
  const top = option.offsetTop;
  const bottom = top + option.offsetHeight;

  if (top < list.scrollTop) {
    list.scrollTop = top;
  } else if (bottom > list.scrollTop + list.clientHeight) {
    list.scrollTop = bottom - list.clientHeight;
  }
}
