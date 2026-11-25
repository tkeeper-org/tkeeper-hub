import type { ComponentChildren } from 'preact';
import { KEY_ID_PATTERN, KEY_LOOKUP_MAX_LENGTH } from '../../constant/ui.ts';
import { Empty } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';

export function KeySearch({
  value,
  onChange,
  onOpen,
  children
}: {
  value: string;
  onChange: (value: string) => void;
  onOpen?: (keyId: string) => void;
  children?: ComponentChildren;
}) {
  const keyId = value.trim();
  const valid = validKeyLookup(keyId);

  return (
    <form
      class="table-toolbar"
      role="search"
      aria-label="Identity Keys"
      onSubmit={(event) => {
        event.preventDefault();

        if (valid) onOpen?.(keyId);
      }}
    >
      <label class="search">
        <Icon name="search" />
        <input
          type="search"
          aria-label="Search keys by ID"
          placeholder="Search keys by ID"
          value={value}
          maxLength={KEY_LOOKUP_MAX_LENGTH}
          autoComplete="off"
          spellcheck={false}
          onInput={(event) => onChange(event.currentTarget.value)}
        />
      </label>
      {children}
    </form>
  );
}

export function KeySearchEmpty({
  value,
  filtered = false,
  listUnavailable = false,
  onOpen
}: {
  value: string;
  filtered?: boolean;
  listUnavailable?: boolean;
  onOpen?: (keyId: string) => void;
}) {
  const keyId = value.trim();
  const canFind = Boolean(onOpen && validKeyLookup(keyId));
  const hasFilters = keyId || filtered;

  const title = listUnavailable ? 'Find a key' : hasFilters ? 'No matching keys on this page' : 'No keys yet';

  return (
    <Empty
      title={title}
      action={
        canFind && (
          <button class="button" onClick={() => onOpen!(keyId)}>
            Find by full ID
          </button>
        )
      }
    >
      {listUnavailable
        ? 'Enter the full key ID to find it.'
        : hasFilters
          ? canFind
            ? 'This key may be on another page. Look it up using the full ID.'
            : 'Try another search or algorithm.'
          : 'Create a key or import one you already have.'}
    </Empty>
  );
}

function validKeyLookup(id: string): boolean {
  return id.length <= KEY_LOOKUP_MAX_LENGTH && KEY_ID_PATTERN.test(id);
}
