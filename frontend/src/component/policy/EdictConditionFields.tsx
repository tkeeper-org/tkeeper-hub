import type { EdictConditionDraft } from '../../model/edict-builder.ts';
import type { EdictDocument, EdictSymbol } from '../../model/edict.ts';
import { edictSourceType, edictSymbols, edictTypeName, flattenEdictFields } from '../../util/edict-types.ts';
import { edictLabel } from '../../util/edict-explain.ts';
import { Select } from '../common/Select.tsx';
import { EdictValueFields } from './EdictValueFields.tsx';
import { PolicySourceEditor } from './PolicySourceEditor.tsx';

const comparisons = [
  ['==', 'is'],
  ['!=', 'is not'],
  ['<', 'is less than'],
  ['<=', 'is at most'],
  ['>', 'is greater than'],
  ['>=', 'is at least'],
  ['in', 'is in'],
  ['not in', 'is not in']
];

function Comparison({
  value,
  onChange,
  fields,
  document,
  symbols
}: {
  value: Extract<EdictConditionDraft, { kind: 'comparison' }>;
  onChange: (value: EdictConditionDraft) => void;
  fields: EdictSymbol[];
  document: EdictDocument;
  symbols: EdictSymbol[];
}) {
  const field = fields.find((item) => item.name === value.left);
  const underlying = field?.type.kind === 'Optional' ? field.type.element : field?.type;
  const numeric = underlying?.kind === 'Integer' || underlying?.kind === 'Number';
  const operators = comparisons.filter(([operator]) => ['==', '!=', 'in', 'not in'].includes(operator) || numeric);
  const type = ['in', 'not in'].includes(value.operator)
    ? { kind: 'List', element: field?.type ?? { kind: 'Text' } }
    : ['<', '<=', '>', '>='].includes(value.operator)
      ? (underlying ?? { kind: 'Unknown' })
      : (field?.type ?? { kind: 'Unknown' });

  return (
    <div class="edict-comparison">
      <label class="field">
        Field
        <Select
          value={value.left}
          onChange={(event) => {
            const selected = fields.find((item) => item.name === event.currentTarget.value);

            onChange({
              ...value,
              left: event.currentTarget.value,
              operator: '==',
              right: selected?.type.kind === 'Text' ? '""' : selected?.type.kind === 'Boolean' ? 'true' : ''
            });
          }}
        >
          <option value="">Choose a field or value</option>
          {value.left && !field && <option value={value.left}>{value.left}</option>}
          {fields
            .filter((item) => item.type.kind !== 'Record' && item.type.kind !== 'Approver')
            .map((item) => (
              <option key={item.name} value={item.name}>
                {edictLabel(item.name)} · {edictTypeName(item.type)}
              </option>
            ))}
        </Select>
      </label>
      <label class="field">
        Condition
        <Select
          value={value.operator}
          onChange={(event) =>
            onChange({
              ...value,
              operator: event.currentTarget.value,
              right: ['in', 'not in'].includes(event.currentTarget.value) ? '[]' : ''
            })
          }
        >
          {operators.map(([operator, label]) => (
            <option key={operator} value={operator}>
              {label}
            </option>
          ))}
        </Select>
      </label>
      <div class="edict-comparison-value">
        <span class="field-label">Compare with</span>
        <EdictValueFields
          key={value.left + value.operator}
          expected={type}
          source={value.right}
          onChange={(right) => onChange({ ...value, right })}
          document={document}
          symbols={symbols}
        />
      </div>
    </div>
  );
}

