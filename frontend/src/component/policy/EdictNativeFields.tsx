import { useFormPending } from '../../util/useFormPending.ts';
import { useState } from 'preact/hooks';
import type { EdictDeclaration, EdictDocument } from '../../model/edict.ts';
import { EDICT_CONFIG_FIELDS, EDICT_IDENTIFIER, EDICT_NATIVE_UNITS } from '../../constant/edict.ts';
import { edictRecordSource, edictRecordValues, edictValueNode } from '../../util/edict-record.ts';
import { edictText } from '../../util/edict-document.ts';
import { unquote } from '../../language/edict/parser.ts';
import { Select } from '../common/Select.tsx';

function useCatalogRows(
  source: string,
  onChange: (source: string) => void,
  onValidityChange: (valid: boolean) => void
) {
  const [rows, setRows] = useState(() => Object.entries(edictRecordValues(edictValueNode(source))));
  const [error, setError] = useState('');

  const save = (next: Array<[string, string]>) => {
    setRows(next);

    const valid =
      next.every(([name]) => EDICT_IDENTIFIER.test(name)) && new Set(next.map(([name]) => name)).size === next.length;

    setError(valid ? '' : 'Use a different name for each entry, with letters, numbers and underscores.');
    onValidityChange(valid);

    if (valid) onChange(edictRecordSource(Object.fromEntries(next), '            '));
  };

  return { rows, save, error };
}

