import { useState } from 'preact/hooks';
import type { EdictDeclaration, EdictDocument } from '../../model/edict.ts';
import type { EdictAccount, EdictMethodDraft, EdictWireStruct } from '../../model/edict-interface.ts';
import { EDICT_ABI_MODULES, EDICT_NATIVE_MODULES } from '../../constant/edict-wire.ts';
import {
  edictInterfaceAddressError,
  readEdictInterface,
  validEdictInterface,
  writeEdictInterface
} from '../../util/edict-interface.ts';
import { useFormPending } from '../../util/useFormPending.ts';
import { EdictWireTypeFields } from './EdictWireTypeFields.tsx';

export function EdictInterfaceFields({
  document,
  declaration,
  onApply,
  onCancel,
  onPendingChange
}: {
  document: EdictDocument;
  declaration?: EdictDeclaration;
  onApply: (source: string) => void;
  onCancel: () => void;
  onPendingChange?: (pending: boolean) => void;
}) {
  const module = EDICT_NATIVE_MODULES[document.intent];

  const [value, setValue] = useState(() => readEdictInterface(declaration));

  const changed = useFormPending(value, onPendingChange);
  const addressError = edictInterfaceAddressError(module, value.address);
  const types = value.structs.map((struct) => struct.name).filter(Boolean);

  const updateStruct = (index: number, struct: EdictWireStruct) =>
    setValue((current) => ({
      ...current,
      structs: current.structs.map((item, position) => (position === index ? struct : item))
    }));

  const updateMethod = (index: number, method: EdictMethodDraft) =>
    setValue((current) => ({
      ...current,
      methods: current.methods.map((item, position) => (position === index ? method : item))
    }));

  return (
    <section class="edict-detail">
      <header>
        <h2>{declaration ? 'Edit interface' : 'Add interface'}</h2>
      </header>
      <div class="edict-field-grid">
        <label class="field">
          Name in policy
          <input
            value={value.name}
            placeholder={module === 'solana' ? 'system' : 'token'}
            onInput={(event) => setValue({ ...value, name: event.currentTarget.value })}
          />
        </label>
        <label class="field">
          {module === 'solana' ? 'Program address' : 'Contract address'}
          <input
            value={value.address}
            aria-invalid={Boolean(addressError)}
            aria-describedby={addressError ? 'edict-contract-address-error' : undefined}
            onInput={(event) => setValue({ ...value, address: event.currentTarget.value })}
          />
          {addressError && (
            <span class="field-error" id="edict-contract-address-error">
              {addressError}
            </span>
          )}
        </label>
      </div>
      <section class="edict-interface-types">
        <div class="section-heading">
          <h3>{EDICT_ABI_MODULES.has(module) ? 'Tuple types' : 'Struct types'}</h3>
          <button
            type="button"
            class="text-button"
            onClick={() => setValue({ ...value, structs: [...value.structs, { name: '', fields: [] }] })}
          >
            Add type
          </button>
        </div>
        {value.structs.map((struct, index) => (
          <fieldset key={index}>
            <legend>{struct.name || `Type ${index + 1}`}</legend>
            <StructFields
              value={struct}
              module={module}
              types={types}
              onChange={(struct) => updateStruct(index, struct)}
            />
            <button
              type="button"
              class="text-button danger"
              onClick={() => setValue({ ...value, structs: value.structs.filter((_, position) => position !== index) })}
            >
              Remove type
            </button>
          </fieldset>
        ))}
      </section>
      {value.methods.map((method, index) => (
        <fieldset key={index}>
          <legend>{method.name || `Method ${index + 1}`}</legend>
          <MethodFields
            method={method}
            module={module}
            structs={types}
            onChange={(method) => updateMethod(index, method)}
          />
          <button
            type="button"
            class="text-button danger"
            onClick={() => setValue({ ...value, methods: value.methods.filter((_, position) => position !== index) })}
          >
            Remove method
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        class="button"
        onClick={() =>
          setValue({
            ...value,
            methods: [
              ...value.methods,
              { name: '', parameters: [], returns: '', properties: '', discriminator: '', accounts: [] }
            ]
          })
        }
      >
        Add method
      </button>
      <div class="flow-actions">
        <button type="button" class="button" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          class="button primary"
          disabled={!validEdictInterface(value, module) || !changed}
          onClick={() => onApply(writeEdictInterface(value, module, declaration))}
        >
          Apply interface
        </button>
      </div>
    </section>
  );
}

function StructFields({
  value,
  onChange,
  module,
  types
}: {
  value: EdictWireStruct;
  onChange: (value: EdictWireStruct) => void;
  module: string;
  types: string[];
}) {
  const updateField = (index: number, patch: Partial<EdictWireStruct['fields'][number]>) =>
    onChange({
      ...value,
      fields: value.fields.map((field, position) => (position === index ? { ...field, ...patch } : field))
    });

  return (
    <>
      <label class="field">
        Type name
        <input value={value.name} onInput={(event) => onChange({ ...value, name: event.currentTarget.value })} />
      </label>
      {value.fields.map((field, index) => (
        <div class="edict-native-parameter" key={index}>
          <label class="field">
            Field name
            <input value={field.name} onInput={(event) => updateField(index, { name: event.currentTarget.value })} />
          </label>
          <EdictWireTypeFields
            module={module}
            structs={types}
            value={field.type}
            onChange={(type) => updateField(index, { type })}
          />
          <button
            type="button"
            class="text-button danger"
            onClick={() => onChange({ ...value, fields: value.fields.filter((_, position) => position !== index) })}
          >
            Remove field
          </button>
        </div>
      ))}
      <button
        type="button"
        class="text-button"
        onClick={() =>
          onChange({
            ...value,
            fields: [...value.fields, { name: '', type: EDICT_ABI_MODULES.has(module) ? 'uint256' : 'u32' }]
          })
        }
      >
        Add field
      </button>
    </>
  );
}

function MethodFields({
  method,
  onChange,
  module,
  structs
}: {
  method: EdictMethodDraft;
  onChange: (method: EdictMethodDraft) => void;
  module: string;
  structs: string[];
}) {
  const updateParameter = (index: number, patch: Partial<EdictMethodDraft['parameters'][number]>) =>
    onChange({
      ...method,
      parameters: method.parameters.map((item, position) => (position === index ? { ...item, ...patch } : item))
    });

  return (
    <div class="edict-native-method">
      <label class="field">
        Method name
        <input
          value={method.name}
          onInput={(event) => onChange({ ...method, name: event.currentTarget.value })}
          placeholder="transfer"
        />
      </label>
      {method.parameters.map((parameter, index) => (
        <div class="edict-native-parameter" key={index}>
          <label class="field">
            Argument
            <input
              value={parameter.name}
              onInput={(event) => updateParameter(index, { name: event.currentTarget.value })}
            />
          </label>
          <div>
            <label class="field">Wire type</label>
            <EdictWireTypeFields
              value={parameter.type}
              module={module}
              structs={structs}
              onChange={(type) => updateParameter(index, { type })}
            />
          </div>
          <button
            type="button"
            class="text-button danger"
            onClick={() =>
              onChange({ ...method, parameters: method.parameters.filter((_, position) => position !== index) })
            }
          >
            Remove argument
          </button>
        </div>
      ))}
      <button
        type="button"
        class="text-button"
        onClick={() =>
          onChange({
            ...method,
            parameters: [...method.parameters, { name: '', type: EDICT_ABI_MODULES.has(module) ? 'uint256' : 'u64' }]
          })
        }
      >
        Add argument
      </button>
      <label class="checkbox-field">
        <input
          type="checkbox"
          checked={Boolean(method.returns)}
          onChange={(event) =>
            onChange({
              ...method,
              returns: event.currentTarget.checked ? (EDICT_ABI_MODULES.has(module) ? 'bool' : 'u32') : ''
            })
          }
        />
        Declare a return type
      </label>
      {method.returns && (
        <EdictWireTypeFields
          value={method.returns}
          module={module}
          structs={structs}
          onChange={(returns) => onChange({ ...method, returns })}
        />
      )}
      {module === 'solana' && (
        <>
          <label class="field">
            Instruction discriminator in hex
            <input
              value={method.discriminator}
              onInput={(event) => onChange({ ...method, discriminator: event.currentTarget.value })}
              placeholder="02000000"
            />
          </label>
          <AccountFields accounts={method.accounts} onChange={(accounts) => onChange({ ...method, accounts })} />
        </>
      )}
    </div>
  );
}

function AccountFields({
  accounts,
  onChange
}: {
  accounts: EdictAccount[];
  onChange: (accounts: EdictAccount[]) => void;
}) {
  const updateAccount = (index: number, patch: Partial<EdictAccount>) =>
    onChange(accounts.map((item, position) => (position === index ? { ...item, ...patch } : item)));

  return (
    <fieldset>
      <legend>Account roles</legend>
      {accounts.map((account, index) => (
        <div class="edict-account-row" key={index}>
          <label class="field">
            Role name
            <input
              value={account.name}
              onInput={(event) => updateAccount(index, { name: event.currentTarget.value })}
            />
          </label>
          <label class="checkbox-field">
            <input
              type="checkbox"
              checked={account.signer}
              onChange={(event) => updateAccount(index, { signer: event.currentTarget.checked })}
            />
            Signer
          </label>
          <label class="checkbox-field">
            <input
              type="checkbox"
              checked={account.writable}
              onChange={(event) => updateAccount(index, { writable: event.currentTarget.checked })}
            />
            Writable
          </label>
          <label class="field">
            <span class="field-label">
              Fixed address <span class="optional">Optional</span>
            </span>
            <input
              value={account.address}
              onInput={(event) => updateAccount(index, { address: event.currentTarget.value })}
            />
          </label>
          <button
            type="button"
            class="text-button danger"
            onClick={() => onChange(accounts.filter((_, position) => position !== index))}
          >
            Remove role
          </button>
        </div>
      ))}
      <button
        type="button"
        class="text-button"
        onClick={() => onChange([...accounts, { name: '', signer: false, writable: false, address: '' }])}
      >
        Add account role
      </button>
    </fieldset>
  );
}
