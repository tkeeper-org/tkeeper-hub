import type { ComponentChildren } from 'preact';
import { ApiError } from '../../exception/ApiError.ts';
import { Icon } from './Icon.tsx';

export function Notice({
  children,
  title,
  tone = 'info'
}: {
  children: ComponentChildren;
  title?: string;
  tone?: 'info' | 'warning' | 'danger' | 'success';
}) {
  const warning = tone === 'danger' || tone === 'warning';
  const icon = warning ? 'warning' : tone === 'success' ? 'check' : 'lock';

  return (
    <div class={`notice notice-${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon name={icon} />
      <div>
        {title && <p class="notice-title">{title}</p>}
        {children}
      </div>
    </div>
  );
}

export function ErrorNotice({ error }: { error: Error | null }) {
  if (!error) return null;

  return (
    <Notice tone="danger">
      {error.message}
      {error instanceof ApiError && (
        <details class="error-details">
          <summary>Technical details</summary>
          <span>{error.code}</span>
        </details>
      )}
    </Notice>
  );
}

export function Empty({
  icon = 'key',
  title,
  children,
  action
}: {
  icon?: string;
  title: string;
  children?: ComponentChildren;
  action?: ComponentChildren;
}) {
  return (
    <div class="empty">
      <span class="empty-icon">
        <Icon name={icon} size={28} />
      </span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action && <div class="empty-actions">{action}</div>}
    </div>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div class="loading" role="status">
      <span class="spinner" aria-hidden="true" />
      {label}
    </div>
  );
}