function IdentityCatalog({
  source,
  onChange,
  merchant,
  onValidityChange
}: {
  source: string;
  onChange: (source: string) => void;
  merchant: boolean;
  onValidityChange: (valid: boolean) => void;
}) {
  const { rows: identities, save, error } = useCatalogRows(source, onChange, onValidityChange);

  return (
    <fieldset>
      <legend>{merchant ? 'Merchants' : 'Payment methods'}</legend>
      {identities.map(([name, source], index) => {
        const fields = edictRecordValues(edictValueNode(source));

        const update = (key: string, value: string) => {
          const updated = { ...fields, [key]: edictText(value) };

          if (merchant && !value.trim()) delete updated[key];

          save(
            identities.map((item, position) =>
              position === index ? [name, edictRecordSource(updated, '                ')] : item
            )
          );
        };

        return (
          <div class="edict-catalog-identity" key={index}>
            <label class="field">
              Name in policy
              <input
                value={name}
                onInput={(event) =>
                  save(
                    identities.map((item, position) =>
                      position === index ? [event.currentTarget.value, source] : item
                    )
                  )
                }
              />
            </label>
            <div class="edict-field-grid">
              <label class="field">
                {merchant ? 'Merchant ID' : 'Method ID'}
                <input
                  value={unquote(fields.id ?? '""')}
                  onInput={(event) => update('id', event.currentTarget.value)}
                />
              </label>
              <label class="field">
                {merchant ? 'Website' : 'Method type'}
                <input
                  value={unquote(fields[merchant ? 'website' : 'type'] ?? '""')}
                  placeholder={merchant ? 'https://merchant.example' : 'card'}
                  onInput={(event) => update(merchant ? 'website' : 'type', event.currentTarget.value)}
                />
              </label>
            </div>
            <button
              type="button"
              class="text-button danger"
              onClick={() => save(identities.filter((_, position) => position !== index))}
            >
              Remove {merchant ? 'merchant' : 'method'}
            </button>
          </div>
        );
      })}
      {error && (
        <p class="field-error" role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        class="button"
        onClick={() =>
          save([
            ...identities,
            [
              merchant ? `merchant${identities.length + 1}` : `method${identities.length + 1}`,
              merchant ? '{website = "https://merchant.example"}' : '{id = "card-1", type = "card"}'
            ]
          ])
        }
      >
        Add {merchant ? 'merchant' : 'payment method'}
      </button>
    </fieldset>
  );
}

export function EdictNativeFields({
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
  const [values, setValues] = useState(() => ({
    ...Object.fromEntries((EDICT_CONFIG_FIELDS[document.intent] ?? []).map((field) => [field.name, field.initial])),
    ...edictRecordValues(declaration?.node)
  }));
  const [catalogValidity, setCatalogValidity] = useState({ merchants: true, methods: true, contracts: true });

  const changed = useFormPending({ values, catalogValidity }, onPendingChange);

  const validCatalog = (name: keyof typeof catalogValidity, valid: boolean) =>
    setCatalogValidity((previous) => ({ ...previous, [name]: valid }));

  const update = (name: string, value: string) => setValues((previous) => ({ ...previous, [name]: value }));

  const payment = document.intent.endsWith('.mandate');
  const fields = EDICT_CONFIG_FIELDS[document.intent] ?? [];

  return (
    <section class="edict-detail">
      <header>
        <h2>Request settings</h2>
        <p>{EDICT_NATIVE_UNITS[document.intent] ?? 'Settings are checked against the selected native intent.'}</p>
      </header>
      {fields.map((field) => (
        <label class="field" key={field.name}>
          {field.label}
          {field.name === 'network' ? (
            <Select
              value={unquote(values[field.name] ?? field.initial)}
              onChange={(event) => update(field.name, edictText(event.currentTarget.value))}
            >
              {['MAINNET', 'TESTNET', 'REGTEST'].map((network) => (
                <option key={network} value={network}>
                  {network}
                </option>
              ))}
            </Select>
          ) : (
            <input
              value={field.type === 'Text' ? unquote(values[field.name] ?? field.initial) : values[field.name]}
              inputMode={field.type === 'Integer' ? 'numeric' : 'text'}
              onInput={(event) =>
                update(
                  field.name,
                  field.type === 'Text' ? edictText(event.currentTarget.value) : event.currentTarget.value
                )
              }
            />
          )}
          <span class="field-note">{field.help}</span>
        </label>
      ))}
      {payment && (
        <>
          <IdentityCatalog
            source={values.merchants ?? '{}'}
            merchant
            onChange={(value) => update('merchants', value)}
            onValidityChange={(valid) => validCatalog('merchants', valid)}
          />
          <IdentityCatalog
            source={values.methods ?? '{}'}
            merchant={false}
            onChange={(value) => update('methods', value)}
            onValidityChange={(valid) => validCatalog('methods', valid)}
          />
          <label class="field">
            Mandate stages
            <Select
              value={unquote(values.mode ?? '"PAIRED"')}
              onChange={(event) => update('mode', edictText(event.currentTarget.value))}
            >
              <option value="PAIRED">Checkout and payment</option>
              <option value="CHECKOUTS">Checkouts</option>
              <option value="PAYMENTS">Payments</option>
            </Select>
          </label>
        </>
      )}
      {document.intent === 'tron.transaction' && (
        <TronContracts
          source={values.contracts ?? '{}'}
          onChange={(value) => update('contracts', value)}
          onValidityChange={(valid) => validCatalog('contracts', valid)}
        />
      )}
      {!fields.length && !payment && document.intent !== 'tron.transaction' && (
        <p>This intent needs no configuration.</p>
      )}
      <div class="flow-actions">
        <button type="button" class="button" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          class="button primary"
          disabled={
            (!changed && Boolean(declaration)) ||
            !Object.values(catalogValidity).every(Boolean) ||
            fields.some((field) => !values[field.name]?.trim())
          }
          onClick={() => onApply('config ' + edictRecordSource(values))}
        >
          Apply settings
        </button>
      </div>
    </section>
  );
}

function TronContracts({
  source,
  onChange,
  onValidityChange
}: {
  source: string;
  onChange: (source: string) => void;
  onValidityChange: (valid: boolean) => void;
}) {
  const { rows: contracts, save, error } = useCatalogRows(source, onChange, onValidityChange);

  return (
    <fieldset>
      <legend>TRC20 contracts</legend>
      {contracts.map(([name, source], index) => {
        const fields = edictRecordValues(edictValueNode(source));

        return (
          <div key={index} class="edict-catalog-identity">
            <label class="field">
              Name
              <input
                value={name}
                onInput={(event) =>
                  save(
                    contracts.map((item, position) => (position === index ? [event.currentTarget.value, source] : item))
                  )
                }
              />
            </label>
            <label class="field">
              Contract address
              <input
                value={unquote(fields.address ?? '""')}
                onInput={(event) =>
                  save(
                    contracts.map((item, position) =>
                      position === index
                        ? [name, edictRecordSource({ ...fields, address: edictText(event.currentTarget.value) })]
                        : item
                    )
                  )
                }
              />
            </label>
            <button
              type="button"
              class="text-button danger"
              onClick={() => save(contracts.filter((_, position) => position !== index))}
            >
              Remove contract
            </button>
          </div>
        );
      })}
      {error && (
        <p class="field-error" role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        class="button"
        onClick={() => save([...contracts, [`token${contracts.length + 1}`, '{standard = "trc20", address = ""}']])}
      >
        Add token contract
      </button>
    </fieldset>
  );
}
