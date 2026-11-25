import { createPortal } from 'preact/compat';
import type { SelectProps } from '../../model/select.ts';
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { scrollOptionIntoView } from '../../util/focus.ts';
import { reveal } from '../../util/motion.ts';
import { filterSelectOptions, selectOptions } from '../../util/select.ts';
import { Icon } from './Icon.tsx';

export function Select(props: SelectProps) {
  const { searchable: searchPreference, children, ...nativeProps } = props;
  const options = selectOptions(children);

  const [uncontrolled, setUncontrolled] = useState(String(props.defaultValue ?? options[0]?.value ?? ''));

  const value = String(props.value ?? uncontrolled);
  const selected = options.find((option) => option.value === value);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState('');

  const [label, setLabel] = useState('Choose a value');
  const [invalid, setInvalid] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 240, maxHeight: 320, above: false });

  const root = useRef<HTMLDivElement>(null);
  const native = useRef<HTMLSelectElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  const id = useId();
  const listId = `select-${id}`;

  const searchable = searchPreference ?? options.length >= 8;
  const matches = filterSelectOptions(options, query);
  const enabled = matches.filter((option) => !option.disabled);
  const activeIndex = matches.findIndex((option) => option.value === active);
  const activeId = activeIndex < 0 ? undefined : `${listId}-${activeIndex}`;

  useLayoutEffect(() => {
    const field = root.current?.closest('label');
    const copy = field?.cloneNode(true) as HTMLElement | undefined;

    copy
      ?.querySelectorAll('.smart-select, .field-note, .field-error, .optional')
      .forEach((element) => element.remove());

    const next = String(props['aria-label'] ?? copy?.textContent?.trim() ?? 'Choose a value');

    if (next !== label) setLabel(next);

    if (open && native.current?.matches(':disabled')) setOpen(false);
  });

  useLayoutEffect(() => {
    if (!open) return;

    const place = () => {
      const rect = trigger.current!.getBoundingClientRect();
      const availableBelow = window.innerHeight - rect.bottom - 12;
      const availableAbove = rect.top - 12;

      const above = availableBelow < 220 && availableAbove > availableBelow;
      const height = Math.min(360, above ? availableAbove : availableBelow);
      const width = Math.min(Math.max(rect.width, 240), window.innerWidth - 24);

      setPosition({
        left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
        top: above ? rect.top - 6 : rect.bottom + 6,
        width,
        maxHeight: Math.max(100, height),
        above
      });

      return above;
    };

    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      const inside = root.current?.contains(target) || popup.current?.contains(target);

      if (!inside) setOpen(false);
    };

    const animation = reveal(popup.current, place() ? 1 : -1);

    (searchable ? search.current : trigger.current)?.focus();

    document.addEventListener('pointerdown', outside);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);

    return () => {
      animation?.cancel();
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;

    if (!enabled.some((option) => option.value === active)) setActive(enabled[0]?.value ?? '');

    const viewport = list.current;
    const item = viewport?.querySelector<HTMLElement>('[data-active="true"]');

    if (!item || !viewport) return;

    scrollOptionIntoView(viewport, item);
  }, [open, query, active, options.map((option) => option.value + option.disabled).join('|')]);

  function close(restore = true) {
    setOpen(false);
    setQuery('');

    if (restore) trigger.current?.focus();
  }

  function show() {
    const firstEnabled = selected && !selected.disabled ? selected : options.find((option) => !option.disabled);

    setQuery('');
    setActive(firstEnabled?.value ?? '');
    setOpen(true);
  }

  function choose(next: string) {
    if (native.current?.matches(':disabled')) return;

    const selectable = options.some((option) => option.value === next && !option.disabled);

    if (!selectable) return;

    if (next === value) {
      close();

      return;
    }

    setUncontrolled(next);
    setInvalid(false);

    if (native.current) {
      native.current.value = next;
      native.current.dispatchEvent(new Event('input', { bubbles: true }));
      native.current.dispatchEvent(new Event('change', { bubbles: true }));
    }

    close();
  }

  function keys(event: KeyboardEvent & { currentTarget: HTMLElement }) {
    const commitsValue = event.key === 'Enter' || (event.key === ' ' && event.currentTarget === trigger.current);
    const movesToEdge = open && !searchable && ['Home', 'End'].includes(event.key);
    const typedCharacter = event.currentTarget === trigger.current && event.key.length === 1;
    const modifiedKey = event.ctrlKey || event.metaKey || event.altKey;

    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      close();

      return;
    }

    if (event.key === 'Tab' && open) {
      close();

      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();

      if (!open) {
        show();

        return;
      }

      const index = enabled.findIndex((option) => option.value === active);
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const next = Math.max(0, Math.min(enabled.length - 1, index + direction));

      setActive(enabled[next]?.value ?? '');

      return;
    }

    if (commitsValue) {
      event.preventDefault();

      if (!open) show();
      else if (activeIndex >= 0) choose(active);

      return;
    }

    if (movesToEdge) {
      event.preventDefault();

      setActive(enabled[event.key === 'Home' ? 0 : enabled.length - 1]?.value ?? '');

      return;
    }

    if (!typedCharacter || modifiedKey) return;

    event.preventDefault();

    if (!open) show();

    if (searchable) {
      setQuery((previous) => previous + event.key);

      return;
    }

    const letter = event.key.toLocaleLowerCase();
    const match = options.find((option) => !option.disabled && option.label.toLocaleLowerCase().startsWith(letter));

    setActive(match?.value ?? active);
  }

  return (
    <div class={`smart-select${props.class ? ` ${props.class}` : ''}`} ref={root}>
      <select
        {...nativeProps}
        role={undefined}
        ref={native}
        id={undefined}
        class="smart-select-native"
        hidden
        aria-hidden="true"
        tabIndex={-1}
        value={value}
        onInvalid={(event) => {
          event.preventDefault();
          setInvalid(true);
          trigger.current?.focus();
        }}
      >
        {children}
      </select>
      <button
        ref={trigger}
        id={props.id}
        type="button"
        role="combobox"
        class={`smart-select-trigger${invalid ? ' invalid' : ''}`}
        disabled={props.disabled}
        aria-label={label}
        aria-required={props.required}
        aria-invalid={invalid || undefined}
        aria-describedby={props['aria-describedby']}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && !searchable ? activeId : undefined}
        onKeyDown={keys}
        onClick={() => (open ? close() : show())}
      >
        <span>{selected?.label ?? 'Choose a value'}</span>
        <Icon name="chevron" size={15} />
      </button>
      {invalid && (
        <span class="field-error" role="alert">
          Choose a value.
        </span>
      )}
      {open &&
        createPortal(
          <div
            class="smart-select-popup"
            ref={popup}
            style={{
              left: position.left,
              top: position.top,
              width: position.width,
              maxHeight: position.maxHeight,
              transform: position.above ? 'translateY(-100%)' : undefined
            }}
          >
            {searchable && (
              <div class="smart-select-search">
                <Icon name="search" size={16} />
                <input
                  ref={search}
                  role="combobox"
                  aria-label={`Search ${label.toLocaleLowerCase()}`}
                  aria-expanded="true"
                  aria-controls={listId}
                  aria-autocomplete="list"
                  aria-activedescendant={activeId}
                  autoComplete="off"
                  placeholder="Search…"
                  value={query}
                  onInput={(event) => {
                    setQuery(event.currentTarget.value);
                    setActive('');
                  }}
                  onKeyDown={keys}
                />
              </div>
            )}
            <div class="smart-select-options" role="listbox" id={listId} aria-label={label} ref={list}>
              {matches.map((option, index) => (
                <div key={`${option.value}-${index}`}>
                  {option.group && (index === 0 || matches[index - 1].group !== option.group) && (
                    <div class="smart-select-group">{option.group}</div>
                  )}
                  <div
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={option.value === value}
                    aria-disabled={option.disabled || undefined}
                    data-active={option.value === active}
                    class="smart-select-option"
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => {
                      if (!option.disabled) setActive(option.value);
                    }}
                    onClick={() => choose(option.value)}
                  >
                    <span>
                      <span>{option.label}</span>
                      {option.description && <small>{option.description}</small>}
                    </span>
                    {option.value === value && <Icon name="check" size={16} />}
                  </div>
                </div>
              ))}
              {!matches.length && (
                <p class="smart-select-empty" role="status">
                  No matches. Try another search.
                </p>
              )}
            </div>
          </div>,
          root.current?.closest('dialog') ?? document.body
        )}
    </div>
  );
}
