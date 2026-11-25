import type { ComponentChildren } from 'preact';
import { POLICY_TYPE_LABELS } from '../../constant/policy.ts';
import { AuthorityIcon } from './AuthorityIcon.tsx';

export function AuthorityDetailHead({ id, type, title, description, actions, children }: {
  id: string;
  type?: string;
  title?: string;
  description?: string;
  actions?: ComponentChildren;
  children?: ComponentChildren;
}) {
  const name = title?.trim() || id;
  const typeLabel = type && (Object.hasOwn(POLICY_TYPE_LABELS, type) ? POLICY_TYPE_LABELS[type] : type);

  return (
    <header class="authority-detail-head">
      <div class="authority-detail-hero">
        <div class="authority-detail-identity">
          <AuthorityIcon type={type} />
          <div>
            {typeLabel && <p class="authority-detail-type">{typeLabel}</p>}
            <h1><bdi>{name}</bdi></h1>
            {name !== id && <p class="authority-detail-id"><bdi>{id}</bdi></p>}
          </div>
        </div>
        {actions && <div class="authority-detail-actions">{actions}</div>}
      </div>
      {description && <p class="authority-detail-description">{description}</p>}
      {children && <div class="authority-detail-meta">{children}</div>}
    </header>
  );
}
