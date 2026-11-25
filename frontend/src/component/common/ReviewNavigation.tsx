import { useLayoutEffect, useRef } from 'preact/hooks';
import { playMotion } from '../../util/motion.ts';

export function ReviewNavigation({
  items,
  current,
  onChange,
  label = 'Request views'
}: {
  items: readonly { id: string; label: string }[];
  current: string;
  onChange: (id: string) => void;
  label?: string;
}) {
  const navigation = useRef<HTMLElement>(null);
  const underline = useRef<HTMLSpanElement>(null);
  const animation = useRef<Animation>(undefined);

  useLayoutEffect(() => {
    const nav = navigation.current;
    const line = underline.current;
    const active = nav?.querySelector<HTMLButtonElement>('[aria-current]');

    if (!nav || !line || !active) {
      if (line) line.hidden = true;

      return;
    }

    function position(animate: boolean) {
      if (!line || !active) return;

      const left = `${active.offsetLeft}px`;
      const width = `${active.offsetWidth}px`;

      if (!line.hidden && left === line.style.left && width === line.style.width) return;

      const before = line.hidden ? null : line.getBoundingClientRect();

      animation.current?.cancel();
      line.hidden = false;
      line.style.left = left;
      line.style.width = width;

      if (animate && before?.width && active.offsetWidth) {
        const after = line.getBoundingClientRect();

        animation.current = playMotion(line, [
          { transform: `translateX(${before.left - after.left}px) scaleX(${before.width / after.width})` },
          { transform: 'none' }
        ], { duration: 240 });
      }
    }

    position(true);

    if (typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => position(false));

    observer.observe(nav);

    return () => observer.disconnect();
  }, [current, items.length]);

  useLayoutEffect(() => () => animation.current?.cancel(), []);

  if (items.length < 2) return null;

  return (
    <nav ref={navigation} class="review-navigation" aria-label={label}>
      {items.map(({ id, label }) => (
        <button
          type="button"
          key={id}
          aria-current={current === id ? 'page' : undefined}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
      <span ref={underline} class="review-navigation-underline" aria-hidden="true" hidden />
    </nav>
  );
}
