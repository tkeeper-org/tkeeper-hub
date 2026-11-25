import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { fadeIn, playMotion } from '../../util/motion.ts';

export function MotionRegion({ children, class: className, step, observe = false, page = false }: {
  children: ComponentChildren;
  class?: string;
  step?: string | number | boolean;
  observe?: boolean;
  page?: boolean;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const size = useRef({ height: 0, width: 0 });
  const previous = useRef<typeof step>(undefined);
  const resizing = useRef<Animation>(undefined);
  const entering = useRef<Animation>(undefined);

  function measure(animate: boolean) {
    const region = outer.current;
    const content = inner.current;

    if (!region || !content) return;

    const next = { height: content.offsetHeight, width: content.offsetWidth };
    const last = size.current;
    const start = resizing.current ? region.offsetHeight : last.height;

    size.current = next;

    if (next.width !== last.width) {
      resizing.current?.cancel();

      return;
    }

    if (!animate || !last.width || Math.abs(next.height - last.height) < 2) return;

    resizing.current?.cancel();
    resizing.current = playMotion(region, [{ height: `${start}px` }, { height: `${next.height}px` }], { duration: 280 });

    const animation = resizing.current;

    if (!animation) {
      delete region.dataset.resizing;

      return;
    }

    region.dataset.resizing = '';

    const finish = () => {
      if (resizing.current !== animation) return;

      resizing.current = undefined;
      delete region.dataset.resizing;
    };

    void animation.finished.then(finish, finish);
  }

  useLayoutEffect(() => {
    const last = previous.current;
    const changed = last !== undefined && step !== undefined && last !== step;
    const direction = typeof last === 'number' && typeof step === 'number' && step < last ? -1 : 1;

    previous.current = step;
    if (!page) measure(changed);

    if (changed) {
      entering.current?.cancel();
      entering.current = page ? fadeIn(inner.current, .88) : playMotion(inner.current, [
        { opacity: .72, translate: `${direction * 9}px 0` },
        { opacity: 1, translate: 'none' }
      ], { duration: 240 });
    }
  }, [step, page]);

  useLayoutEffect(() => {
    const content = inner.current;

    if (page || !content || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => measure(observe));

    observer.observe(content);

    return () => observer.disconnect();
  }, [observe, page]);

  useLayoutEffect(() => () => {
    resizing.current?.cancel();
    entering.current?.cancel();
  }, []);

  return (
    <div ref={outer} class={className ? `motion-region ${className}` : 'motion-region'}>
      <div ref={inner} class="motion-region-content">{children}</div>
    </div>
  );
}
