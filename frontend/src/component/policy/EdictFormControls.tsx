import { EDICT_PRIMITIVES } from '../../constant/edict.ts';
import type { EdictDocument, EdictType } from '../../model/edict.ts';
import { parseEdict, child, children, unquote } from '../../language/edict/parser.ts';
import { edictText } from '../../util/edict-document.ts';
import { Select } from '../common/Select.tsx';
import { edictNamedTypes } from '../../util/edict-types.ts';

export function EdictTypeSelect({
  value,
  onChange,
  document,
  depth = 0
}: {
  value: string;
  onChange: (value: string) => void;
  document: EdictDocument;
  depth?: number;
}) {
  const optional = value.endsWith('?');
  const type = optional ? value.slice(0, -1) : value;
  const group = type.startsWith('List<') ? 'List' : type.startsWith('Map<') ? 'Map' : type;

  const set = (type: string) => onChange(type + (optional ? '?' : ''));

  const structs = document.declarations
    .filter((item) => item.kind === 'dataStructDeclaration')
    .map((item) => item.name);
  const methods = document.declarations
    .filter((item) => item.kind === 'extensionDeclaration')
    .flatMap((item) =>
      children(item.node, 'extensionItem').flatMap((part) => {
        const method = child(part, 'signatureDeclaration');

        return method ? [item.name + '.' + child(method, 'memberName')?.text] : [];
      })
    );
  const known = [...EDICT_PRIMITIVES, ...Object.keys(edictNamedTypes(document)), ...methods, ...structs, 'List', 'Map'];

  return (
    <div class="edict-type-control">
      <Select
        aria-label={depth ? 'Element type' : 'Field type'}
        value={group}
        onChange={(event) =>
          set(
            event.currentTarget.value === 'List'
              ? 'List<Text>'
              : event.currentTarget.value === 'Map'
                ? 'Map<Text, Number>'
                : event.currentTarget.value
          )
        }
      >
        {!known.includes(group) && <option value={group}>{group}</option>}
        {known.map((type) => (
          <option key={type} value={type}>
            {type === 'Map' ? 'Map with text keys' : type}
          </option>
        ))}
      </Select>
      {(group === 'List' || group === 'Map') && depth < 4 && (
        <EdictTypeSelect
          value={group === 'List' ? type.slice(5, -1) : type.slice(type.indexOf(',') + 1, -1).trim()}
          document={document}
          depth={depth + 1}
          onChange={(element) => set(group === 'List' ? `List<${element}>` : `Map<Text, ${element}>`)}
        />
      )}
      <label class="checkbox-field">
        <input
          type="checkbox"
          checked={optional}
          onChange={(event) => onChange(type + (event.currentTarget.checked ? '?' : ''))}
        />
        May be null
      </label>
    </div>
  );
}

function literalItems(source: string): string[] {
  const parsed = parseEdict(
    `authority "value" {\nlet items = ${source || '[]'}\npolicy "value" {\ndefault deny\n}\n}`
  ).document;
  const binding = parsed?.declarations.find((item) => item.kind === 'binding');

  if (!binding) return [];

  let list: ReturnType<typeof child>;

  const visit = (node: NonNullable<typeof list>) => {
    if (node.kind === 'listLiteral') list = node;
    else node.children.forEach(visit);
  };

  visit(binding.node);

  return list ? children(list, 'expression').map((item) => item.text) : [];
}

export function EdictLiteralInput({
  type,
  value,
  onChange,
  label = 'Value'
}: {
  type: EdictType;
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  if (type.kind === 'Optional') {
    return (
      <div class="edict-literal">
        <Select
          aria-label={`${label} presence`}
          value={value === 'null' ? 'null' : 'value'}
          onChange={(event) =>
            onChange(event.currentTarget.value === 'null' ? 'null' : type.element?.kind === 'Text' ? '""' : '')
          }
        >
          <option value="value">A value</option>
          <option value="null">Absent / null</option>
        </Select>
        {value !== 'null' && (
          <EdictLiteralInput
            type={type.element ?? { kind: 'Unknown' }}
            value={value}
            onChange={onChange}
            label={label}
          />
        )}
      </div>
    );
  }

  if (type.kind === 'Boolean') {
    return (
      <Select aria-label={label} value={value} onChange={(event) => onChange(event.currentTarget.value)}>
        <option value="">Choose</option>
        <option value="true">Yes</option>
        <option value="false">No</option>
      </Select>
    );
  }

  if (type.kind === 'Text') {
    return (
      <input
        aria-label={label}
        value={value.startsWith('"') ? unquote(value) : value}
        onInput={(event) => onChange(edictText(event.currentTarget.value))}
      />
    );
  }

  if (type.kind === 'List' && type.element?.kind !== 'Record') {
    const items = literalItems(value);
    const element = type.element ?? { kind: 'Unknown' } as const;
    const empty = element.kind === 'Text' ? '""' : element.kind === 'Boolean' ? 'false' : '0';

    function updateList(next: string[]) {
      onChange(`[${next.join(', ')}]`);
    }

    return (
      <div class="edict-list-values">
        {items.map((item, index) => (
          <div class="edict-inline-field" key={index}>
            <EdictLiteralInput
              type={element}
              value={item}
              label={`${label} ${index + 1}`}
              onChange={(next) =>
                updateList(items.map((item, position) => (position === index ? next : item)))
              }
            />
            <button
              type="button"
              class="text-button"
              aria-label={`Remove value ${index + 1}`}
              onClick={() => updateList(items.filter((_, position) => position !== index))}
            >
              Remove
            </button>
          </div>
        ))}
        <button type="button" class="text-button" onClick={() => updateList([...items, empty])}>
          Add value
        </button>
      </div>
    );
  }

  return (
    <input
      aria-label={label}
      inputMode={['Integer', 'Number'].includes(type.kind) ? 'decimal' : 'text'}
      value={value}
      onInput={(event) => onChange(event.currentTarget.value)}
      placeholder={type.kind === 'Integer' ? '1000000' : type.kind === 'Number' ? '100.00' : 'Expression'}
    />
  );
}
