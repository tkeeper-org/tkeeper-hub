import { EDICT_APPROVAL_GROUP, EDICT_IDENTIFIER, EDICT_INTENTS, EDICT_NATIVE_UNITS } from '../../constant/edict.ts';
import type { EdictAnalysis, EdictDeclaration, EdictNode, EdictPhrase, EdictRule } from '../../model/edict.ts';
import { analyzeEdict } from '../../util/edict-language.ts';
import { edictLabel, explainEdictExpression } from '../../util/edict-explain.ts';
import { PolicySourceEditor } from './PolicySourceEditor.tsx';
import { child, children, terminals, unquote } from '../../language/edict/parser.ts';
import { edictRecordValues } from '../../util/edict-record.ts';
import { useState } from 'preact/hooks';
import { edictPdpFunctions } from '../../util/edict-functions.ts';
import { ReviewNavigation } from '../common/ReviewNavigation.tsx';
import { POLICY_READER_VIEWS } from '../../constant/review.ts';
import { Icon } from '../common/Icon.tsx';
import { usePanelEntrance } from '../../util/usePanelEntrance.ts';
import { useEdictApproverNames } from '../../util/useEdictApproverNames.ts';
import type { Hub } from '../../model/hub.ts';

function SourceLink({ line, onSourceLine }: { line: number; onSourceLine?: (line: number) => void }) {
  return onSourceLine ? (
    <button
      type="button"
      class="text-button policy-source-link"
      aria-label={`View source line ${line}`}
      title={`View source line ${line}`}
      onClick={() => onSourceLine(line)}
    >
      <span class="policy-source-link-icon"><Icon name="code" size={16} /></span>
      <span class="policy-source-link-text">View source</span>
    </button>
  ) : null;
}

function Approver({ value, name, onSourceLine }: {
  value: EdictDeclaration;
  name: string;
  onSourceLine?: (line: number) => void;
}) {
  const fields = edictRecordValues(value.node);

  const read = (name: string) => unquote(fields[name] ?? '""');

  const registered = read('type') === 'reference';

  return (
    <article class="edict-reader-entry">
      <header>
        <h3>{name}</h3>
        <SourceLink line={value.line} onSourceLine={onSourceLine} />
      </header>
      <dl class="edict-detail-list">
        <div>
          <dt>Identity</dt>
          <dd>{read('id') || 'Not set'}</dd>
        </div>
        <div>
          <dt>Credential</dt>
          <dd>{registered ? 'Registered approver' : 'Public key'}</dd>
        </div>
        {registered ? (
          <div>
            <dt>Registry reference</dt>
            <dd>{read('ref') || 'Not set'}</dd>
          </div>
        ) : (
          <>
            <div>
              <dt>Algorithm</dt>
              <dd>{read('algorithm')}</dd>
            </div>
            <div>
              <dt>Public key</dt>
              <dd>{read('publicKey64')}</dd>
            </div>
          </>
        )}
      </dl>
    </article>
  );
}

