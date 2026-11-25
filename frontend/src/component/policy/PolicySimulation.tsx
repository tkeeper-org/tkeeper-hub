import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { SCENARIO_PRIMARY_FIELDS, SIMULATION_DECISIONS, SIMULATION_RULE_LOCATION } from '../../constant/policy-simulation.ts';
import type { Hub } from '../../model/hub.ts';
import type { ScenarioRecord, SimulationFields, SimulationMethod, SimulationResult, SimulationSchema } from '../../model/policy-simulation.ts';
import { guidedInputs, guidedScenario } from '../../util/policy-guided-scenario.ts';
import { edictLabel } from '../../util/edict-explain.ts';
import { initialScenario, scenarioRecord, simulationError, simulationResult, simulationSchema } from '../../util/policy-simulation.ts';
import { Loading, Notice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { Select } from '../common/Select.tsx';
import { PolicyScenarioFields } from './PolicyScenarioFields.tsx';
import { CustomPolicyContext } from './CustomPolicyContext.tsx';

export function PolicySimulation({
  hub,
  source,
  active,
  unfinished,
  onSourceLine
}: {
  hub: Hub;
  source: string;
  active: boolean;
  unfinished: boolean;
  onSourceLine?: (line: number) => void;
}) {
  const [loaded, setLoaded] = useState<{ source: string; schema: SimulationSchema }>();
  const [error, setError] = useState<{ source: string; message: string }>();
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!active || hub.example || unfinished || !source.trim()) return;
    if (loaded?.source === source) return;

    const request = new AbortController();

    setError(undefined);
    void hub.request('/v1/policies/simulate/schema', { method: 'POST', body: { source }, signal: request.signal })
      .then(({ body }) => {
        if (!request.signal.aborted) setLoaded({ source, schema: simulationSchema(body) });
      })
      .catch((failure: unknown) => {
        if (request.signal.aborted) return;

        setError({ source, message: simulationError(failure, 'Could not load the scenario.') });
      });

    return () => request.abort();
  }, [active, hub, source, unfinished, retry]);

  const ready = !unfinished && loaded?.source === source;
  const failed = error?.source === source && !unfinished;

  return (
    <section hidden={!active} aria-label="Policy simulation">
      {hub.example ? (
        <p class="field-note">Simulations are unavailable in the demo.</p>
      ) : unfinished || !source.trim() ? (
        <Notice tone="warning">Finish your edits in Write before running a simulation.</Notice>
      ) : failed ? (
        <Notice tone="danger">
          {error.message}
          <div class="notice-actions">
            {onSourceLine && <button type="button" class="button" onClick={() => onSourceLine(1)}>View source</button>}
            <button type="button" class="button" onClick={() => setRetry((value) => value + 1)}>Try again</button>
          </div>
        </Notice>
      ) : !ready ? (
        <Loading label="Preparing scenario…" />
      ) : null}
      {loaded && (
        <div hidden={!ready}>
          <ScenarioForm
            key={JSON.stringify([loaded.schema.intent, loaded.schema.fields, loaded.schema.methods, loaded.schema.chainId])}
            schema={loaded.schema}
            source={source}
            active={active && ready}
            hub={hub}
            onSourceLine={onSourceLine}
          />
        </div>
      )}
    </section>
  );
}

