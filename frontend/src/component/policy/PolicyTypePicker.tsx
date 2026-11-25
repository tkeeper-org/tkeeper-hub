import { useLayoutEffect, useRef } from 'preact/hooks';
import { EDICT_INTENTS } from '../../constant/edict.ts';
import { Icon } from '../common/Icon.tsx';

export function PolicyTypePicker({
  allowedTypes,
  onChoose,
  onBack
}: {
  allowedTypes: string[];
  onChoose: (type: string) => void;
  onBack: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);

  const types = EDICT_INTENTS.filter((type) => allowedTypes.includes(type.id));

  return (
    <section class="policy-type-picker">
      <button type="button" class="back-link" onClick={onBack}>
        <Icon name="back" size={16} />
        Authorities
      </button>
      <header class="page-head">
        <div>
          <h1 tabIndex={-1} ref={heading}>
            Choose intent type
          </h1>
          <p>Choose the type of action this authority will authorize.</p>
        </div>
      </header>
      <div class="policy-type-grid">
        {types.map((type) => (
          <button
            type="button"
            class="policy-type-card"
            key={type.id}
            aria-label={type.label}
            aria-describedby={`policy-type-${type.id}`}
            onClick={() => onChoose(type.id)}
          >
            <span class="policy-type-card-title">
              {type.label}
              <Icon name="arrow" size={17} />
            </span>
            <span class="policy-type-card-description" id={`policy-type-${type.id}`}>
              {type.detail}
            </span>
          </button>
        ))}
      </div>
      {!types.length && <p>No policy types are available for this account.</p>}
    </section>
  );
}