function Definition({ value, onSourceLine }: { value: EdictDeclaration; onSourceLine?: (line: number) => void }) {
  const expression = child(value.node, 'expression');
  const meaning = expression && explainEdictExpression(expression);

  const signatures = children(value.node, 'extensionItem').flatMap((item) => {
    const method = child(item, 'signatureDeclaration');

    return method ? [method] : [];
  });

  const nativeProperties = Object.fromEntries(
    children(value.node, 'extensionItem').flatMap((item) => {
      const property = child(item, 'property');

      return property ? [[terminals(property)[0]?.text, unquote(child(property, 'expression')?.text ?? '""')]] : [];
    })
  );

  return (
    <article class="edict-reader-entry">
      <header>
        <h3>{edictLabel(value.name)}</h3>
        <SourceLink line={value.line} onSourceLine={onSourceLine} />
      </header>
      {value.kind === 'binding' ? (
        meaning && (
          <div class="edict-definition-value">
            <Condition value={meaning} />
          </div>
        )
      ) : value.kind === 'functionDeclaration' ? (
        <dl class="edict-detail-list">
          <div>
            <dt>Inputs</dt>
            <dd>
              {children(value.node, 'parameter')
                .map(
                  (parameter) =>
                    `${edictLabel(terminals(parameter)[0]?.text ?? '')}${child(parameter, 'typeReference') ? ' · ' + child(parameter, 'typeReference')!.text : ''}`
                )
                .join(', ') || 'No arguments'}
            </dd>
          </div>
          <div>
            <dt>Returns</dt>
            <dd>{value.type ?? 'Inferred from its use'}</dd>
          </div>
        </dl>
      ) : value.kind === 'dataStructDeclaration' ? (
        <dl class="edict-detail-list">
          {value.fields.map((field) => (
            <div key={field.name}>
              <dt>{edictLabel(field.name)}</dt>
              <dd>
                {field.type}
                {field.defaultSource !== undefined ? ` · Default: ${field.defaultSource}` : ''}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <dl class="edict-detail-list">
          <div>
            <dt>{terminals(value.node)[0]?.text === 'program' ? 'Program' : 'Contract'}</dt>
            <dd>{nativeProperties.address}</dd>
          </div>
          {signatures.map((method) => (
            <div key={method.from}>
              <dt>{edictLabel(child(method, 'memberName')?.text ?? '')}</dt>
              <dd>
                {children(method, 'wireParameter')
                  .map((parameter) => `${child(parameter, 'memberName')?.text}: ${child(parameter, 'wireType')?.text}`)
                  .join(', ') || 'No arguments'}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}

export function Condition({ value }: { value: EdictPhrase }) {
  if (!value.exact)
    return (
      <div class="edict-original-expression">
        <PolicySourceEditor
          source={value.text}
          format="EDICT"
          roots={[]}
          issues={[]}
          onChange={() => undefined}
          readOnly
          compact
        />
      </div>
    );

  return (
    <div class="edict-meaning">
      <p>{value.text}</p>
      {value.children?.length ? (
        <ul class={`edict-meaning-group ${value.join ?? 'all'}`}>
          {value.children.map((child, index) => (
            <li key={index}>
              <Condition value={child} />
            </li>
          ))}
        </ul>
      ) : null}
      {value.notes?.map((note) => (
        <p class="field-note" key={note}>
          {note}
        </p>
      ))}
    </div>
  );
}

function Requirement({ source, names }: { source: string; names?: ReadonlyMap<string, string> }) {
  const group = EDICT_APPROVAL_GROUP.exec(source);
  const aliases = group?.[2].split(',').map((name) => name.trim());
  const name = (alias: string) => names?.get(alias) ?? alias;

  if (aliases?.every((alias) => EDICT_IDENTIFIER.test(alias)))
    return (
      <p class="edict-requirement">
        Approval from {group![1]} of: {aliases.map(name).join(', ')}
      </p>
    );
  if (EDICT_IDENTIFIER.test(source)) return <p class="edict-requirement">Approval from {name(source)}</p>;

  return (
    <div class="edict-requirement">
      <p>Approval expression</p>
      <PolicySourceEditor
        source={source}
        format="EDICT"
        roots={[]}
        issues={[]}
        onChange={() => undefined}
        readOnly
        compact
      />
    </div>
  );
}

export function EdictRuleReview({
  rule,
  onSourceLine,
  external,
  approverNames,
  showDecision = false
}: {
  rule: EdictRule;
  onSourceLine?: (line: number) => void;
  external: Set<string>;
  approverNames?: ReadonlyMap<string, string>;
  showDecision?: boolean;
}) {
  const label = terminals(rule.node)[1]?.text.startsWith('"') ? edictLabel(rule.label) : '';
  const title = rule.effect === 'require' ? 'Approval required' : rule.effect === 'deny' ? 'Block when' : 'Allow when';

  if (rule.effect === 'default') {
    return (
      <section class="policy-reader-rule">
        <h3>When no rule matches</h3>
        <p>{rule.fallback === 'allow' ? (rule.requirement ? 'Allow after approval.' : 'Allow the request.') : 'Deny the request.'}</p>
        {rule.requirement && <Requirement source={rule.requirement} names={approverNames} />}
      </section>
    );
  }

  return (
    <article class={`policy-reader-rule ${rule.effect}`}>
      <header>
        <h3>{label || title}</h3>
        <SourceLink line={rule.line} onSourceLine={onSourceLine} />
      </header>
      {showDecision && label && <p>{rule.effect === 'require' ? 'Require approval' : rule.effect === 'deny' ? 'Block' : 'Allow'}</p>}
      {rule.condition ? <Condition value={explainEdictExpression(rule.condition, 0, external)} /> : <p>Every request</p>}
      {rule.requirement && <Requirement source={rule.requirement} names={approverNames} />}
    </article>
  );
}

export function EdictExplanation({
  hub,
  source,
  analysis: supplied,
  onSourceLine,
  showType = true,
  detail = false
}: {
  hub?: Hub;
  source: string;
  analysis?: EdictAnalysis;
  onSourceLine?: (line: number) => void;
  showType?: boolean;
  detail?: boolean;
}) {
  const analysis = supplied ?? analyzeEdict(source);
  const document = analysis.document;
  const approverNames = useEdictApproverNames(hub, document?.declarations ?? []);

  const [view, setView] = useState('rules');
  const panels = usePanelEntrance<HTMLDivElement>(detail && document ? view : null,
    ':scope > :is(.policy-reader-rules, .policy-reader-fallback, .edict-external, .policy-reader-inputs, .edict-definitions)');
  const showTitle = !detail;

  if (!document || analysis.issues.some((issue) => issue.stage === 'syntax')) {
    return (
      <section class="policy-reader-empty">
        <h2>Complete the policy to read its rules</h2>
        <p>{analysis.issues[0]?.message ?? 'Add an authority and its policy.'}</p>
        {onSourceLine && (
          <button class="button" onClick={() => onSourceLine(analysis.issues[0]?.line ?? 1)}>
            Review source
          </button>
        )}
      </section>
    );
  }

  const fallback = document.rules.find((rule) => rule.effect === 'default');
  const rules = document.rules.filter((rule) => rule.effect !== 'default');
  const inputs = document.declarations.filter((item) => item.kind === 'inputDeclaration');
  const approvers = document.declarations.filter((item) => item.kind === 'approverDeclaration');
  const declarations = document.declarations.filter((item) =>
    ['binding', 'functionDeclaration', 'dataStructDeclaration', 'extensionDeclaration'].includes(item.kind)
  );

  const decisionPoints = document.declarations.filter((item) => item.kind === 'pdpDeclaration');
  const requests = edictPdpFunctions(document);
  const external = new Set(requests.map((request) => request.name));

  const computedValues = document.policy
    ? children(document.policy, 'policyItem').flatMap((item) => {
        const binding = child(item, 'binding');

        return binding ? [binding] : [];
      })
    : [];
  const units = Object.hasOwn(EDICT_NATIVE_UNITS, document.intent) ? EDICT_NATIVE_UNITS[document.intent] : undefined;

  const hasReference = Boolean(units || inputs.length || approvers.length || declarations.length || computedValues.length);
  const showReference = view === 'reference' && hasReference;

  return (
    <div class="policy-reader edict-reader" ref={panels}>
      {(showType || (showTitle && (document.title || document.description))) && (
        <header class="policy-reader-identity">
          {showType && (
            <p class="policy-reader-kind">
              {EDICT_INTENTS.find((item) => item.id === document.intent)?.label ?? document.intent}
            </p>
          )}
          {showTitle && document.title && <h2>{document.title}</h2>}
          {showTitle && document.description && <p>{document.description}</p>}
        </header>
      )}
      {hasReference && (
        <ReviewNavigation
          label="Policy views"
          items={POLICY_READER_VIEWS}
          current={showReference ? 'reference' : 'rules'}
          onChange={setView}
        />
      )}
      {!showReference && (
        <>
          <section class="policy-reader-fallback" data-effect={fallback?.fallback === 'allow' ? fallback.requirement ? 'require' : 'allow' : 'deny'}>
            <h2>When no rule matches</h2>
            <p>{fallback?.fallback === 'allow' ? (fallback.requirement ? 'Allow after approval.' : 'Allow the request.') : 'Deny the request.'}</p>
            {fallback?.requirement && <Requirement source={fallback.requirement} names={approverNames} />}
            {fallback && <SourceLink line={fallback.line} onSourceLine={onSourceLine} />}
          </section>
          {(['deny', 'require', 'allow'] as const).map((effect) => {
            const matching = rules.filter((rule) => rule.effect === effect);

            if (!matching.length) return null;

            return (
              <section class="policy-reader-rules" data-effect={effect} key={effect}>
                <div class="policy-reader-section-head">
                  <h2>{effect === 'deny' ? 'Blocked requests' : effect === 'allow' ? 'Allowed requests' : 'Required approvals'}</h2>
                </div>
                <div class="policy-reader-rule-group">
                  {matching.map((rule) => (
                    <EdictRuleReview key={rule.from} rule={rule} onSourceLine={onSourceLine} external={external} approverNames={approverNames} />
                  ))}
                </div>
              </section>
            );
          })}
          {decisionPoints.length > 0 && (
            <ExternalChecks points={decisionPoints} requests={requests} onSourceLine={onSourceLine} />
          )}
        </>
      )}
      {showReference && (
        <PolicyReference
          units={units}
          inputs={inputs}
          approvers={approvers}
          approverNames={approverNames}
          declarations={declarations}
          computedValues={computedValues}
          onSourceLine={onSourceLine}
        />
      )}
    </div>
  );
}

function PolicyReference({ units, inputs, approvers, approverNames, declarations, computedValues, onSourceLine }: {
  units: string | undefined;
  inputs: EdictDeclaration[];
  approvers: EdictDeclaration[];
  approverNames: ReadonlyMap<string, string>;
  declarations: EdictDeclaration[];
  computedValues: EdictNode[];
  onSourceLine?: (line: number) => void;
}) {
  return (
    <>
      {units && <p class="edict-units">{units}</p>}
      {inputs.map((input) => (
          <section class="policy-reader-inputs" key={input.from}>
            <h2>{input.name === 'request' ? 'Request fields' : edictLabel(input.name)}</h2>
            {input.type ? (
              <p>{input.type}</p>
            ) : (
              <dl>
                {input.fields.map((field) => (
                  <div key={field.name}>
                    <dt>{edictLabel(field.name)}</dt>
                    <dd>
                      {field.type}
                      {field.type.endsWith('?') ? ' · May be absent or null' : field.defaultSource ? '' : ' · Required'}
                      {field.defaultSource !== undefined && ` · Default when absent: ${field.defaultSource}`}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        ))}
      {approvers.length > 0 && (
        <section class="policy-reader-inputs">
          <h2>Eligible approvers</h2>
          {approvers.map((approver) => (
            <Approver key={approver.from} value={approver} name={approverNames.get(approver.name) ?? approver.name} onSourceLine={onSourceLine} />
          ))}
        </section>
      )}
      {declarations.length > 0 && (
        <section class="edict-definitions">
          <h2>Values and types</h2>
          {declarations.map((item) => (
            <Definition key={item.from} value={item} onSourceLine={onSourceLine} />
          ))}
        </section>
      )}
      {computedValues.length > 0 && (
        <section class="edict-definitions">
          <h2>Calculated for each request</h2>
          <p>A failed calculation stops the request before later rules can run.</p>
          {computedValues.map((value) => (
            <Definition
              key={value.from}
              value={{ ...value, kind: 'binding', node: value, name: terminals(value)[1]?.text ?? '', fields: [] }}
              onSourceLine={onSourceLine}
            />
          ))}
        </section>
      )}
    </>
  );
}

function ExternalChecks({ points, requests, onSourceLine }: {
  points: EdictDeclaration[];
  requests: ReturnType<typeof edictPdpFunctions>;
  onSourceLine?: (line: number) => void;
}) {
  return (
    <section class="edict-definitions edict-external">
      <h2>External checks</h2>
      <p>If a check times out or returns an invalid reply, the request stops.</p>
      {points.map((point) => {
        const properties = children(point.node, 'pdpItem').map((item) => child(item, 'property'));
        const endpoint = properties.find((item) => item && terminals(item)[0]?.text === 'endpoint');
        const address = endpoint && child(endpoint, 'expression')?.text;
        const methods = requests.filter((request) => request.name.startsWith(point.name + '.'));

        return (
          <article class="edict-reader-entry" key={point.from}>
            <header>
              <h3>{edictLabel(point.name)}</h3>
              <SourceLink line={point.line} onSourceLine={onSourceLine} />
            </header>
            <dl class="edict-detail-list">
              <div>
                <dt>Endpoint</dt>
                <dd><bdi>{address ? unquote(address) : 'Not set'}</bdi></dd>
              </div>
              {methods.map(({ name, signature }) => (
                <div key={name}>
                  <dt>{edictLabel(name.slice(point.name.length + 1))}</dt>
                  <dd>{signature.slice(name.length + 1, signature.lastIndexOf(')')) || 'No inputs'}</dd>
                </div>
              ))}
            </dl>
          </article>
        );
      })}
    </section>
  );
}
