import { Select } from '../common/Select.tsx';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { VERDICT_AUTHORITY_TYPES } from '../../constant/verdict-catalog.ts';
import type { Hub } from '../../model/hub.ts';
import type { PolicyTypeDraftCache } from '../../model/policy-type-draft.ts';
import type { PolicyFormat } from '../../model/policy.ts';
import { parsePolicyDocument, policyObject } from '../../util/policy-document.ts';
import { getVerdictCatalog } from '../../util/verdict-catalog.ts';
import { switchPolicyType } from '../../util/policy-type-draft.ts';
import { policySectionControls } from '../../util/policy-navigation.ts';
import { Icon } from '../common/Icon.tsx';
import { PolicyParameters } from './PolicyParameters.tsx';
import { NativePolicyRules } from './NativePolicyRules.tsx';
import { PolicyInputSchema } from './PolicyInputSchema.tsx';
import { PolicyEffectMappingFields } from './PolicyEffectMappingFields.tsx';
import { PolicyNativeConfig } from './PolicyNativeConfig.tsx';
import { useAccess } from '../../util/useAccess.ts';

export function NativePolicyBuilder({
  source,
  format,
  hub,
  disabled = false,
  onChange,
  onValidityChange,
  onPendingChange,
  onDetailChange,
  onRead,
  onSource,
  existing,
  identifierLocked = existing,
  activeStep,
  onStepChange,
  hideNavigation = false,
  typeDraftCache
}: {
  source: string;
  format: PolicyFormat;
  hub: Hub;
  disabled?: boolean;
  onChange: (source: string, format: PolicyFormat) => void;
  onValidityChange?: (valid: boolean) => void;
  onPendingChange?: (pending: boolean) => void;
  onDetailChange?: (detail: boolean) => void;
  onRead: () => void;
  onSource: () => void;
  existing: boolean;
  identifierLocked?: boolean;
  activeStep?: 'policy' | 'inputs' | 'rules';
  onStepChange?: (step: 'policy' | 'inputs' | 'rules') => void;
  hideNavigation?: boolean;
  typeDraftCache?: PolicyTypeDraftCache;
}) {
  const availableTypes = useAccess().authorityTypes;

  const parsed = useMemo(() => parsePolicyDocument(source, format), [source, format]);
  const document = parsed.document;
  const type = typeof document?.type === 'string' ? document.type : '';

  const [localStep, setLocalStep] = useState<'policy' | 'inputs' | 'rules'>(existing ? 'rules' : 'policy');

  const step = activeStep ?? localStep;

  const setStep = (next: 'policy' | 'inputs' | 'rules') => {
    setLocalStep(next);
    onStepChange?.(next);
  };

  const localTypeDrafts = useRef<PolicyTypeDraftCache>(new Map());

  const typeDrafts = typeDraftCache ?? localTypeDrafts.current;

  const [ruleDetail, setRuleDetail] = useState(false);
  const [configDetail, setConfigDetail] = useState(false);
  const [effectDetail, setEffectDetail] = useState(false);

  useLayoutEffect(() => {
    onDetailChange?.(ruleDetail || configDetail || effectDetail);
  }, [ruleDetail, configDetail, effectDetail, onDetailChange]);

  useLayoutEffect(
    () => () => {
      onDetailChange?.(false);
    },
    [onDetailChange]
  );

  const [unfinished, setUnfinished] = useState({
    parameters: false,
    schema: false,
    rules: false,
    config: false,
    effects: false
  });

  const parametersPending = useCallback(
    (pending: boolean) =>
      setUnfinished((value) => (value.parameters === pending ? value : { ...value, parameters: pending })),
    []
  );

  const schemaPending = useCallback(
    (pending: boolean) => setUnfinished((value) => (value.schema === pending ? value : { ...value, schema: pending })),
    []
  );

  const rulesPending = useCallback(
    (pending: boolean) => setUnfinished((value) => (value.rules === pending ? value : { ...value, rules: pending })),
    []
  );

  const configPending = useCallback(
    (pending: boolean) => setUnfinished((value) => (value.config === pending ? value : { ...value, config: pending })),
    []
  );

  const effectsPending = useCallback(
    (pending: boolean) =>
      setUnfinished((value) => (value.effects === pending ? value : { ...value, effects: pending })),
    []
  );

  const pending = Object.values(unfinished).some(Boolean);
  const sections = policySectionControls(unfinished, disabled);

  const [validity, setValidity] = useState({
    parameters: true,
    schema: true,
    rules: true,
    config: true,
    effects: true
  });

  const parametersValid = useCallback(
    (valid: boolean) => setValidity((value) => (value.parameters === valid ? value : { ...value, parameters: valid })),
    []
  );
  const schemaValid = useCallback(
    (valid: boolean) => setValidity((value) => (value.schema === valid ? value : { ...value, schema: valid })),
    []
  );
  const rulesValid = useCallback(
    (valid: boolean) => setValidity((value) => (value.rules === valid ? value : { ...value, rules: valid })),
    []
  );
  const configValid = useCallback(
    (valid: boolean) => setValidity((value) => (value.config === valid ? value : { ...value, config: valid })),
    []
  );
  const effectsValid = useCallback(
    (valid: boolean) => setValidity((value) => (value.effects === valid ? value : { ...value, effects: valid })),
    []
  );
  const formsValid = Object.values(validity).every(Boolean);
  const valid = formsValid && document !== null && availableTypes.includes(type);

  useLayoutEffect(() => {
    onValidityChange?.(valid);
  }, [valid, onValidityChange]);

  useLayoutEffect(() => {
    onPendingChange?.(pending);
  }, [pending, onPendingChange]);

  useLayoutEffect(
    () => () => {
      onValidityChange?.(true);
      onPendingChange?.(false);
    },
    [onValidityChange, onPendingChange]
  );

  if (!document)
    return (
      <section class="builder-unavailable">
        <h2>Complete the authority document</h2>
        <p>{parsed.issues[0]?.message ?? 'Correct the document in Source.'}</p>
        <button type="button" class="button" onClick={onSource}>
          Open Source
        </button>
      </section>
    );

  const current = VERDICT_AUTHORITY_TYPES.find((item) => item.id === type);
  const inputLabel = type === 'custom' ? 'Inputs' : 'Request settings';
  const catalog = getVerdictCatalog(type, policyObject(document.config));
  const configurable = [
    'evm.transaction',
    'bitcoin.transaction',
    'tron.transaction',
    'ap2.mandate',
    'mcintent.mandate'
  ].includes(type);

  function changeType(nextType: string) {
    if (!document || nextType === type) return;

    const next = switchPolicyType(document, nextType, typeDrafts);

    onChange(JSON.stringify(next, null, 2) + '\n', 'JSON');
    setValidity({ parameters: true, schema: true, rules: true, config: true, effects: true });
  }

  return (
    <div class="native-policy-builder">
      {!hideNavigation && (
        <nav class="page-tabs policy-build-steps" aria-label="Authority builder sections">
          {(
            [
              { id: 'policy', label: 'Authority' },
              { id: 'inputs', label: inputLabel },
              { id: 'rules', label: 'Rules' }
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              class={step === item.id ? 'active' : ''}
              aria-current={step === item.id ? 'step' : undefined}
              disabled={disabled || (!valid && step !== item.id)}
              onClick={() => setStep(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}
      {step === 'policy' ? (
        <section class="policy-identity-screen">
          <fieldset class="policy-authority-choice" disabled={sections.typeDisabled}>
            <label class="field">
              Request type
              <Select value={type} onChange={(event) => changeType(event.currentTarget.value)}>
                {!availableTypes.includes(type) && (
                  <option value={type} disabled>
                    {type ? `${current?.label ?? type} · Unavailable` : 'Choose a request type'}
                  </option>
                )}
                {VERDICT_AUTHORITY_TYPES.filter((item) => availableTypes.includes(item.id)).map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.label}
                  </option>
                ))}
              </Select>
              <span class="field-note">{current?.description}</span>
            </label>
          </fieldset>
          <PolicyParameters
            key="identity"
            source={source}
            format={format}
            onChange={onChange}
            disabled={disabled}
            onValidityChange={parametersValid}
            onPendingChange={parametersPending}
            onSource={onSource}
            section="identity"
            identifierLocked={identifierLocked}
          />
        </section>
      ) : step === 'inputs' ? (
        <>
          {type === 'custom' ? (
            <>
              {!effectDetail && (
                <PolicyInputSchema
                  source={source}
                  format={format}
                  onChange={onChange}
                  disabled={sections.schemaDisabled}
                  onValidityChange={schemaValid}
                  onPendingChange={schemaPending}
                />
              )}
              <PolicyEffectMappingFields
                source={source}
                format={format}
                onChange={onChange}
                disabled={sections.effectsDisabled}
                onValidityChange={effectsValid}
                onPendingChange={effectsPending}
                onDetailChange={setEffectDetail}
              />
            </>
          ) : (
            <>
              {!configDetail && (
                <PolicyParameters
                  key="request"
                  source={source}
                  format={format}
                  onChange={onChange}
                  disabled={sections.parametersDisabled}
                  onValidityChange={parametersValid}
                  onPendingChange={parametersPending}
                  onSource={onSource}
                  section="request"
                />
              )}
              <PolicyNativeConfig
                source={source}
                format={format}
                onChange={onChange}
                disabled={sections.configDisabled}
                onValidityChange={configValid}
                onPendingChange={configPending}
                onDetailChange={setConfigDetail}
              />
              {!configurable && (
                <section class="parameter-section">
                  <h2>Request information</h2>
                  <p>{current?.description} Choose the fields to check in Rules.</p>
                  <details>
                    <summary>Available request fields</summary>
                    <dl class="policy-available-inputs">
                      {catalog.fields.map((field) => (
                        <div key={field.path}>
                          <dt>{field.label}</dt>
                          <dd>{field.description}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                </section>
              )}
            </>
          )}
        </>
      ) : (
        <>
          <NativePolicyRules
            source={source}
            format={format}
            hub={hub}
            disabled={sections.rulesDisabled}
            onChange={onChange}
            onValidityChange={rulesValid}
            onPendingChange={rulesPending}
            onDetailChange={setRuleDetail}
            overviewHeader={
              Object.keys(policyObject(policyObject(document.policy).variables)).length > 0 ? (
                <details class="policy-rule-disclosure">
                  <summary>Named values used by rules</summary>
                  <PolicyParameters
                    key="rules-values"
                    source={source}
                    format={format}
                    onChange={onChange}
                    disabled={sections.ruleValuesDisabled}
                    onValidityChange={parametersValid}
                    onPendingChange={parametersPending}
                    onSource={onSource}
                    section="rules"
                  />
                </details>
              ) : undefined
            }
          />
        </>
      )}
      {!hideNavigation && (
        <div class="builder-step-actions policy-build-actions">
          {step !== 'policy' && (
            <button
              type="button"
              class="button"
              disabled={!valid || disabled}
              onClick={() => setStep(step === 'rules' ? 'inputs' : 'policy')}
            >
              <Icon name="arrow" size={16} />
              Back
            </button>
          )}
          {step === 'rules' ? (
            <button type="button" class="button primary" disabled={!valid || disabled} onClick={onRead}>
              Read this authority
              <Icon name="chevron" size={16} />
            </button>
          ) : (
            <button
              type="button"
              class="button primary"
              disabled={!valid || disabled}
              onClick={() => setStep(step === 'policy' ? 'inputs' : 'rules')}
            >
              {step === 'policy' ? `Continue to ${inputLabel.toLowerCase()}` : 'Continue to rules'}
              <Icon name="chevron" size={16} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
