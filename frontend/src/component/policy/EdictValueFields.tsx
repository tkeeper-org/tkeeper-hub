import { EDICT_SIMPLE_LITERAL, EDICT_CALCULATIONS, EDICT_ROUNDING } from '../../constant/edict-value.ts';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { EdictDocument, EdictSymbol, EdictType } from '../../model/edict.ts';
import { child, children, terminals, unquote } from '../../language/edict/parser.ts';
import {
  edictSourceType,
  edictType,
  edictTypeName,
  edictTypesMatch,
  flattenEdictFields
} from '../../util/edict-types.ts';
import { readEdictCalculation, writeEdictCalculation } from '../../util/edict-value.ts';
import { edictLabel } from '../../util/edict-explain.ts';
import { EdictLiteralInput } from './EdictFormControls.tsx';
import { PolicySourceEditor } from './PolicySourceEditor.tsx';
import { Select } from '../common/Select.tsx';

function Calculation({
  source,
  onChange,
  expected,
  document,
  symbols,
  depth
}: {
  source: string;
  onChange: (source: string) => void;
  expected: EdictType;
  document: EdictDocument;
  symbols: EdictSymbol[];
  depth: number;
}) {
  const [value, setValue] = useState(() => {
    const parsed = readEdictCalculation(source);

    return parsed.operation === 'expression'
      ? { ...parsed, operation: expected.kind === 'Integer' ? 'count' : 'sum' }
      : parsed;
  });

  const emitted = useRef(source);

  useEffect(() => {
    if (source !== emitted.current) setValue(readEdictCalculation(source));

    emitted.current = source;
  }, [source]);

  const fields = flattenEdictFields(symbols);
  const functions = document.declarations.filter(
    (item) => item.kind === 'functionDeclaration' && edictTypesMatch(expected, edictType(item.type ?? '', document))
  );
  const functionsOptions = functions.map((fn) => ({
    id: 'fn:' + fn.name,
    label: fn.name,
    result: fn.type ?? 'Inferred result'
  }));
  const integerResult = expected.kind === 'Integer';
  const options = [
    ...EDICT_CALCULATIONS.filter((item) =>
      edictTypesMatch(expected, {
        kind: integerResult && ['sum', '+', '-', '*'].includes(item.id) ? 'Integer' : item.result
      })
    ),
    ...functionsOptions
  ];

  const update = (patch: Partial<typeof value>) => {
    const next = { ...value, ...patch };

    setValue(next);
    emitted.current = writeEdictCalculation(next);
    onChange(emitted.current);
  };

  const collection = value.collection
    ? (fields.find((item) => item.name === value.collection) ?? {
        name: value.collection,
        type: edictSourceType(value.collection, document, symbols)
      })
    : undefined;
  const itemSymbols = collection?.type.element
    ? [{ name: value.parameter, type: collection.type.element, detail: 'Item from the selected collection.' }]
    : [];
  const fn = functions.find((fn) => 'fn:' + fn.name === value.operation);
  const parameters = fn
    ? children(fn.node, 'parameter').map((parameter) => ({
        name: terminals(parameter)[0]?.text ?? '',
        type: edictType(child(parameter, 'typeReference')?.text ?? '', document)
      }))
    : value.operation === 'divide'
      ? [
          { name: 'Dividend', type: { kind: 'Number' } },
          { name: 'Divisor', type: { kind: 'Number' } },
          { name: 'Decimal places', type: { kind: 'Integer' } },
          { name: 'Rounding mode', type: { kind: 'Text' } }
        ]
      : value.operation === 'integer'
        ? [{ name: 'Numeric value', type: { kind: 'Number' } }]
        : [
            { name: 'First value', type: { kind: value.operation === '%' || integerResult ? 'Integer' : 'Number' } },
            { name: 'Second value', type: { kind: value.operation === '%' || integerResult ? 'Integer' : 'Number' } }
          ];

  return (
    <div class="edict-calculation-fields">
      <label class="field">
        Calculation
        <Select
          value={value.operation}
          onChange={(event) => {
            const operation = event.currentTarget.value;
            const target = functions.find((fn) => 'fn:' + fn.name === operation);
            const count = target
              ? children(target.node, 'parameter').length
              : operation === 'integer'
                ? 1
                : operation === 'divide'
                  ? 4
                  : 2;

            update({
              operation,
              arguments: Array.from({ length: count }, (_, index) =>
                operation === 'divide' && index === 2 ? '2' : operation === 'divide' && index === 3 ? '"HALF_UP"' : ''
              )
            });
          }}
        >
          {!options.some((item) => item.id === value.operation) && (
            <option value={value.operation}>{value.operation}</option>
          )}
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Select>
      </label>
      {value.operation === 'sum' || value.operation === 'count' ? (
        <>
          <label class="field">
            Collection
            <Select
              value={value.collection}
              onChange={(event) => update({ collection: event.currentTarget.value, projection: '' })}
            >
              <option value="">Choose a list or map</option>
              {value.collection && !fields.some((item) => item.name === value.collection) && (
                <option value={value.collection}>{value.collection}</option>
              )}
              {fields
                .filter(
                  (item) => item.type.kind === 'List' || (value.operation === 'count' && item.type.kind === 'Map')
                )
                .map((item) => (
                  <option key={item.name} value={item.name}>
                    {edictLabel(item.name)} · {edictTypeName(item.type)}
                  </option>
                ))}
            </Select>
          </label>
          {value.operation === 'sum' &&
            collection &&
            (value.projection || !['Number', 'Integer'].includes(collection.type.element?.kind ?? '')) && (
              <div class="edict-calculation-argument">
                <span class="field-label">Value to total</span>
                <EdictValueFields
                  expected={{ kind: integerResult ? 'Integer' : 'Number' }}
                  source={value.projection}
                  onChange={(projection) => update({ projection })}
                  document={document}
                  symbols={[...symbols, ...itemSymbols]}
                  depth={depth + 1}
                />
              </div>
            )}
          {value.operation === 'count' && collection?.type.kind === 'List' && (
            <>
              <label class="checkbox-field">
                <input
                  type="checkbox"
                  checked={Boolean(value.projection)}
                  onChange={(event) => update({ projection: event.currentTarget.checked ? 'true' : '' })}
                />
                Only matching items
              </label>
              {value.projection && (
                <div class="edict-calculation-argument">
                  <span class="field-label">Condition for each item</span>
                  <EdictValueFields
                    expected={{ kind: 'Boolean' }}
                    source={value.projection}
                    onChange={(projection) => update({ projection })}
                    document={document}
                    symbols={[...symbols, ...itemSymbols]}
                    depth={depth + 1}
                  />
                </div>
              )}
            </>
          )}
          <p class="field-note">
            {value.operation === 'sum' ? 'An empty list totals zero.' : 'An empty collection has zero items.'}
          </p>
        </>
      ) : (
        parameters.map((parameter, index) => (
          <div class="edict-calculation-argument" key={value.operation + '-' + index}>
            <span class="field-label">{parameter.name}</span>
            {value.operation === 'divide' && index === 3 ? (
              <Select
                aria-label="Rounding mode"
                value={unquote(value.arguments[3] ?? '"HALF_UP"')}
                onChange={(event) =>
                  update({
                    arguments: value.arguments.map((item, position) =>
                      position === 3 ? JSON.stringify(event.currentTarget.value) : item
                    )
                  })
                }
              >
                {EDICT_ROUNDING.map((mode) => (
                  <option key={mode} value={mode}>
                    {mode}
                  </option>
                ))}
              </Select>
            ) : (
              <EdictValueFields
                expected={parameter.type}
                source={value.arguments[index] ?? ''}
                document={document}
                symbols={symbols}
                depth={depth + 1}
                onChange={(source) =>
                  update({
                    arguments: Array.from({ length: parameters.length }, (_, position) =>
                      position === index ? source : (value.arguments[position] ?? '')
                    )
                  })
                }
              />
            )}
          </div>
        ))
      )}
      {value.operation === '/' && (
        <p class="field-note">The result must be exact. A repeating decimal or a zero divisor stops evaluation.</p>
      )}
      {value.operation === 'integer' && (
        <p class="field-note">Fractions are rejected. This conversion does not round.</p>
      )}
    </div>
  );
}

