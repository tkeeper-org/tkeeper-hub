import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { PolicyIssue } from '../../model/policy.ts';
import type { EdictCompletionContext, EdictType } from '../../model/edict.ts';
import type { EdictEditorHandle } from '../../model/edict-editor.ts';
import { edictScope } from '../../util/edict-language.ts';
import { useEdictAnalysis } from '../../util/useEdictAnalysis.ts';
import { formatEdict } from '../../util/edict-editor.ts';
import { appendEdictDeclaration, appendEdictRule } from '../../util/edict-document.ts';
import { parseEdict } from '../../language/edict/parser.ts';
import { EdictCode } from './EdictCode.tsx';
import { EdictTextEditor } from './EdictTextEditor.tsx';
import { EdictIssues } from './EdictIssues.tsx';
import { EdictReference } from './EdictReference.tsx';
import { Select } from '../common/Select.tsx';
import { MotionRegion } from '../common/MotionRegion.tsx';
import { Icon } from '../common/Icon.tsx';
import { keepFocusInside } from '../../util/focus.ts';
import type { Hub } from '../../model/hub.ts';
import { EdictApproverFields } from './EdictApproverFields.tsx';
import { useAccess } from '../../util/useAccess.ts';
import { edictFunctionModules } from '../../util/edict-functions.ts';
import { EDICT_PDP_DECLARATION, EDICT_PDP_ENDPOINT } from '../../constant/edict-editor.ts';

