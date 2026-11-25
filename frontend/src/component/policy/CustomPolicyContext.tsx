import { SCENARIO_PRIMARY_FIELDS } from '../../constant/policy-simulation.ts';
import type { ScenarioRecord, SimulationSchema } from '../../model/policy-simulation.ts';
import { edictLabel } from '../../util/edict-explain.ts';
import { PolicyScenarioFields } from './PolicyScenarioFields.tsx';

export function CustomPolicyContext({ schema, values, onChange }: {
  schema: SimulationSchema;
  values: ScenarioRecord;
  onChange: (values: ScenarioRecord) => void;
}) {
  const { fields, intent } = schema;
  const first = SCENARIO_PRIMARY_FIELDS[intent] ?? [];
  const grouped = new Set(['Record', 'List', 'Map']);
  const names = [...new Set([...first, ...Object.keys(fields)])].filter((name) => Object.hasOwn(fields, name));
  const blocks = names.filter((name) => grouped.has(fields[name].kind));
  const details = Object.fromEntries(names.filter((name) => !grouped.has(fields[name].kind)).map((name) => [name, fields[name]]));

  return (
    <div class="scenario-context">
      {blocks.map((name) => {
        const type = fields[name];
        const label = edictLabel(name);

        if (type.kind === 'Record' && !Object.keys(type.fields ?? {}).length) return null;

        return (
          <details class="scenario-details" key={name}>
            <summary>{label}</summary>
            <div class="scenario-context-body">
              {type.kind === 'Record' ? (
                <PolicyScenarioFields
                  fields={type.fields!}
                  values={values[name] as ScenarioRecord}
                  sample
                  onChange={(next) => onChange({ [name]: next })}
                />
              ) : (
                <PolicyScenarioFields
                  fields={{ [name]: { ...type, hideLegend: true } }}
                  values={values}
                  sample
                  onChange={onChange}
                />
              )}
            </div>
          </details>
        );
      })}
      {Object.keys(details).length > 0 && (
        <details class="scenario-details">
          <summary>Request details</summary>
          <div class="scenario-context-body">
            <PolicyScenarioFields fields={details} values={values} sample onChange={onChange} />
          </div>
        </details>
      )}
    </div>
  );
}
