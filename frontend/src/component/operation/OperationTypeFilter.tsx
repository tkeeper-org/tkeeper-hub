import { useEffect, useRef, useState } from 'preact/hooks';
import type { SelectOption } from '../../model/select.ts';
import { filterSelectOptions } from '../../util/select.ts';
import { Icon } from '../common/Icon.tsx';
import { Modal } from '../common/Modal.tsx';
import { OperationKindIcon } from './OperationIcon.tsx';

export function OperationTypeFilter({ options, value, onChange }: {
  options: SelectOption[];
  value: string;
  onChange: (kind: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const selected = options.find((option) => option.value === value);

  return (
    <div class="operation-type-filter">
      <button
        class="button operation-type-trigger"
        type="button"
        ref={trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={selected ? `Operation type: ${selected.label}` : 'Operation type'}
        onClick={() => {
          trigger.current?.focus();
          setOpen(true);
        }}
      >
        <span>{selected?.label ?? 'All types'}</span>
        <Icon name="chevron" size={15} />
      </button>
      {selected && (
        <button
          class="icon-button operation-type-clear"
          type="button"
          aria-label="Clear operation type"
          onClick={() => {
            trigger.current?.focus();
            onChange('');
          }}
        >
          <Icon name="close" size={15} />
        </button>
      )}
      {open && (
        <OperationTypePicker
          options={options}
          value={value}
          onClose={() => setOpen(false)}
          onSelect={(kind) => {
            onChange(kind);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function OperationTypePicker({ options, value, onSelect, onClose }: {
  options: SelectOption[];
  value: string;
  onSelect: (kind: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const results = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  const categories = [...new Set(options.map((option) => option.group))];
  const scope = categories.includes(category) ? category : '';
  const candidates = scope ? options.filter((option) => option.group === scope) : options;
  const matches = filterSelectOptions(candidates, query);
  const groups = scope ? [scope] : categories;

  useEffect(() => {
    if (results.current) results.current.scrollTop = 0;
  }, [category, query]);

  return (
    <Modal title="Operation type" onClose={onClose} wide className="operation-type-picker" dismissOnBackdrop>
      <form class="operation-type-search" role="search" onSubmit={(event) => {
        event.preventDefault();
        if (matches.length === 1) onSelect(matches[0].value);
      }}>
        <Icon name="search" size={17} />
        <input
          type="search"
          ref={search}
          aria-label="Search operation types"
          placeholder="Search types or networks"
          autoComplete="off"
          value={query}
          onInput={(event) => setQuery(event.currentTarget.value)}
        />
        {query && (
          <button type="button" class="icon-button" aria-label="Clear type search" onClick={() => {
            setQuery('');
            search.current?.focus();
          }}>
            <Icon name="close" size={15} />
          </button>
        )}
      </form>
      <div class="operation-type-picker-body">
        <div class="operation-type-categories" role="group" aria-label="Operation categories">
          {['', ...categories].map((name) => (
            <button type="button" key={name} aria-pressed={name === scope} onClick={() => setCategory(name)}>
              {name || 'All'}
            </button>
          ))}
        </div>
        <div class="operation-type-results" ref={results}>
          {!matches.length && <p class="operation-type-empty" role="status">No matching types.</p>}
          {groups.map((name) => {
            const items = matches.filter((option) => option.group === name);

            if (!items.length) return null;

            return (
              <section class="operation-type-section" key={name} aria-label={name}>
                {!scope && <h3>{name}</h3>}
                {items.map((option) => (
                  <button
                    type="button"
                    class="operation-type-option"
                    key={option.value}
                    aria-pressed={option.value === value}
                    onClick={() => onSelect(option.value)}
                  >
                    <span aria-hidden="true"><OperationKindIcon kind={option.value} /></span>
                    <span>{option.label}</span>
                    {option.value === value && <Icon name="check" size={17} />}
                  </button>
                ))}
              </section>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
