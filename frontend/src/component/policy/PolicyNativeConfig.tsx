import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { NativeConfigEntry, NativeConfigGroup, NativeConfigModel } from '../../model/policy-native-config.ts';
import type { PolicyFormat } from '../../model/policy.ts';
import { parsePolicyDocument } from '../../util/policy-document.ts';
import {
  nativeConfigObject,
  newNativeConfigEntry,
  readNativeConfig,
  validateNativeConfig,
  writeNativeConfig
} from '../../util/policy-native-config.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { ContractFunctionFields } from './ContractFunctionFields.tsx';
import { Icon } from '../common/Icon.tsx';

export function PolicyNativeConfig({
  source,
  format,
  onChange,
  disabled = false,
  onValidityChange,
  onPendingChange,
  onDetailChange
}: {
  source: string;
  format: PolicyFormat;
  onChange: (source: string, format: PolicyFormat) => void;
  disabled?: boolean;
  onValidityChange?: (valid: boolean) => void;
  onPendingChange?: (pending: boolean) => void;
  onDetailChange?: (detail: boolean) => void;
}) {
  const initial = useMemo(() => readSource(source, format), []);

  const [model, setModel] = useState(initial.model);
  const [problem, setProblem] = useState(initial.problem);

  const [pending, setPending] = useState(false);
  const [contractFieldsValid, setContractFieldsValid] = useState(true);
  const [contractFieldsPending, setContractFieldsPending] = useState(false);
  const [editing, setEditing] = useState<{ group: NativeConfigGroup; uid: string } | null>(null);

  const emitted = useRef(source);

  const issues = model ? validateNativeConfig(model) : [];
  const valid = !problem && (!model || !issues.length) && contractFieldsValid;
  const hasPending = pending || contractFieldsPending;

  useUnsavedChanges(hasPending);

  useLayoutEffect(() => {
    if (source === emitted.current) return;

    const next = readSource(source, format);

    setModel(next.model);
    setProblem(next.problem);
    setPending(false);
  }, [source, format]);

  useLayoutEffect(() => {
    onValidityChange?.(valid);
  }, [valid, onValidityChange]);

  useLayoutEffect(() => {
    onPendingChange?.(hasPending);
  }, [hasPending, onPendingChange]);

  useLayoutEffect(() => {
    onDetailChange?.(editing !== null);
  }, [editing, onDetailChange]);

  useLayoutEffect(
    () => () => {
      onValidityChange?.(true);
      onPendingChange?.(false);
      onDetailChange?.(false);
    },
    [onValidityChange, onPendingChange, onDetailChange]
  );

  function change(next: NativeConfigModel) {
    setModel(next);

    if (validateNativeConfig(next).some((issue) => issue.uid !== undefined)) {
      setPending(true);

      return;
    }

    const nextSource = JSON.stringify(writeNativeConfig(next, true), null, 2) + '\n';

    emitted.current = nextSource;
    setPending(false);

    onChange(nextSource, 'JSON');
  }

  if (problem)
    return (
      <section class="parameter-section">
        <h2>Request configuration</h2>
        <p class="field-error" role="alert">
          {problem}
        </p>
      </section>
    );
  if (!model) return null;

  function update(group: NativeConfigGroup, entry: NativeConfigEntry) {
    const collection = model!.groups[group]!;

    change({
      ...model!,
      groups: {
        ...model!.groups,
        [group]: { ...collection, entries: collection.entries.map((row) => (row.uid === entry.uid ? entry : row)) }
      }
    });
  }

  function field(group: NativeConfigGroup, entry: NativeConfigEntry, name: string, value: string) {
    const row = { ...nativeConfigObject(entry) };

    if (value || name === 'address') row[name] = value;
    else delete row[name];

    update(group, { ...entry, source: JSON.stringify(row, null, 2) });
  }

  function add(group: NativeConfigGroup, advanced = false) {
    const collection = model!.groups[group]!;
    const entry = newNativeConfigEntry(group, model!.type, advanced);

    change({
      ...model!,
      groups: { ...model!.groups, [group]: { ...collection, entries: [...collection.entries, entry] } }
    });
    setEditing({ group, uid: entry.uid });
  }

  function remove(group: NativeConfigGroup, uid: string) {
    const collection = model!.groups[group]!;

    change({
      ...model!,
      groups: {
        ...model!.groups,
        [group]: { ...collection, entries: collection.entries.filter((row) => row.uid !== uid) }
      }
    });
    setEditing(null);
  }

  const issueFor = (group: NativeConfigGroup, uid: string, name: string) =>
    issues.find((issue) => issue.group === group && issue.uid === uid && issue.field === name)?.message;

  const textField = (
    group: NativeConfigGroup,
    entry: NativeConfigEntry,
    name: string,
    label: string,
    note?: string
  ) => {
    const row = nativeConfigObject(entry) ?? {};
    const issue = issueFor(group, entry.uid, name);

    return (
      <label class="field">
        {label}
        <input
          value={typeof row[name] === 'string' ? row[name] : ''}
          onInput={(event) => field(group, entry, name, event.currentTarget.value)}
          aria-invalid={Boolean(issue)}
          spellcheck={false}
        />
        {note && <span class="field-note">{note}</span>}
        {issue && (
          <span class="field-error" role="alert">
            {issue}
          </span>
        )}
      </label>
    );
  };

  function entryFields(group: NativeConfigGroup, entry: NativeConfigEntry) {
    const collection = model!.groups[group]!;
    const row = nativeConfigObject(entry) ?? {};
    const label =
      group === 'contracts'
        ? model!.type === 'tron.transaction'
          ? 'TRC20 contract'
          : !(row.standard ?? row.type ?? row.builtin)
            ? 'Custom contract'
            : 'ERC20 contract'
        : group === 'merchants'
          ? 'Merchant'
          : 'Payment method';
    const customContract =
      group === 'contracts' && model!.type === 'evm.transaction' && !(row.standard ?? row.type ?? row.builtin);

    return (
      <section class="parameter-section policy-config-entry" key={entry.uid}>
        <div class="section-heading">
          <h3>{entry.alias && collection.shape === 'object' ? entry.alias : label}</h3>
          <button type="button" class="button danger" onClick={() => remove(group, entry.uid)}>
            Remove
          </button>
        </div>
        {collection.shape === 'object' && (
          <label class="field">
            Name used in rules
            <input
              value={entry.alias}
              onInput={(event) => update(group, { ...entry, alias: event.currentTarget.value })}
              aria-invalid={Boolean(issueFor(group, entry.uid, 'alias'))}
              spellcheck={false}
            />
            <span class="field-note">
              Choose a recognizable name, such as{' '}
              {group === 'methods' ? 'companyCard' : group === 'merchants' ? 'officeShop' : 'treasuryToken'}.
            </span>
            {issueFor(group, entry.uid, 'alias') && (
              <span class="field-error" role="alert">
                {issueFor(group, entry.uid, 'alias')}
              </span>
            )}
          </label>
        )}
        {customContract ? (
          <>
            <div class="form-grid">
              {textField(group, entry, 'name', 'Contract name')}
              {textField(group, entry, 'address', 'Contract address')}
            </div>
            <ContractFunctionFields
              value={row}
              onChange={(value) => update(group, { ...entry, source: JSON.stringify(value, null, 2) })}
              onValidityChange={setContractFieldsValid}
              onPendingChange={setContractFieldsPending}
            />
          </>
        ) : entry.advanced ? (
          <label class="field">
            {group === 'contracts' ? 'Contract configuration' : 'Identity configuration'}
            <textarea
              class="editor"
              rows={Math.max(6, Math.min(18, entry.source.split('\n').length + 1))}
              value={entry.source}
              onInput={(event) => update(group, { ...entry, source: event.currentTarget.value })}
              spellcheck={false}
              aria-invalid={Boolean(issueFor(group, entry.uid, 'source'))}
            />
            <span class="field-note">
              {group === 'contracts'
                ? 'Custom ABI functions define their signature, argument names and described effects.'
                : 'Merchant identities support ID and website. Payment methods support ID and optional type.'}
            </span>
          </label>
        ) : (
          <div class="form-grid">
            {group === 'contracts' ? (
              <>
                {textField(
                  group,
                  entry,
                  'address',
                  'Contract address',
                  model!.type === 'tron.transaction'
                    ? 'A TRON Base58 address beginning with T.'
                    : 'A 0x address with 40 hexadecimal characters.'
                )}
                {model!.type === 'evm.transaction' && textField(group, entry, 'name', 'Contract name (optional)')}
                <p class="field-note">
                  {typeof (row.standard ?? row.type ?? row.builtin) === 'string'
                    ? String(row.standard ?? row.type ?? row.builtin)
                        .toUpperCase()
                        .replace('ERC20', 'ERC-20')
                        .replace('TRC20', 'TRC-20')
                    : label}{' '}
                  decodes transfers, approvals and transfers on behalf of another account. Rules decide which actions
                  are allowed.
                </p>
              </>
            ) : group === 'merchants' ? (
              <>
                {textField(
                  group,
                  entry,
                  'id',
                  'Merchant ID (optional)',
                  'Provide an ID, a website, or both. All supplied criteria must match.'
                )}
                {textField(
                  group,
                  entry,
                  'website',
                  'Website (optional)',
                  'An exact HTTP or HTTPS identity, such as https://shop.example.'
                )}
              </>
            ) : (
              <>
                {textField(group, entry, 'id', 'Payment method ID', 'The exact instrument ID supplied in the payment.')}
                {textField(
                  group,
                  entry,
                  'type',
                  'Method type (optional)',
                  'For example card or mastercard.srcDigitalCard. An omitted type matches by ID only.'
                )}
              </>
            )}
          </div>
        )}
        {issues
          .filter(
            (issue) =>
              issue.group === group &&
              issue.uid === entry.uid &&
              ((entry.advanced && !customContract) || issue.field === 'source')
          )
          .map((issue) => (
            <p class="field-error" role="alert" key={issue.message}>
              {issue.message}
            </p>
          ))}
      </section>
    );
  }

  const selected = editing && model.groups[editing.group]?.entries.find((entry) => entry.uid === editing.uid);

  if (editing && selected)
    return (
      <div class="policy-native-config policy-config-screen">
        <fieldset disabled={disabled}>
          <div class="policy-config-entry-actions">
            <button
              type="button"
              class="text-button"
              onClick={() => {
                const restored = readSource(source, format);

                setModel(restored.model);
                setPending(false);
                setEditing(null);
              }}
            >
              <Icon name="back" size={15} />
              {hasPending ? 'Cancel unfinished changes' : 'Request settings'}
            </button>
          </div>
          {entryFields(editing.group, selected)}
          <div class="builder-step-actions">
            <button
              type="button"
              class="button primary"
              disabled={
                issues.some((issue) => issue.uid === selected.uid) || !contractFieldsValid || contractFieldsPending
              }
              onClick={() => setEditing(null)}
            >
              Done
              <Icon name="check" size={15} />
            </button>
          </div>
        </fieldset>
      </div>
    );

  return (
    <div class="policy-native-config">
      <fieldset disabled={disabled}>
        {Object.entries(model.groups).map(([name, collection]) => {
          const group = name as NativeConfigGroup;

          return (
            <section class="parameter-section" key={group}>
              <div class="section-heading">
                <h2>
                  {group === 'contracts'
                    ? 'Known contracts'
                    : group === 'merchants'
                      ? 'Merchant identities'
                      : 'Payment methods'}
                </h2>
                <button type="button" class="button" onClick={() => add(group)}>
                  Add {group === 'contracts' ? 'contract' : group === 'merchants' ? 'merchant' : 'payment method'}
                </button>
              </div>
              <p class="field-note">
                {group === 'contracts'
                  ? 'Configure contracts whose calls can be decoded. Adding a contract does not authorize its actions.'
                  : 'Give each exact identity a name to use in conditions. Adding an identity does not allow payments on its own.'}
              </p>
              {issues
                .filter((issue) => issue.group === group && !issue.uid)
                .map((issue) => (
                  <p class="field-error" role="alert" key={issue.message}>
                    {issue.message}
                  </p>
                ))}
              <div class={collection!.entries.length ? 'policy-rule-overview-list' : ''}>
                {collection!.entries.map((entry) => (
                  <button
                    type="button"
                    class="policy-rule-overview-row"
                    key={entry.uid}
                    onClick={() => setEditing({ group, uid: entry.uid })}
                  >
                    <span>
                      <strong>
                        {entry.alias ||
                          String(
                            nativeConfigObject(entry)?.name ||
                              (group === 'contracts'
                                ? 'Contract'
                                : group === 'merchants'
                                  ? 'Merchant'
                                  : 'Payment method')
                          )}
                      </strong>
                      <span>
                        {String(
                          nativeConfigObject(entry)?.address ||
                            nativeConfigObject(entry)?.website ||
                            nativeConfigObject(entry)?.id ||
                            'Complete this entry'
                        )}
                      </span>
                    </span>
                    <Icon name="chevron" size={17} />
                  </button>
                ))}
              </div>
              {group === 'contracts' && model.type === 'evm.transaction' && (
                <button type="button" class="button" onClick={() => add(group, true)}>
                  Add custom ABI contract
                </button>
              )}
            </section>
          );
        })}
        <p class="field-note">After renaming or removing an entry, review conditions that refer to it.</p>
      </fieldset>
    </div>
  );
}

function readSource(source: string, format: PolicyFormat): { model: NativeConfigModel | null; problem: string } {
  const document = parsePolicyDocument(source, format).document;

  if (!document)
    return { model: null, problem: 'Correct the document in Source before editing request configuration.' };

  try {
    return { model: readNativeConfig(document), problem: '' };
  } catch (error) {
    return { model: null, problem: error instanceof Error ? error.message : 'Review request configuration in Source.' };
  }
}
