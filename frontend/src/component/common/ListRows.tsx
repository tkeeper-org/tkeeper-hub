import { h, type ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { playMotion } from '../../util/motion.ts';

const ROW_INTERVAL_MS = 20;
const MAX_STAGGER_MS = 120;
const ROW_ENTRANCE_MS = 340;

export function ListRows({ as: Tag = 'tbody', children, class: className, label, role, batch, stale = false,
  animateInitial = true }: {
  as?: 'tbody' | 'ol' | 'ul' | 'div';
  children: ComponentChildren;
  class?: string;
  label?: string;
  role?: 'rowgroup' | 'list';
  batch?: unknown;
  stale?: boolean;
  animateInitial?: boolean;
}) {
  const root = useRef<HTMLElement>(null);
  const seen = useRef(new Set<Element>());
  const previousBatch = useRef<unknown>(undefined);
  const mounted = useRef(false);
  const pending = useRef(new Set<Element>());
  const observer = useRef<IntersectionObserver>(undefined);
  const active = useRef(new Map<Element, Animation>());

  useLayoutEffect(() => {
    if (typeof IntersectionObserver !== 'undefined') {
      observer.current = new IntersectionObserver((entries) => {
        const visible: Element[] = [];

        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting || !pending.current.delete(target)) continue;

          visible.push(target);
          observer.current?.unobserve(target);
        }

        enter(visible, true);
      });
    }

    return () => {
      observer.current?.disconnect();
      pending.current.clear();

      for (const animation of active.current.values()) animation.cancel();

      active.current.clear();
    };
  }, []);

  useLayoutEffect(() => {
    const rows = Array.from(root.current?.children ?? []);
    const entrants = rows.filter((row) => !seen.current.has(row));
    const newBatch = batch === undefined || batch !== previousBatch.current;
    const animate = newBatch && (mounted.current || animateInitial);

    mounted.current = true;
    previousBatch.current = batch;
    seen.current = new Set(rows);

    for (const row of pending.current) {
      if (!stale && seen.current.has(row)) continue;

      observer.current?.unobserve(row);
      pending.current.delete(row);
    }

    for (const [row, animation] of active.current) {
      if (!stale && seen.current.has(row)) continue;

      animation.cancel();
      active.current.delete(row);
    }

    if (!animate || stale || !entrants.length) return;

    const visible: Element[] = [];
    for (const row of entrants) {
      const bounds = row.getBoundingClientRect();

      if (bounds.height > 0 && bounds.bottom > 0 && bounds.top < window.innerHeight) {
        visible.push(row);
      } else if (observer.current) {
        pending.current.add(row);
        observer.current.observe(row);
      }
    }

    enter(visible, false);
  });

  function enter(rows: Element[], scrolling: boolean) {
    const interval = Math.min(ROW_INTERVAL_MS, MAX_STAGGER_MS / Math.max(1, rows.length - 1));

    for (const [index, row] of rows.entries()) {
      const animation = playMotion(row, [
        { opacity: scrolling ? .72 : .52, translate: scrolling ? '0 6px' : '0 11px', scale: .993 },
        { opacity: 1, translate: 'none', scale: 1 }
      ], { duration: ROW_ENTRANCE_MS, delay: index * interval, fill: 'backwards' });

      if (!animation) continue;

      active.current.set(row, animation);

      const forget = () => {
        if (active.current.get(row) === animation) active.current.delete(row);
      };

      void animation.finished.then(forget, forget);
    }
  }

  return h(Tag, {
    ref: (element: HTMLElement | null) => { root.current = element; },
    class: className ? `list-rows ${className}` : 'list-rows',
    role,
    'aria-label': label,
    'aria-busy': stale || undefined,
    inert: stale || undefined,
    'data-stale': stale || undefined
  }, children);
}

export function ListLoading({ label, compact = false }: { label: string; compact?: boolean }) {
  return (
    <div class={`list-skeleton${compact ? ' compact' : ''}`} role="status">
      <span class="sr-only">{label}</span>
      <div aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <div class="list-skeleton-row" key={index}>
            <span class="list-skeleton-icon" />
            <div class="list-skeleton-text"><span /><span /></div>
            <span class="list-skeleton-state" />
          </div>
        ))}
      </div>
    </div>
  );
}
