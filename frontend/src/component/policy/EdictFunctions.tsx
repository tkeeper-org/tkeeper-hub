import { useState } from 'preact/hooks';
import type { EdictDocument } from '../../model/edict.ts';
import { EDICT_FUNCTION_MODULES } from '../../constant/edict-functions.ts';
import { edictCollectionFunctions, edictDocumentFunctions, edictFunctions } from '../../util/edict-functions.ts';
import { EdictCode } from './EdictCode.tsx';
import { Icon } from '../common/Icon.tsx';

export function EdictFunctions({
  document,
  modules,
  onInsert,
  readOnly
}: {
  document?: EdictDocument | null;
  modules: string[];
  onInsert: (text: string) => void;
  readOnly: boolean;
}) {
  const [query, setQuery] = useState('');

  const functions = [
    ...edictFunctions(document?.intent ?? '', modules),
    ...edictCollectionFunctions(),
    ...(document ? edictDocumentFunctions(document) : [])
  ];

  const search = query.trim().toLocaleLowerCase();
  const matches = functions.filter((fn) =>
    `${fn.label} ${fn.signature} ${fn.detail}`.toLocaleLowerCase().includes(search)
  );

  return (
    <div class="edict-functions">
      <label class="search">
        <Icon name="search" size={16} />
        <input
          type="search"
          aria-label="Search functions"
          placeholder="Search functions"
          value={query}
          onInput={(event) => setQuery(event.currentTarget.value)}
        />
      </label>
      {[...Object.keys(EDICT_FUNCTION_MODULES), 'document'].map((module) => {
        const items = matches.filter((fn) => fn.module === module);

        if (!items.length) return null;

        return (
          <section key={module}>
            <h3>
              {module === 'document'
                ? 'In this policy'
                : EDICT_FUNCTION_MODULES[module as keyof typeof EDICT_FUNCTION_MODULES].label}
            </h3>
            {items.map((fn) => (
              <details key={fn.label} class="edict-function">
                <summary>
                  <span>{fn.label}</span>
                </summary>
                <p class="edict-function-signature">{fn.signature}</p>
                <p>{fn.detail}</p>
                <div class="edict-source">
                  <EdictCode source={fn.insert} />
                </div>
                <button type="button" class="text-button" disabled={readOnly} onClick={() => onInsert(fn.insert)}>
                  Insert example
                </button>
              </details>
            ))}
          </section>
        );
      })}
      {!matches.length && <p role="status">No matching functions.</p>}
    </div>
  );
}