export function EdictConditionFields({
  value,
  onChange,
  document,
  symbols,
  depth = 0
}: {
  value: EdictConditionDraft;
  onChange: (value: EdictConditionDraft) => void;
  document: EdictDocument;
  symbols?: EdictSymbol[];
  depth?: number;
}) {
  const scope = symbols ?? edictSymbols(document);
  const fields = flattenEdictFields(scope);

  if (value.kind === 'comparison') {
    return <Comparison value={value} onChange={onChange} fields={fields} document={document} symbols={scope} />;
  }

  if (value.kind === 'collection') {
    const collections = fields.flatMap((field) =>
      field.type.kind === 'List'
        ? [field]
        : field.type.kind === 'Map'
          ? [{ ...field, name: field.name + '.values()', type: { kind: 'List', element: field.type.element } }]
          : []
    );

    const type = edictSourceType(value.collection, document, scope);
    const nested = [
      ...scope,
      { name: value.parameter, type: type.element ?? { kind: 'Unknown' }, detail: 'Item from this collection.' }
    ];

    return (
      <fieldset class="edict-condition-group">
        <legend>Check a collection</legend>
        <label class="field">
          Collection
          <Select
            value={value.collection}
            onChange={(event) => onChange({ ...value, collection: event.currentTarget.value })}
          >
            <option value="">Choose a list</option>
            {value.collection && !collections.some((field) => field.name === value.collection) && (
              <option value={value.collection}>{value.collection}</option>
            )}
            {collections.map((field) => (
              <option key={field.name} value={field.name}>
                {edictLabel(field.name)} · {edictTypeName(field.type)}
              </option>
            ))}
          </Select>
        </label>
        <label class="field">
          Require
          <Select
            value={value.operation}
            onChange={(event) => onChange({ ...value, operation: event.currentTarget.value as 'all' | 'any' })}
          >
            <option value="all">Every item matches</option>
            <option value="any">At least one item matches</option>
          </Select>
        </label>
        <EdictConditionFields
          value={value.condition}
          onChange={(condition) => onChange({ ...value, condition })}
          document={document}
          symbols={nested}
          depth={depth + 1}
        />
        <p class="field-note">
          {value.operation === 'all'
            ? 'An empty list passes. Add a count condition if at least one item is required.'
            : 'An empty list fails.'}
        </p>
      </fieldset>
    );
  }

  if (value.kind === 'expression')
    return (
      <div class="edict-expression-field">
        <label class="field">Condition expression</label>
        <PolicySourceEditor
          source={value.source}
          format="EDICT"
          roots={[]}
          issues={[]}
          onChange={(source) => onChange({ kind: 'expression', source })}
          completionContext={{ document, symbols: scope }}
          compact
        />
        <p class="field-note">This expression is kept exactly as written.</p>
      </div>
    );

  return (
    <fieldset class="edict-condition-group">
      <legend>{depth ? 'Condition group' : 'Conditions'}</legend>
      <label class="field">
        Match
        <Select
          value={value.join}
          onChange={(event) => onChange({ ...value, join: event.currentTarget.value as 'and' | 'or' })}
        >
          <option value="and">All conditions</option>
          <option value="or">At least one condition</option>
        </Select>
      </label>
      {value.items.map((item, index) => (
        <div class="edict-condition-item" key={index}>
          <EdictConditionFields
            value={item}
            onChange={(next) =>
              onChange({ ...value, items: value.items.map((item, position) => (position === index ? next : item)) })
            }
            document={document}
            symbols={symbols}
            depth={depth + 1}
          />
          <button
            type="button"
            class="text-button danger"
            onClick={() => onChange({ ...value, items: value.items.filter((_, position) => position !== index) })}
          >
            Remove condition
          </button>
        </div>
      ))}
      <div class="edict-inline-actions">
        <button
          type="button"
          class="button"
          onClick={() =>
            onChange({ ...value, items: [...value.items, { kind: 'comparison', left: '', operator: '==', right: '' }] })
          }
        >
          Add condition
        </button>
        {depth < 5 && (
          <>
            <button
              type="button"
              class="text-button"
              onClick={() => onChange({ ...value, items: [...value.items, { kind: 'group', join: 'or', items: [] }] })}
            >
              Add group
            </button>
            <button
              type="button"
              class="text-button"
              onClick={() =>
                onChange({
                  ...value,
                  items: [
                    ...value.items,
                    {
                      kind: 'collection',
                      collection: '',
                      operation: 'all',
                      parameter: 'item',
                      condition: { kind: 'group', join: 'and', items: [] }
                    }
                  ]
                })
              }
            >
              Check a list
            </button>
          </>
        )}
        <button
          type="button"
          class="text-button"
          onClick={() => onChange({ ...value, items: [...value.items, { kind: 'expression', source: '' }] })}
        >
          Add expression
        </button>
      </div>
    </fieldset>
  );
}
