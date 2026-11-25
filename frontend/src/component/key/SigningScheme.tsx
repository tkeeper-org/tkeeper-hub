import { useState } from 'preact/hooks';
import { SIGNING_SCHEMES } from '../../constant/signing.ts';
import { Select } from '../common/Select.tsx';

export function SigningScheme({
  value,
  required,
  disabled,
  onChange
}: {
  value: string;
  required: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const [other, setOther] = useState(Boolean(value && !SIGNING_SCHEMES.includes(value)));

  const showOther = value ? !SIGNING_SCHEMES.includes(value) : other;

  return (
    <>
      <Select
        aria-label="Signing scheme"
        value={showOther ? 'other' : value}
        required={required}
        disabled={disabled}
        onChange={(event) => {
          const selected = event.currentTarget.value;
          const custom = selected === 'other';

          setOther(custom);
          onChange(custom ? '' : selected);
        }}
      >
        <option value="">Choose a signing scheme</option>
        {SIGNING_SCHEMES.map((scheme) => (
          <option key={scheme}>{scheme}</option>
        ))}
        <option value="other">Other installed scheme</option>
      </Select>
      {showOther && (
        <input
          aria-label="Installed signing scheme"
          value={value}
          required={required}
          disabled={disabled}
          autoComplete="off"
          spellcheck={false}
          onInput={(event) => onChange(event.currentTarget.value)}
        />
      )}
    </>
  );
}
