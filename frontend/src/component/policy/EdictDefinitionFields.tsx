import { useState } from 'preact/hooks';
import type { EdictDeclaration, EdictDocument } from '../../model/edict.ts';
import { EDICT_IDENTIFIER } from '../../constant/edict.ts';
import { child, children, terminals } from '../../language/edict/parser.ts';
import { edictSymbols, edictType } from '../../util/edict-types.ts';
import { useFormPending } from '../../util/useFormPending.ts';
import { EdictLiteralInput, EdictTypeSelect } from './EdictFormControls.tsx';
import { PolicySourceEditor } from './PolicySourceEditor.tsx';
import { Select } from '../common/Select.tsx';

export function EdictDefinitionFields({
  document,
  declaration,
  kind = 'binding',
  onApply,
  onCancel,
  onPendingChange
}: {
  document: EdictDocument;
  declaration?: EdictDeclaration;
  kind?: string;
  onApply: (source: string) => void;
  onCancel: () => void;
  onPendingChange?: (pending: boolean) => void;
}) {
  const fn = kind === 'functionDeclaration';

  const [name, setName] = useState(declaration?.name ?? '');
  const [type, setType] = useState(declaration ? (declaration.type ?? '') : fn ? 'Boolean' : 'Number');
  const [mode, setMode] = useState('expression');

  const block = declaration && child(declaration.node, 'block');

  const [value, setValue] = useState(
    fn ? (block ? block.text.slice(1, -1).trim() : 'return amount > 0') : (declaration?.value ?? '100')
  );

  const [parameters, setParameters] = useState(
    declaration
      ? children(declaration.node, 'parameter').map((parameter) => ({
          name: terminals(parameter)[0]?.text ?? '',
          type: child(parameter, 'typeReference')?.text ?? ''
        }))
      : [{ name: 'amount', type: 'Number' }]
  );

  const changed = useFormPending({ name, type, mode, value, parameters }, onPendingChange);

  const inputs = new Set(
    document.declarations.filter((item) => item.kind === 'inputDeclaration').map((item) => item.name)
  );
  const symbols = edictSymbols(document).filter((symbol) => !inputs.has(symbol.name));

  if (fn) {
    const scope = parameters.map((parameter) => ({
      name: parameter.name,
      type: edictType(parameter.type, document),
      detail: 'Function parameter.'
    }));

    symbols.push(...scope);
  }

  const completionContext = { document, symbols };

  const valid =
    EDICT_IDENTIFIER.test(name) &&
    value.trim() &&
    (!fn || parameters.every((item) => EDICT_IDENTIFIER.test(item.name)));

  return (
    <section class="edict-detail">
      <header>
        <h2>
          {declaration ? 'Edit' : 'Add'} {fn ? 'function' : 'named value'}
        </h2>
        <p>
          {fn
            ? 'Pass inputs as parameters. Every execution path must return a value.'
            : 'Give a constant a name so several rules can use it.'}
        </p>
      </header>
      <div class="edict-field-grid">
        <label class="field">
          Name
          <input
            value={name}
            onInput={(event) => setName(event.currentTarget.value)}
            placeholder={fn ? 'permittedAmount' : 'maximum'}
          />
        </label>
        <div>
          <label class="checkbox-field">
            <input
              type="checkbox"
              checked={Boolean(type)}
              onChange={(event) => setType(event.currentTarget.checked ? (fn ? 'Boolean' : 'Number') : '')}
            />
            Specify {fn ? 'result' : 'value'} type
          </label>
          {type && <EdictTypeSelect value={type} onChange={setType} document={document} />}
        </div>
      </div>
      {fn ? (
        <>
          <fieldset>
            <legend>Parameters</legend>
            {parameters.map((parameter, index) => (
              <div class="edict-native-parameter" key={index}>
                <label class="field">
                  Name
                  <input
                    value={parameter.name}
                    onInput={(event) =>
                      setParameters((rows) =>
                        rows.map((row, position) =>
                          position === index ? { ...row, name: event.currentTarget.value } : row
                        )
                      )
                    }
                  />
                </label>
                <div>
                  <label class="checkbox-field">
                    <input
                      type="checkbox"
                      checked={Boolean(parameter.type)}
                      onChange={(event) =>
                        setParameters((rows) =>
                          rows.map((row, position) =>
                            position === index ? { ...row, type: event.currentTarget.checked ? 'Number' : '' } : row
                          )
                        )
                      }
                    />
                    Specify type
                  </label>
                  {parameter.type && (
                    <EdictTypeSelect
                      value={parameter.type}
                      document={document}
                      onChange={(type) =>
                        setParameters((rows) =>
                          rows.map((row, position) => (position === index ? { ...row, type } : row))
                        )
                      }
                    />
                  )}
                </div>
                <button
                  type="button"
                  class="text-button danger"
                  onClick={() => setParameters((rows) => rows.filter((_, position) => position !== index))}
                >
                  Remove parameter
                </button>
              </div>
            ))}
            <button
              type="button"
              class="text-button"
              onClick={() => setParameters((rows) => [...rows, { name: '', type: 'Number' }])}
            >
              Add parameter
            </button>
          </fieldset>
          <label class="field">Function body</label>
          <PolicySourceEditor
            source={value}
            format="EDICT"
            roots={[]}
            issues={[]}
            onChange={setValue}
            completionContext={completionContext}
            compact
          />
        </>
      ) : (
        <>
          <label class="field">
            Set from
            <Select value={mode} onChange={(event) => setMode(event.currentTarget.value)}>
              <option value="expression">An expression</option>
              <option value="literal">A value</option>
            </Select>
          </label>
          {mode === 'literal' ? (
            <label class="field">
              Value
              <EdictLiteralInput type={edictType(type, document)} value={value} onChange={setValue} />
            </label>
          ) : (
            <>
              <label class="field">Expression</label>
              <PolicySourceEditor
                source={value}
                format="EDICT"
                roots={[]}
                issues={[]}
                onChange={setValue}
                completionContext={completionContext}
                compact
              />
            </>
          )}
        </>
      )}
      <div class="flow-actions">
        <button type="button" class="button" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          class="button primary"
          disabled={!valid || !changed}
          onClick={() =>
            onApply(
              fn
                ? `fn ${name}(${parameters.map((parameter) => `${parameter.name}${parameter.type ? ': ' + parameter.type : ''}`).join(', ')})${type ? ': ' + type : ''} {\n        ${value.trim().replaceAll('\n', '\n        ')}\n    }`
                : `let ${name}${type ? ': ' + type : ''} = ${value}`
            )
          }
        >
          Apply {fn ? 'function' : 'value'}
        </button>
      </div>
    </section>
  );
}
