declare const __HUB_SPRING_CURVE__: string;

const STANDARD_EASE = 'cubic-bezier(.23, .72, .25, 1)';
const SPRING_EASE = typeof __HUB_SPRING_CURVE__ === 'string' ? __HUB_SPRING_CURVE__ : STANDARD_EASE;
export const MOTION_EXIT = 'cubic-bezier(.4, 0, .72, .62)';

export function playMotion(element: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions) {
  if (!element || typeof element.animate !== 'function') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const easing = options.easing ?? (window.CSS?.supports('animation-timing-function', SPRING_EASE) ? SPRING_EASE : STANDARD_EASE);

  return element.animate(frames, { ...options, easing });
}

export function reveal(element: HTMLElement | null, direction = 1) {
  return playMotion(element, [
    { opacity: .72, translate: `0 ${direction * 4}px` },
    { opacity: 1, translate: 'none' }
  ], { duration: 210 });
}

export function fadeIn(element: Element | null, opacity = .76) {
  return playMotion(element, [{ opacity }, { opacity: 1 }], { duration: 170, easing: STANDARD_EASE });
}

export function enterPanels(container: HTMLElement | null, selector?: string) {
  const panels = container ? (selector ? Array.from(container.querySelectorAll(selector)) : [container]) : [];
  const animations = panels.map((panel, index) => playMotion(panel, [
    { opacity: .64, translate: '0 9px', scale: .985 },
    { opacity: 1, translate: 'none', scale: 1 }
  ], { duration: 300, delay: Math.min(index, 3) * 28, fill: 'backwards' }));

  return () => animations.forEach((animation) => animation?.cancel());
}
