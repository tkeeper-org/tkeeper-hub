import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { PolicyCompletion, PolicyFormat, PolicyIssue } from '../../model/policy.ts';
import { scrollOptionIntoView } from '../../util/focus.ts';
import { diagnosticLine, policyCompletions } from '../../util/policy.ts';
import { Icon } from '../common/Icon.tsx';

export function LegacyPolicySourceEditor({
  source,
  format,
  onChange,
  roots,
  issues,
  readOnly = false,
  focusLine
}: {
  source: string;
  format: PolicyFormat;
  onChange: (source: string) => void;
  roots: string[];
  issues: PolicyIssue[];
  readOnly?: boolean;
  focusLine?: number;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLPreElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  const [caret, setCaret] = useState(0);
  const [complete, setComplete] = useState(false);
  const [selected, setSelected] = useState(0);
  const [tabIndent, setTabIndent] = useState(true);

  const suggestions = policyCompletions(source, format, caret, roots);
  const lines = source.split('\n').length;
  const currentLine = source.slice(0, caret).split('\n').length;

  useLayoutEffect(() => {
    const textarea = input.current;
    const numbers = gutter.current;

    if (!textarea || !numbers) return;

    const synchronize = () => {
      const height = `${textarea.offsetHeight}px`;

      numbers.style.height = height;
      numbers.style.maxHeight = height;
      numbers.scrollTop = textarea.scrollTop;
    };

    synchronize();

    const observer = new ResizeObserver(synchronize);

    observer.observe(textarea);

    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const list = menu.current;

    if (!complete || !list) return;

    if (!suggestions.length) return;

    const option = list.children.item(selected % suggestions.length) as HTMLElement | null;

    if (!option) return;

    scrollOptionIntoView(list, option);
  }, [complete, selected, source, caret, suggestions.length]);

  const insert = (completion: PolicyCompletion) => {
    const value = source.slice(0, completion.start) + completion.insert + source.slice(completion.end);
    const position = completion.start + completion.insert.length;

    onChange(value);
    setCaret(position);
    setComplete(false);

    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(position, position);
    });
  };

  const jump = (line: number) => {
    const position = source
      .split('\n')
      .slice(0, line - 1)
      .reduce((length, value) => length + value.length + 1, 0);

    input.current?.focus();
    input.current?.setSelectionRange(position, position);

    if (input.current) input.current.scrollTop = Math.max(0, (line - 4) * 23);

    if (gutter.current && input.current) gutter.current.scrollTop = input.current.scrollTop;

    setCaret(position);
  };

  useEffect(() => {
    if (focusLine) jump(focusLine);
  }, [focusLine]);

  const keydown = (event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) => {
    if (readOnly) return;

    const completionKey = (event.ctrlKey || event.metaKey) && event.code === 'Space';

    if (completionKey) {
      event.preventDefault();
      setCaret(event.currentTarget.selectionStart);
      setComplete(true);
      setSelected(0);

      return;
    }

    if (complete && event.key === 'Escape') {
      event.preventDefault();
      setComplete(false);

      return;
    }

    if (event.key === 'Escape') {
      setTabIndent(false);

      return;
    }

    const canMoveCompletion = complete && suggestions.length && ['ArrowDown', 'ArrowUp'].includes(event.key);

    if (canMoveCompletion) {
      event.preventDefault();
      setSelected((value) => (value + (event.key === 'ArrowDown' ? 1 : suggestions.length - 1)) % suggestions.length);

      return;
    }

    const canAcceptCompletion = complete && suggestions.length && ['Enter', 'Tab'].includes(event.key);

    if (canAcceptCompletion) {
      event.preventDefault();
      insert(suggestions[selected % suggestions.length]);

      return;
    }

    const canIndent = event.key === 'Tab' && !event.shiftKey && !readOnly && tabIndent;

    if (canIndent) {
      event.preventDefault();
      insert({
        label: '',
        detail: '',
        start: event.currentTarget.selectionStart,
        end: event.currentTarget.selectionEnd,
        insert: '  '
      });
    }
  };

  return (
    <div class="policy-editor-layout">
      <div class="policy-source-panel">
        <div class="policy-editor-topline">
          <span>{readOnly ? 'Source' : 'Authority document'}</span>
          <span>
            {format} · {lines} {lines === 1 ? 'line' : 'lines'}
          </span>
        </div>
        <div class="policy-code-area">
          <pre class="policy-line-numbers" aria-hidden="true" ref={gutter}>
            {Array.from({ length: lines }, (_, index) => index + 1).join('\n')}
          </pre>
          <textarea
            ref={input}
            class="policy-source-input"
            aria-label={readOnly ? 'Published authority source' : 'Authority source editor'}
            value={source}
            spellcheck={false}
            autoComplete="off"
            autoCapitalize="off"
            readOnly={readOnly}
            aria-describedby="policy-editor-shortcuts"
            onKeyDown={keydown}
            onInput={(event) => {
              onChange(event.currentTarget.value);
              setCaret(event.currentTarget.selectionStart);
              setSelected(0);
            }}
            onClick={(event) => {
              setCaret(event.currentTarget.selectionStart);
              setComplete(false);
              setTabIndent(true);
            }}
            onKeyUp={(event) => setCaret(event.currentTarget.selectionStart)}
            onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
            onScroll={(event) => {
              if (gutter.current) gutter.current.scrollTop = event.currentTarget.scrollTop;
            }}
          />
          {complete && !readOnly && (
            <div class="policy-completion-menu" role="listbox" aria-label="Completions" ref={menu}>
              {suggestions.length ? (
                suggestions.map((suggestion, index) => (
                  <button
                    key={suggestion.label}
                    class={selected % suggestions.length === index ? 'selected' : ''}
                    role="option"
                    aria-selected={selected % suggestions.length === index}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => insert(suggestion)}
                  >
                    <strong>{suggestion.label}</strong>
                    <span>{suggestion.detail}</span>
                  </button>
                ))
              ) : (
                <p>No suggestions at this position.</p>
              )}
            </div>
          )}
        </div>
        <div class="policy-editor-bottomline" id="policy-editor-shortcuts">
          <span>Line {currentLine}</span>
          {!readOnly && <span>Control + Space for suggestions · Tab to indent · Escape then Tab to leave</span>}
        </div>
        {issues.length > 0 && (
          <div class="policy-diagnostics" role="alert">
            <h3>Review before saving</h3>
            {issues.map((issue, index) => {
              const line = diagnosticLine(issue, source);

              return (
                <div class="policy-diagnostic" key={`${index}-${issue.message}`}>
                  <Icon name="warning" size={16} />
                  <div>
                    <strong>
                      {issue.stage === 'policy'
                        ? 'Policy expression'
                        : issue.stage === 'config'
                          ? 'Configuration'
                          : 'Document'}
                    </strong>
                    <p>{issue.message}</p>
                    {line && (
                      <button class="text-button" onClick={() => jump(line)}>
                        Go to line {line}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {!readOnly && (
        <aside class="policy-assistance" aria-label="Editing assistance">
          <h2>Suggestions</h2>
          <p class="field-note">Place the cursor where you want to edit.</p>
          <div class="policy-suggestion-list">
            {suggestions.map((suggestion) => (
              <button key={suggestion.label} onClick={() => insert(suggestion)}>
                <span>
                  {suggestion.label}
                  <Icon name="plus" size={14} />
                </span>
                <small>{suggestion.detail}</small>
              </button>
            ))}
          </div>
          {roots.length > 0 && (
            <details class="policy-reference">
              <summary>Available input fields</summary>
              <p class="field-note">Use these names in rule expressions.</p>
              <ul>
                {roots.map((root) => (
                  <li key={root}>{root}</li>
                ))}
              </ul>
            </details>
          )}
          <details class="policy-reference">
            <summary>How rules work</summary>
            <p>
              Every condition in a rule must pass. Any matching allow rule can permit the command. A matching deny rule
              takes precedence.
            </p>
            <p>
              An empty condition list matches every command. Set fallback to deny commands that match no allow rule.
            </p>
          </details>
          <details class="policy-reference">
            <summary>Approvals</summary>
            <p>
              Declare approvers under policy.approvers, then reference their aliases in an allow rule. Every group from
              matching rules must pass.
            </p>
            <p>
              Use a Keeper reference with its full fingerprint. The threshold must be between one and the number of
              selected approvers.
            </p>
          </details>
        </aside>
      )}
    </div>
  );
}
