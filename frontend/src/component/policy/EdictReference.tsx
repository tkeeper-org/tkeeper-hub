import type { EdictDocument, EdictSymbol } from '../../model/edict.ts';
import { useState } from 'preact/hooks';
import { edictTypeName, flattenEdictFields } from '../../util/edict-types.ts';
import { edictLabel } from '../../util/edict-explain.ts';
import { EdictFunctions } from './EdictFunctions.tsx';

export function EdictReference({
  symbols,
  document,
  modules = ['core', 'commons'],
  onInsert,
  readOnly = false
}: {
  symbols: EdictSymbol[];
  document?: EdictDocument | null;
  modules?: string[];
  onInsert: (text: string) => void;
  readOnly?: boolean;
}) {
  const [view, setView] = useState<'fields' | 'functions'>('fields');

  const helpers = new Set(
    document?.declarations.filter((item) => item.kind === 'functionDeclaration').map((item) => item.name)
  );

  const fields = flattenEdictFields(symbols.filter((symbol) => !helpers.has(symbol.name))).filter(
    (symbol) =>
      !['Approver', 'Unknown'].includes(symbol.type.kind) &&
      (symbol.type.kind !== 'Record' || Object.keys(symbol.type.fields ?? {}).length > 0)
  );

  return (
    <aside class="edict-reference" aria-label="Policy reference">
      <div class="edict-reference-switch" role="group" aria-label="Reference view">
        <button type="button" aria-pressed={view === 'fields'} onClick={() => setView('fields')}>
          Fields
        </button>
        <button type="button" aria-pressed={view === 'functions'} onClick={() => setView('functions')}>
          Functions
        </button>
      </div>
      <div hidden={view !== 'functions'}>
        <EdictFunctions document={document} modules={modules} onInsert={onInsert} readOnly={readOnly} />
      </div>
      <div hidden={view !== 'fields'}>
        {fields.length ? (
          <ul class="edict-reference-fields">
            {fields.map((field) => (
              <li key={field.name}>
                <button type="button" disabled={readOnly} title={field.detail} onClick={() => onInsert(field.name)}>
                  <span>{field.label ?? edictLabel(field.name)}</span>
                  <small>
                    {field.name} · {edictTypeName(field.type)}
                  </small>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>Declare fields inside input request to use them in conditions.</p>
        )}
        <details class="edict-writing-help">
          <summary>Rule syntax</summary>
          <dl>
            <div>
              <dt>Allow</dt>
              <dd>An allow permits matching requests.</dd>
            </div>
            <div>
              <dt>Deny</dt>
              <dd>A deny blocks matching requests.</dd>
            </div>
            <div>
              <dt>Require</dt>
              <dd>A require rule permits matching requests after approval, subject to deny rules.</dd>
            </div>
          </dl>
          <p>Insert adds rules and approvers. Conditions inside when must all match.</p>
        </details>
        <details class="edict-writing-help">
          <summary>Keyboard</summary>
          <dl>
            <div>
              <dt>Tab</dt>
              <dd>Accept a suggestion, or indent</dd>
            </div>
            <div>
              <dt>Enter</dt>
              <dd>New line</dd>
            </div>
            <div>
              <dt>Shift-Tab</dt>
              <dd>Unindent</dd>
            </div>
            <div>
              <dt>Control-Space</dt>
              <dd>Suggestions</dd>
            </div>
            <div>
              <dt>Option-Shift-F</dt>
              <dd>Format indentation</dd>
            </div>
            <div>
              <dt>Command-F</dt>
              <dd>Find</dd>
            </div>
            <div>
              <dt>Escape, then Tab</dt>
              <dd>Leave the editor</dd>
            </div>
          </dl>
        </details>
      </div>
    </aside>
  );
}