function ScenarioForm({
  schema,
  source,
  active,
  hub,
  onSourceLine
}: {
  schema: SimulationSchema;
  source: string;
  active: boolean;
  hub: Hub;
  onSourceLine?: (line: number) => void;
}) {
  const declared = schema.methods.length > 0;
  const sample = schema.intent !== 'custom';
  const guided = useMemo(() => guidedScenario(schema, source), [schema, source]);
  const [guidedValues, setGuidedValues] = useState(() => guided?.initial ?? {});
  const [advanced, setAdvanced] = useState(false);
  const advancedStarted = useRef(false);
  const [values, setValues] = useState(() => initialScenario(schema.fields, sample));
  const [calls, setCalls] = useState(() => schema.methods.length ? [newCall(schema.methods[0])] : []);
  const [result, setResult] = useState<{ source: string; value: SimulationResult }>();
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const pending = useRef<AbortController>(undefined);
  const request = schema.fields.request;
  const flattenRequest = !sample && request?.kind === 'Record';
  const primary = primaryFields(schema);
  const transaction = declared && Object.keys(primary.more).length === 1 ? primary.more.transaction : undefined;
  const transactionFields = transaction?.kind === 'Record' ? transaction.fields : undefined;

  useEffect(() => {
    setRunning(false);
    setError('');
    setResult(undefined);

    return () => {
      pending.current?.abort();
      pending.current = undefined;
    };
  }, [source]);

  function update() {
    pending.current?.abort();
    pending.current = undefined;
    setRunning(false);
    setResult(undefined);
    setError('');
  }

  async function run() {
    if (!active || pending.current) return;

    setError('');
    setResult(undefined);

    const request = new AbortController();

    try {
      const context = guided && !advanced ? guidedInputs(guided, schema.fields, guidedValues) : values;
      const inputs = scenarioRecord(schema.fields, context, sample);
      const actions = calls.map((call) => {
        const method = schema.methods.find((item) => item.id === call.method)!;

        return { method: call.method, arguments: scenarioRecord(method.fields, call.fields) };
      });

      pending.current = request;
      setRunning(true);

      const { body } = await hub.request('/v1/policies/simulate', {
        method: 'POST',
        body: { source, inputs, calls: actions },
        signal: request.signal
      });

      if (!request.signal.aborted) setResult({ source, value: simulationResult(body) });
    } catch (failure) {
      if (!request.signal.aborted) {
        const message = pending.current === request
          ? simulationError(failure, 'The simulation could not run. Try again.')
          : failure instanceof Error ? failure.message : 'Check the scenario fields.';

        setError(message);
      }
    } finally {
      if (pending.current === request) pending.current = undefined;
      if (!request.signal.aborted) setRunning(false);
    }
  }

  function useAdvancedContext() {
    update();

    if (!advancedStarted.current && guided) {
      try {
        setValues(guidedInputs(guided, schema.fields, guidedValues));
      } catch {
        setValues(initialScenario(schema.fields, sample));
      }

      advancedStarted.current = true;
    }

    setAdvanced(true);
  }

  const setGuidedContext = (fields: ScenarioRecord) => {
    update();
    setGuidedValues(fields);
  };
  const setContext = (fields: ScenarioRecord) => {
    update();
    setValues((previous) => ({ ...previous, ...fields }));
  };
  const changeCalls: typeof setCalls = (next) => {
    update();
    setCalls(next);
  };

  return (
    <form class="policy-simulation" onSubmit={(event) => { event.preventDefault(); void run(); }}>
      {declared && (
        <div class="scenario-calls">
          {calls.map((call, index) => {
            const method = schema.methods.find((item) => item.id === call.method)!;

            return (
              <div class="scenario-call" key={index}>
                <MethodChoice method={method} methods={schema.methods} chain={schema.chainId} onChange={(next) => changeCalls(calls.map((item, i) => i === index ? newCall(next) : item))} />
                <PolicyScenarioFields
                  fields={method.fields}
                  values={call.fields}
                  onChange={(fields) => changeCalls(calls.map((item, i) => i === index ? { ...item, fields } : item))}
                />
                {calls.length > 1 && (
                  <button type="button" class="text-button" onClick={() => changeCalls(calls.filter((_, i) => i !== index))}>Remove call</button>
                )}
              </div>
            );
          })}
          {schema.multipleCalls && (
            <button type="button" class="button" onClick={() => changeCalls([...calls, newCall(schema.methods[0])])}>
              <Icon name="plus" size={16} />
              Add call
            </button>
          )}
        </div>
      )}
      {!declared && schema.chainId && <p class="field-note">Chain ID {schema.chainId}</p>}
      {guided && !advanced ? (
        <>
          {guided.sections.map((section, index) => (
            section.title ? (
              <details class="scenario-details" key={section.title}>
                <summary>{section.title}</summary>
                <PolicyScenarioFields fields={section.fields} values={guidedValues} onChange={setGuidedContext} />
              </details>
            ) : (
              <PolicyScenarioFields key={index} fields={section.fields} values={guidedValues} onChange={setGuidedContext} />
            )
          ))}
        </>
      ) : guided ? (
        <>
          <header class="scenario-context-header">
            <button type="button" class="back-link" onClick={() => { update(); setAdvanced(false); }}>
              <Icon name="back" size={16} />
              Back to scenario
            </button>
            <h3 class="scenario-title">Custom context</h3>
          </header>
          <CustomPolicyContext schema={schema} values={values} onChange={setContext} />
        </>
      ) : (
        <>
          <PolicyScenarioFields
            fields={primary.fields}
            values={flattenRequest ? values.request as ScenarioRecord : values}
            sample={sample}
            onChange={flattenRequest ? (request) => setContext({ request }) : setContext}
          />
          {Object.keys(primary.more).length > 0 && (
            <details class="scenario-details">
              <summary>{declared ? 'Transaction details' : 'More details'}</summary>
              <PolicyScenarioFields
                fields={transactionFields ?? primary.more}
                values={transactionFields ? values.transaction as ScenarioRecord : values}
                sample={sample}
                onChange={transactionFields ? (fields) => setContext({ transaction: fields }) : setContext}
              />
            </details>
          )}
        </>
      )}
      {schema.externalPdp && (
        <Notice tone="warning">External policy checks are treated as true in simulations.</Notice>
      )}
      {error && <Notice tone="danger">{error}</Notice>}
      <div>
        <button type="submit" class="button primary" disabled={running || !active} aria-busy={running}>
          {running && <span class="spinner" aria-hidden="true" />}
          {running ? 'Running…' : 'Run simulation'}
        </button>
      </div>
      {result?.source === source && <ScenarioOutcome result={result.value} onSourceLine={onSourceLine} />}
      {guided && !advanced && (
        <div>
          <button type="button" class="text-button scenario-custom-link" onClick={useAdvancedContext}>Custom context</button>
        </div>
      )}
    </form>
  );
}