export function EdictSourceEditor({
  source,
  onChange,
  issues,
  readOnly = false,
  focusLine,
  inputTypes = {},
  compact = false,
  completionContext,
  onOpenFile,
  checking = false,
  compiled = false,
  hub,
  onPendingChange,
  active = true
}: {
  source: string;
  onChange: (source: string) => void;
  issues: PolicyIssue[];
  readOnly?: boolean;
  focusLine?: number;
  inputTypes?: Record<string, EdictType>;
  compact?: boolean;
  completionContext?: EdictCompletionContext;
  onOpenFile?: () => void;
  checking?: boolean;
  compiled?: boolean;
  hub?: Hub;
  onPendingChange?: (pending: boolean) => void;
  active?: boolean;
}) {
  const functionModules = edictFunctionModules(useAccess().features);

  const editor = useRef<EdictEditorHandle | null>(null);

  const { analysis, current } = useEdictAnalysis(source);

  const referenceDocument = useRef(analysis.document);

  const canCheckCurrentSource =
    current && analysis.document && !analysis.issues.some((issue) => issue.stage === 'syntax');

  if (canCheckCurrentSource) referenceDocument.current = analysis.document;

  const [ready, setReady] = useState(false);
  const [referenceOpen, setReferenceOpen] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [problemsOpen, setProblemsOpen] = useState(false);

  const [addingApprover, setAddingApprover] = useState(false);

  const problemsId = useId();

  const [cursor, setCursor] = useState({ position: 0, line: 1, column: 1 });

  const goToLine = (line: number) => editor.current?.goToLine(line);

  const insert = (text: string) => editor.current?.insert(text);

  const insertRule = (effect: string) => {
    const view = editor.current;

    if (!view || readOnly) return;

    const current = view.source();
    const parsed = parseEdict(current);

    if (!parsed.document?.policy || parsed.issues.length) return;

    const approver = parsed.document.declarations.find((item) => item.kind === 'approverDeclaration')?.name;

    if (effect === 'require' && !approver) return;

    const label = `${effect}-request-${parsed.document.rules.length + 1}`;
    const statement =
      effect === 'require' ? `require ${approver} if (false)` : `${effect} "${label}" when {\n    false\n}`;

    const next = formatEdict(appendEdictRule(current, parsed.document, statement));
    const rule = parseEdict(next).document?.rules.at(-1);
    const at = rule?.condition ? next.indexOf('false', rule.condition.from) : next.length;

    view.replace(next, at, at + (at < next.length ? 5 : 0));
    queueMicrotask(() => editor.current?.focus());
  };

  const insertApprover = (declaration: string) => {
    const view = editor.current;

    if (!view || readOnly) return;

    const current = view.source();
    const parsed = parseEdict(current);

    if (!parsed.document || parsed.issues.length) return;

    view.replace(formatEdict(appendEdictDeclaration(current, parsed.document, declaration)));
    setAddingApprover(false);
    view.focus();
  };

  function insertExternalCheck() {
    const view = editor.current;

    if (!view || readOnly) return;

    const current = view.source();
    const { document, issues } = parseEdict(current);

    if (!document || issues.length) return;

    const names = new Set(document.declarations.map((item) => item.name));
    let name = 'quota';

    for (let index = 2; names.has(name); index++) name = 'quota' + index;

    const declaration = EDICT_PDP_DECLARATION.replace('pdp quota', 'pdp ' + name);
    const next = formatEdict(appendEdictDeclaration(current, document, declaration));
    const start = next.indexOf(EDICT_PDP_ENDPOINT, next.indexOf('pdp ' + name + ' {'));

    view.replace(next, start, start + EDICT_PDP_ENDPOINT.length);
    queueMicrotask(() => editor.current?.focus());
  }

  function insertDeclaration(value: string) {
    if (value === 'approver') {
      setAddingApprover(true);

      return;
    }

    if (value === 'pdp') {
      insertExternalCheck();

      return;
    }

    insertRule(value);
  }

  useEffect(() => {
    setReady(true);
  }, []);

  useEffect(() => {
    if (!expanded) return;

    const overflow = window.document.body.style.overflow;
    const left = window.scrollX;
    const top = window.scrollY;

    window.document.body.style.overflow = 'hidden';
    editor.current?.focus();

    return () => {
      window.document.body.style.overflow = overflow;

      if (window.scrollX !== left || window.scrollY !== top) window.scrollTo(left, top);

      editor.current?.focus();
    };
  }, [expanded]);

  useEffect(() => {
    if (!active) setExpanded(false);
  }, [active]);

  useEffect(() => {
    if (active && focusLine !== undefined) editor.current?.goToLine(focusLine);
  }, [focusLine, active]);

  const document = referenceDocument.current;
  const scope = document ? edictScope(document, inputTypes, cursor.position || document.policy?.to || 0) : [];

  const errors = issues.filter((issue) => issue.severity !== 'warning');
  const hasApprover = document?.declarations.some((item) => item.kind === 'approverDeclaration');

  const status =
    !current || checking
      ? 'Checking…'
      : errors.length
        ? `${errors.length} ${errors.length === 1 ? 'error' : 'errors'}`
        : compiled
          ? 'Compiled'
          : 'Syntax checked';

  return (
    <div
      class={`edict-workspace ${compact ? 'compact' : ''}${expanded ? ' fullscreen' : ''}`}
      role={expanded ? 'dialog' : undefined}
      aria-modal={expanded ? true : undefined}
      aria-label={expanded ? 'Policy writer' : undefined}
      tabIndex={expanded ? -1 : undefined}
      onKeyDown={(event) => {
        if (!expanded || event.isComposing) return;

        if (event.keyCode === 229) return;

        keepFocusInside(event);

        if (event.key === 'Escape' && !event.defaultPrevented) {
          event.preventDefault();
          setExpanded(false);
        }
      }}
    >
      {!compact && (
        <div class="edict-write-toolbar">
          <div>
            {!readOnly && (
              <>
                <Select
                  value=""
                  aria-label="Insert declaration"
                  disabled={!current || !document?.policy || errors.some((issue) => issue.stage === 'syntax')}
                  onChange={(event) => insertDeclaration(event.currentTarget.value)}
                >
                  <option value="" disabled>
                    Insert…
                  </option>
                  {hub && <option value="approver">Approver</option>}
                  <option value="pdp">External check</option>
                  <option value="allow">Allow rule</option>
                  <option value="deny">Deny rule</option>
                  <option value="require" disabled={!hasApprover}>
                    Approval requirement
                  </option>
                </Select>
                <button type="button" class="text-button" onClick={() => editor.current?.format()}>
                  Format
                </button>
                {onOpenFile && (
                  <button type="button" class="text-button" onClick={onOpenFile}>
                    Open file
                  </button>
                )}
              </>
            )}
          </div>
          <button
            type="button"
            class={`text-button ${referenceOpen ? 'selected' : ''}`}
            aria-expanded={referenceOpen}
            onClick={() => setReferenceOpen((value) => !value)}
          >
            Reference
          </button>
        </div>
      )}
      <div
        class={`edict-writing-layout ${!compact && (referenceOpen || addingApprover) ? 'with-reference' : ''}${addingApprover ? ' with-approver' : ''}`}
      >
        <div class={`edict-source ${compact ? 'compact' : ''}`}>
          <div class="edict-code-area">
            {!compact && (
              <div class="edict-code-toolbar">
                <button
                  type="button"
                  class="icon-button"
                  aria-label={expanded ? 'Exit full screen' : 'Expand writer'}
                  title={expanded ? 'Exit full screen (Escape)' : 'Expand writer'}
                  aria-pressed={expanded}
                  onClick={() => setExpanded((value) => !value)}
                >
                  <Icon name={expanded ? 'shrink' : 'expand'} size={18} />
                </button>
              </div>
            )}
            <div class="edict-code-host">
              <EdictTextEditor
                source={source}
                onChange={onChange}
                readOnly={readOnly}
                tokens={analysis.tokens}
                api={editor}
                inputTypes={inputTypes}
                completionContext={completionContext}
                modules={functionModules}
                compact={compact}
                onCursor={setCursor}
              />
            </div>
            {!ready && <EdictCode source={source} tokens={analysis.tokens} />}
            {!compact && problemsOpen && (
              <div class="edict-source-problems" id={problemsId}>
                {issues.length ? (
                  <EdictIssues
                    issues={issues}
                    onSourceLine={goToLine}
                    onFix={
                      readOnly
                        ? undefined
                        : (action) => {
                            const view = editor.current;

                            if (!view || readOnly) return;

                            const current = view.source();

                            view.replace(
                              formatEdict(current.slice(0, action.from) + action.insert + current.slice(action.to)),
                              action.from
                            );
                          }
                    }
                  />
                ) : (
                  <p>No errors.</p>
                )}
              </div>
            )}
          </div>
          {!compact && (
            <div class="edict-editor-footer">
              <span>
                Ln {cursor.line}, Col {cursor.column} <span class="edict-indent-status">Spaces: 4</span>
              </span>
              <span role="status">
                <button
                  type="button"
                  class="text-button"
                  aria-label="Policy problems"
                  aria-expanded={problemsOpen}
                  aria-controls={problemsOpen ? problemsId : undefined}
                  onClick={() => setProblemsOpen((value) => !value)}
                >
                  {status}
                </button>
              </span>
            </div>
          )}
        </div>
        {!compact && (
          <MotionRegion class="edict-side-panel" observe>
            {addingApprover && hub ? (
              <aside class="edict-approver-pane" aria-label="Add approver">
                <fieldset disabled={readOnly}>
                  <EdictApproverFields
                    hub={hub}
                    usedNames={document?.declarations.map((item) => item.name)}
                    onApply={insertApprover}
                    onCancel={() => setAddingApprover(false)}
                    onPendingChange={onPendingChange}
                  />
                </fieldset>
              </aside>
            ) : referenceOpen && (
              <EdictReference
                symbols={scope}
                document={document}
                modules={functionModules}
                onInsert={insert}
                readOnly={readOnly}
              />
            )}
          </MotionRegion>
        )}
      </div>
    </div>
  );
}
