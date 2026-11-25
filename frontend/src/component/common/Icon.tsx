import { h } from 'preact';
import { ICONS } from '../../constant/icons.ts';

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const icon = Object.hasOwn(ICONS, name) ? ICONS[name] : ICONS.file;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width={1.8}
      stroke-linecap="round"
      stroke-linejoin="round"
      class={icon.className}
      aria-hidden="true"
      focusable="false"
    >
      {icon.nodes.map(([tag, attributes]) => h(tag, attributes))}
    </svg>
  );
}
