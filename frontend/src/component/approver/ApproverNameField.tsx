import { useId, useState } from 'preact/hooks';
import { APPROVER_NAME_HINT, APPROVER_NAME_MAX_LENGTH, APPROVER_NAME_PATTERN } from '../../constant/approver.ts';
import { approverNameProblem } from '../../util/approver-name.ts';

export function ApproverNameField({
  label,
  value,
  onChange
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [touched, setTouched] = useState(false);

  const id = useId();

  const problem = touched ? approverNameProblem(value) : null;

  return (
    <label class="field">
      {label}
      <input
        value={value}
        required
        maxLength={APPROVER_NAME_MAX_LENGTH}
        pattern={APPROVER_NAME_PATTERN}
        autoComplete="off"
        aria-invalid={problem ? true : undefined}
        aria-describedby={id}
        onInput={(event) => {
          setTouched(false);

          onChange(event.currentTarget.value);
        }}
        onBlur={() => setTouched(true)}
        onInvalid={(event) => {
          event.preventDefault();

          setTouched(true);
          event.currentTarget.focus();
        }}
      />
      <span id={id} class={problem ? 'field-error' : 'field-note'}>
        {problem ?? APPROVER_NAME_HINT}
      </span>
    </label>
  );
}
