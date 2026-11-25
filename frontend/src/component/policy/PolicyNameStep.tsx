import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { POLICY_ID_MAX_LENGTH } from '../../constant/policy.ts';
import { EDICT_INTENTS } from '../../constant/edict.ts';
import { authorityNameProblem } from '../../util/policy.ts';
import { Icon } from '../common/Icon.tsx';

export function PolicyNameStep({
  type,
  name,
  onChange,
  onContinue,
  onBack
}: {
  type: string;
  name: string;
  onChange: (name: string) => void;
  onContinue: (name: string) => void;
  onBack: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);

  const [touched, setTouched] = useState(false);

  const id = useId();
  const intent = EDICT_INTENTS.find((item) => item.id === type);
  const problem = authorityNameProblem(name);

  useLayoutEffect(() => {
    input.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section class="policy-name-step">
      <button type="button" class="back-link" onClick={onBack}>
        <Icon name="back" size={16} />
        Intent types
      </button>
      <header class="page-head">
        <div>
          <h1>Name your authority</h1>
          <p>{intent?.label}</p>
        </div>
      </header>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          setTouched(true);

          if (problem) {
            input.current?.focus();

            return;
          }

          onContinue(name);
        }}
      >
        <label class="field">
          Authority name
          <input
            ref={input}
            value={name}
            required
            maxLength={POLICY_ID_MAX_LENGTH}
            spellcheck={false}
            autoComplete="off"
            placeholder={intent?.example}
            aria-invalid={touched && problem ? true : undefined}
            aria-describedby={id}
            onInput={(event) => {
              setTouched(false);
              onChange(event.currentTarget.value);
            }}
            onBlur={() => setTouched(true)}
          />
          <span id={id} class={touched && problem ? 'field-error' : 'field-note'}>
            {touched && problem ? problem : 'Use lowercase letters and numbers, separated by hyphens.'}
          </span>
        </label>
        <div class="task-actions">
          <button type="submit" class="button primary">
            Open editor
            <Icon name="arrow" size={16} />
          </button>
        </div>
      </form>
    </section>
  );
}