function primaryFields(schema: SimulationSchema): { fields: SimulationFields; more: SimulationFields } {
  if (schema.methods.length) return { fields: {}, more: schema.fields };

  const preferred = SCENARIO_PRIMARY_FIELDS[schema.intent];

  if (!preferred) {
    const request = schema.fields.request;

    return { fields: request?.kind === 'Record' ? request.fields ?? {} : schema.fields, more: {} };
  }

  return {
    fields: Object.fromEntries(preferred.filter((name) => Object.hasOwn(schema.fields, name)).map((name) => [name, schema.fields[name]])),
    more: Object.fromEntries(Object.entries(schema.fields).filter(([name]) => !preferred.includes(name)))
  };
}

function newCall(method: SimulationMethod) {
  return { method: method.id, fields: initialScenario(method.fields) };
}

function MethodChoice({
  method, methods, chain, onChange
}: {
  method: SimulationMethod;
  methods: SimulationMethod[];
  chain: string | null;
  onChange: (method: SimulationMethod) => void;
}) {
  const names = methods.map((item) => edictLabel(item.name));

  return (
    <div class="scenario-method">
      {methods.length === 1 ? <h3>{names[0]}</h3> : (
        <label class="field">
          Method
          <Select aria-label="Method" value={String(method.id)} onChange={(event) => onChange(methods[Number(event.currentTarget.value)])}>
            {methods.map((item, index) => (
              <option key={item.id} value={item.id}>
                {names.filter((name) => name === names[index]).length > 1 ? `${item.namespace} · ${item.signature}` : names[index]}
              </option>
            ))}
          </Select>
        </label>
      )}
      <p class="field-note">{chain ? `Chain ID ${chain} · ` : ''}{method.address}</p>
    </div>
  );
}

export function ScenarioOutcome({ result, onSourceLine }: { result: SimulationResult; onSourceLine?: (line: number) => void }) {
  const label = SIMULATION_DECISIONS[result.decision];
  const mixedEffects = new Set(result.matches.map((rule) => rule.effect)).size > 1;
  const approvals = new Map(result.approvals.map((approval) => [approval.source, approval]));
  const matched = new Set(result.matches.map((rule) => rule.source));

  return (
    <section class="scenario-result" aria-label="Simulation result">
      <Notice tone={result.decision === 'ALLOW' ? 'success' : result.decision === 'DENY' ? 'danger' : 'warning'}>{label}</Notice>
      {result.matches.length > 0 && (
        <ul class="scenario-matches" aria-label="Matching rules">
          {result.matches.map((rule) => {
            const line = SIMULATION_RULE_LOCATION.exec(rule.source);
            const approval = approvals.get(rule.source);

            return (
              <li key={rule.source}>
                {line && onSourceLine ? <button type="button" class="text-button" onClick={() => onSourceLine(Number(line[1]))}>Rule on line {line[1]}</button> : line ? `Rule on line ${line[1]}` : rule.source}
                {approval ? (
                  <span>{approval.threshold} of {approval.total} approvals required</span>
                ) : mixedEffects && (
                  <span>{rule.effect === 'deny' ? 'Block rule' : rule.effect === 'require' ? 'Approval rule' : 'Allow rule'}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!result.matches.length && <p class="field-note">No rules matched. The default decision applies.</p>}
      {result.approvals.filter((approval) => !matched.has(approval.source)).map((approval) => (
        <p key={approval.source}>{approval.threshold} of {approval.total} approvals required</p>
      ))}
    </section>
  );
}
