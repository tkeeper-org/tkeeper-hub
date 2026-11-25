import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Actor } from '../../model/hub.ts';
import { reveal } from '../../util/motion.ts';
import { AppearanceControl } from './AppearanceControl.tsx';
import { Icon } from './Icon.tsx';

export function AccountMenu({ actor, onSignOut, inline = false }: {
  actor: Actor;
  onSignOut: () => void;
  inline?: boolean;
}) {
  const name = actor.displayName?.trim() || actor.subject;
  const initial = name[Symbol.iterator]().next().value?.toUpperCase();
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const label = useRef<HTMLElement>(null);
  const options = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const optionsId = useId();

  useLayoutEffect(() => {
    if (!open) return;

    const animation = reveal(options.current, inline ? -1 : 1);

    return () => animation?.cancel();
  }, [open, inline]);

  useEffect(() => {
    const element = label.current;

    if (!element) return;

    const measure = () => setTruncated(element.scrollWidth > element.clientWidth);
    const observer = new ResizeObserver(measure);

    observer.observe(element);
    measure();

    return () => observer.disconnect();
  }, [name]);

  useEffect(() => {
    if (!open || inline) return;

    function dismissOutside(event: Event) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) setOpen(false);
    }

    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);

    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
    };
  }, [open, inline]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function signOut() {
    close();
    onSignOut();
  }

  function toggle() {
    trigger.current?.focus();
    setOpen((expanded) => !expanded);
  }

  return (
    <div
      class={`account-menu${inline ? ' account-menu-inline' : ''}`}
      ref={menu}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;

        event.preventDefault();
        event.stopPropagation();
        close();
      }}
    >
      <button
        type="button"
        class="account-trigger"
        ref={trigger}
        aria-label={`Account for ${name}`}
        aria-expanded={open}
        aria-controls={optionsId}
        onClick={toggle}
      >
        <span class="avatar" aria-hidden="true">{initial}</span>
        <bdi class="account-name" ref={label}>{name}</bdi>
        <Icon name="chevron" size={15} />
      </button>
      <div class="account-options" ref={options} id={optionsId} hidden={!open}>
        {truncated && (
          <div class="account-full-name" tabIndex={0}>
            <bdi>{name}</bdi>
          </div>
        )}
        <AppearanceControl inMenu />
        <button type="button" class="account-sign-out" onClick={signOut}>
          <Icon name="logout" size={18} />
          Sign out
        </button>
      </div>
    </div>
  );
}