export function EdictValueFields({
  source,
  onChange,
  expected,
  document,
  symbols,
  depth = 0
}: {
  source: string;
  onChange: (source: string) => void;
  expected: EdictType;
  document: EdictDocument;
  symbols: EdictSymbol[];
  depth?: number;
}) {
  const fields = flattenEdictFields(symbols).filter(
    (symbol) => edictTypesMatch(expected, symbol.type) && symbol.type.kind !== 'Unknown'
  );

  const [mode, setMode] = useState(() => {
    if (fields.some((symbol) => symbol.name === source)) return 'field';
    if (!source || EDICT_SIMPLE_LITERAL.test(source.trim())) return 'value';

    const operation = readEdictCalculation(source).operation;

    return operation !== 'expression' &&
      (!operation.startsWith('fn:') ||
        document.declarations.some((item) => item.kind === 'functionDeclaration' && 'fn:' + item.name === operation))
      ? 'calculation'
      : 'expression';
  });

  const actual = edictSourceType(source, document, symbols);

  return (
    <div class="edict-value-fields">
      <label class="field">
        Use
        <Select value={mode} onChange={(event) => setMode(event.currentTarget.value)}>
          <option value="value">A value</option>
          <option value="field">A field or named value</option>
          {depth < 4 && <option value="calculation">A calculation</option>}
          <option value="expression">An expression</option>
        </Select>
      </label>
      {mode === 'value' ? (
        <EdictLiteralInput type={expected} value={source} onChange={onChange} />
      ) : mode === 'field' ? (
        <Select
          aria-label="Field or named value"
          value={source}
          onChange={(event) => onChange(event.currentTarget.value)}
        >
          <option value="">Choose a value</option>
          {fields.map((symbol) => (
            <option key={symbol.name} value={symbol.name}>
              {edictLabel(symbol.name)} · {edictTypeName(symbol.type)}
            </option>
          ))}
        </Select>
      ) : mode === 'calculation' && depth < 4 ? (
        <Calculation
          source={source}
          onChange={onChange}
          expected={expected}
          document={document}
          symbols={symbols}
          depth={depth}
        />
      ) : (
        <PolicySourceEditor
          source={source}
          format="EDICT"
          roots={[]}
          issues={[]}
          compact
          onChange={onChange}
          completionContext={{ document, symbols }}
        />
      )}
      {source.trim() && !edictTypesMatch(expected, actual) && (
        <p class="field-error">
          Expected {edictTypeName(expected)}; this expression returns {edictTypeName(actual)}.
        </p>
      )}
    </div>
  );
}
