import { EDICT_POSITIVE_SIZE, EDICT_ABI_MODULES, EDICT_WIRE_TYPES } from '../../constant/edict-wire.ts';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { EdictWireShape } from '../../model/edict-interface.ts';
import { parseEdictWire, writeEdictWire } from '../../util/edict-wire.ts';
import { Select } from '../common/Select.tsx';

export function EdictWireTypeFields({
  value,
  onChange,
  module,
  structs,
  depth = 0
}: {
  value: string;
  onChange: (value: string) => void;
  module: string;
  structs: string[];
  depth?: number;
}) {
  const [shape, setShape] = useState(() => parseEdictWire(value));

  const emitted = useRef(value);

  useEffect(() => {
    if (value !== emitted.current) setShape(parseEdictWire(value));

    emitted.current = value;
  }, [value]);

  const update = (patch: Partial<EdictWireShape>) => {
    const next = { ...shape!, ...patch };

    setShape(next);

    const source = writeEdictWire(next);

    emitted.current = source;
    onChange(source);
  };

  if (!shape || depth > 5) {
    return <input aria-label="Wire type" value={value} onInput={(event) => onChange(event.currentTarget.value)} />;
  }

  const options = [
    ...(EDICT_WIRE_TYPES[module] ?? []),
    ...structs,
    ...(EDICT_ABI_MODULES.has(module) ? [] : ['Vec', 'Option'])
  ];

  return (
    <div class="edict-wire-type">
      <Select
        aria-label={depth ? 'Element wire type' : 'Wire argument type'}
        value={shape.name}
        onChange={(event) => {
          const name = event.currentTarget.value;

          update({
            name,
            arguments:
              name === 'Vec' || name === 'Option'
                ? [shape.arguments[0] ?? { ...shape, dimensions: [], optional: false }]
                : []
          });
        }}
      >
        {!options.includes(shape.name) && <option value={shape.name}>{shape.name}</option>}
        {options.map((type) => (
          <option key={type} value={type}>
            {type === 'Vec' ? 'List · Vec' : type === 'Option' ? 'Optional · Option' : type}
          </option>
        ))}
      </Select>
      {shape.arguments.map((argument, index) => (
        <div class="edict-wire-element" key={index}>
          <span class="field-label">{shape.name === 'Option' ? 'Value type' : 'Item type'}</span>
          <EdictWireTypeFields
            value={writeEdictWire(argument)}
            module={module}
            structs={structs}
            depth={depth + 1}
            onChange={(value) =>
              update({
                arguments: shape.arguments.map((item, position) =>
                  position === index
                    ? (parseEdictWire(value) ?? { name: value, arguments: [], dimensions: [], optional: false })
                    : item
                )
              })
            }
          />
        </div>
      ))}
      {shape.dimensions.map((size, index) => (
        <div class="edict-wire-dimension" key={index}>
          <label class="field">
            Array length
            <Select
              value={size === '' ? 'dynamic' : 'fixed'}
              onChange={(event) =>
                update({
                  dimensions: shape.dimensions.map((size, position) =>
                    position === index ? (event.currentTarget.value === 'dynamic' ? '' : '1') : size
                  )
                })
              }
            >
              <option value="dynamic">Any length</option>
              <option value="fixed">Fixed length</option>
            </Select>
          </label>
          {size !== '' && (
            <label class="field">
              Items
              <input
                inputMode="numeric"
                value={size === '?' ? '' : size}
                onInput={(event) =>
                  update({
                    dimensions: shape.dimensions.map((size, position) =>
                      position === index ? event.currentTarget.value || '?' : size
                    )
                  })
                }
              />
              {!EDICT_POSITIVE_SIZE.test(size) && <span class="field-error">Enter a positive whole number.</span>}
            </label>
          )}
          <button
            type="button"
            class="text-button"
            onClick={() => update({ dimensions: shape.dimensions.filter((_, position) => position !== index) })}
          >
            Remove array
          </button>
        </div>
      ))}
      {module !== 'soroban' && (
        <button type="button" class="text-button" onClick={() => update({ dimensions: [...shape.dimensions, ''] })}>
          Add array dimension
        </button>
      )}
      {shape.optional && (
        <button type="button" class="text-button" onClick={() => update({ optional: false })}>
          Remove unsupported ? suffix
        </button>
      )}
    </div>
  );
}
