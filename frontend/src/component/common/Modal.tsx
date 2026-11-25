import type { ComponentChildren } from 'preact';
import { useId, useLayoutEffect, useRef } from 'preact/hooks';
import { Icon } from './Icon.tsx';
import { keepFocusInside } from '../../util/focus.ts';
import { MOTION_EXIT, playMotion } from '../../util/motion.ts';
import { MotionRegion } from './MotionRegion.tsx';

const OPEN_MS = 280;
const CLOSE_MS = 160;

export function Modal({
  title,
  children,
  headerActions,
  onClose,
  busy = false,
  wide = false,
  dismissible = true,
  className = '',
  id,
  dismissOnBackdrop = false,
  resizeContent = false
}: {
  title: string;
  children: ComponentChildren;
  headerActions?: ComponentChildren;
  onClose: () => void;
  busy?: boolean;
  wide?: boolean;
  dismissible?: boolean;
  className?: string;
  id?: string;
  dismissOnBackdrop?: boolean;
  resizeContent?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  const animation = useRef<Animation>(undefined);
  const closing = useRef(false);

  const titleId = useId();

  closeRef.current = onClose;

  useLayoutEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement as HTMLElement | null;

    if (!element) return;

    element.showModal();
    animation.current = playMotion(element, [dismissedFrame(element), {
      opacity: 1, translate: 'none', scale: 'none'
    }], { duration: OPEN_MS });

    return () => {
      animation.current?.cancel();
      element.close();
      previous?.focus();
    };
  }, []);

  const canClose = !busy && dismissible;

  function dismiss() {
    if (!canClose || closing.current) return;

    const element = dialog.current;

    if (!element) {
      closeRef.current();

      return;
    }

    const { opacity, translate, scale } = getComputedStyle(element);

    animation.current?.cancel();

    const ending = playMotion(element, [{ opacity, translate, scale }, { ...dismissedFrame(element), opacity: 0 }], {
      duration: CLOSE_MS,
      easing: MOTION_EXIT,
      fill: 'forwards'
    });

    if (!ending) {
      closeRef.current();

      return;
    }

    animation.current = ending;
    closing.current = true;
    element.dataset.dismissing = '';
    element.inert = true;

    void ending.finished.then(() => {
      element.inert = false;
      closeRef.current();
    }, () => {});
  }

  const close = dismissible && (
    <button class="icon-button" type="button" onClick={dismiss} disabled={busy} aria-label="Close">
      <Icon name="close" />
    </button>
  );

  return (
    <dialog
      ref={dialog}
      id={id}
      class={`modal${wide ? ' modal-wide' : ''}${className ? ` ${className}` : ''}`}
      aria-labelledby={titleId}
      onKeyDown={keepFocusInside}
      onClick={(event) => {
        const clickedBackdrop = event.target === event.currentTarget;

        if (dismissOnBackdrop && clickedBackdrop) dismiss();
      }}
      onCancel={(event) => {
        event.preventDefault();

        dismiss();
      }}
    >
      <div class="modal-head">
        <h2 id={titleId}>{title}</h2>
        {headerActions ? <div class="modal-head-actions">{headerActions}{close}</div> : close}
      </div>
      {resizeContent ? <MotionRegion observe>{children}</MotionRegion> : children}
    </dialog>
  );
}

function dismissedFrame(element: HTMLElement): Keyframe {
  const style = getComputedStyle(element);

  return {
    opacity: style.getPropertyValue('--modal-entry-opacity').trim() || .35,
    translate: style.getPropertyValue('--modal-travel').trim() || '0 8px',
    scale: style.getPropertyValue('--modal-scale').trim() || '.975'
  };
}
