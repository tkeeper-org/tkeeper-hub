import { useState } from 'preact/hooks';
import { POLICY_ID } from '../../constant/policy.ts';
import type { Hub, Identity, KeyAction } from '../../model/hub.ts';
import { keyAccess } from '../../util/access.ts';
import { downloadJson } from '../../util/download.ts';
import { object, text } from '../../util/json.ts';
import { assignedKey } from '../../util/key-authority.ts';
import { operationActionReason } from '../../util/operation.ts';
import { isPlainClick, routePath } from '../../util/route.ts';
import { useAccess } from '../../util/useAccess.ts';
import { usePanelEntrance } from '../../util/usePanelEntrance.ts';
import { useCopy } from '../../util/useCopy.ts';
import { useResource } from '../../util/useResource.ts';
import { ActionButton } from '../common/ActionButton.tsx';
import { ErrorNotice, Loading, Notice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';

export function KeyDetail({
  hub,
  keyId,
  identity,
  onBack,
  onAction,
  onOpenAuthority
}: {
  hub: Hub;
  keyId: string;
  identity?: Identity;
  onBack: () => void;
  onAction: (action: KeyAction) => void;
  onOpenAuthority?: (authority: string, keyId?: string) => void;
}) {
  const access = useAccess();
  const encodedKeyId = encodeURIComponent(keyId);

  const permissions = useResource(hub, `/v1/keys/capabilities?keyId=${encodedKeyId}`, keyAccess);
  const assignment = useResource(
    hub,
    access.actions.inventory
      ? `/v1/compliance/inventory?historical=false&logicalId=${encodedKeyId}&limit=1`
      : '',
    (value) => assignedKey(value, keyId)
  );

  const authorities = assignment.data?.authorities.map((authority) => authority.id) ?? identity?.authorities;

  const initialGeneration = String(identity?.generation ?? '');

  const [generation, setGeneration] = useState(initialGeneration);
  const [tweak, setTweak] = useState('');
  const [query, setQuery] = useState({ generation: initialGeneration, tweak: '' });

  const params = new URLSearchParams();

  if (query.generation) params.set('generation', query.generation);

  if (query.tweak) params.set('tweak', query.tweak);

  const resource = useResource(
    hub,
    permissions.data?.canReadPublic
      ? `/v1/keys/${encodedKeyId}/public?${params}`
      : '',
    object
  );

  const publicKey = resource.data ? text(resource.data.data64, '') : '';
  const clipboard = useCopy(publicKey, 'Copy failed. Select the public key and copy it manually.');
  const panels = usePanelEntrance<HTMLDivElement>(permissions.data ? keyId : null, ':scope > :is(.detail-main, .detail-side) > .panel');

  const actions: { action: KeyAction; icon: string; label: string; description: string }[] = [
    {
      action: 'refresh',
      icon: 'refresh',
      label: 'Refresh key',
      description: 'Create the next generation with the same public key.'
    },
    {
      action: 'rotate',
      icon: 'key',
      label: 'Rotate key',
      description: 'Create a new public key in the next generation.'
    },
    {
      action: 'destroy',
      icon: 'warning',
      label: 'Delete a generation',
      description: 'Permanently remove its private key material.'
    }
  ];
  const availableActions = actions.filter((item) =>
    item.action === 'refresh'
      ? access.actions.refreshKey && permissions.data?.canRefresh
      : item.action === 'rotate'
        ? access.actions.rotateKey && permissions.data?.canRotate
        : access.actions.destroyKey && permissions.data?.canDestroy
  );

  return (
    <>
      <button class="back-link" onClick={onBack}>
        <Icon name="back" size={16} />
        Identity Keys
      </button>
      <header class="page-head detail-head">
        <div>
          <h1>{keyId}</h1>
          {identity && (
            <p>
              {identity.algorithm} · Generation {identity.generation}
            </p>
          )}
        </div>
        <ActionButton
          class="button primary"
          reason={operationActionReason(
            access.actions.sign && permissions.data?.canSign,
            'sign with this key',
            access.cluster,
            'sign'
          )}
          onClick={() => onAction('sign')}
        >
          <Icon name="file" size={16} />
          Sign
        </ActionButton>
      </header>
      <ErrorNotice error={permissions.error} />
      {permissions.error && (
        <button class="button" onClick={permissions.reload}>
          Try again
        </button>
      )}
      {permissions.loading && <Loading />}
      {permissions.data &&
        !permissions.data.canReadPublic &&
        !availableActions.length &&
        !(access.actions.sign && permissions.data.canSign) && (
          <Notice>No actions are available for this key with your account.</Notice>
        )}
      <div class="detail-grid" ref={panels}>
        <div class="detail-main">
          {permissions.data?.canReadPublic && (
            <section class="panel">
              <div class="panel-head">
                <h2>Public key</h2>
                <div class="head-actions">
                  {publicKey && (
                    <>
                      <button type="button" class="text-button" onClick={clipboard.copy}>
                        <Icon name="copy" size={14} />
                        {clipboard.copied ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        class="text-button"
                        onClick={() =>
                          downloadJson(
                            {
                              keyId,
                              ...(query.generation ? { generation: Number(query.generation) } : {}),
                              ...(identity ? { algorithm: identity.algorithm } : {}),
                              data64: publicKey,
                              ...(query.tweak ? { tweak: query.tweak } : {})
                            },
                            'public-key.json'
                          )
                        }
                      >
                        Download
                      </button>
                    </>
                  )}
                </div>
              </div>
              <div class="panel-body">
                <ErrorNotice error={resource.error ?? clipboard.error} />
                {resource.error && (
                  <button class="text-button" onClick={resource.reload}>
                    Try again
                  </button>
                )}
                {resource.loading ? (
                  <Loading />
                ) : (
                  publicKey && (
                    <p class="public-key" tabIndex={0}>
                      {publicKey}
                    </p>
                  )
                )}
                <details class="advanced-options">
                  <summary>Another generation or derived key</summary>
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      setQuery({ generation, tweak });
                      clipboard.reset();
                    }}
                  >
                    <div class="form-grid">
                      <label class="field">
                        <span class="field-label">
                          Generation <span class="optional">Current if empty</span>
                        </span>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={generation}
                          onInput={(event) => setGeneration(event.currentTarget.value)}
                        />
                      </label>
                      <label class="field">
                        <span class="field-label">
                          Derivation tweak <span class="optional">Optional</span>
                        </span>
                        <input
                          value={tweak}
                          autoComplete="off"
                          spellcheck={false}
                          onInput={(event) => setTweak(event.currentTarget.value)}
                        />
                      </label>
                    </div>
                    <button class="button" type="submit">
                      Load public key
                    </button>
                  </form>
                </details>
              </div>
            </section>
          )}
          {(authorities || access.actions.inventory) && (
            <section class="panel">
              <div class="panel-head">
                <h2>Authorities</h2>
              </div>
              <div class="panel-body authority-list">
                <ErrorNotice error={assignment.error} />
                {assignment.loading && !authorities ? (
                  <Loading />
                ) : (
                  authorities && (
                    <KeyAuthorities
                      authorities={authorities}
                      keyId={keyId}
                      canOpen={access.actions.readAuthorities === true && access.pages.policies === true}
                      canReadAssignment={access.actions.inventory === true}
                      onOpen={onOpenAuthority}
                    />
                  )
                )}
                {assignment.error && (
                  <button class="text-button" onClick={assignment.reload}>
                    Try again
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
        <aside class="detail-side">
          <section class="panel">
            <div class="panel-head">
              <h2>Manage key</h2>
            </div>
            <div class="key-action-list">
              {actions.map((item) => (
                <ActionButton
                  reason={operationActionReason(
                    availableActions.includes(item),
                    `${item.label.toLowerCase()} for this key`,
                    access.cluster
                  )}
                  key={item.action}
                  class={`action-item ${item.action === 'destroy' ? 'destructive' : ''}`}
                  onClick={() => onAction(item.action)}
                >
                  <Icon name={item.icon} />
                  <span>
                    <span class="cell-title">{item.label}</span>
                    <span class="cell-subtitle">{item.description}</span>
                  </span>
                  <Icon name="chevron" size={14} />
                </ActionButton>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}

export function KeyAuthorities({
  authorities,
  keyId,
  canOpen,
  canReadAssignment = false,
  onOpen
}: {
  authorities: string[];
  keyId: string;
  canOpen: boolean;
  canReadAssignment?: boolean;
  onOpen?: (authority: string, keyId?: string) => void;
}) {
  return (
    <>
      {authorities.length ? (
        authorities.map((authority) => (
          <div class="credential-row" key={authority}>
            <span class="credential-icon">
              <Icon name="file" size={16} />
            </span>
            {canOpen && authority !== 'arbitrary' && authority.length <= 255 && POLICY_ID.test(authority) ? (
              <a
                class="row-link"
                href={routePath('policies', authority, canReadAssignment ? keyId : undefined)}
                onClick={(event) => {
                  if (!onOpen || !isPlainClick(event)) return;

                  event.preventDefault();
                  onOpen(authority, canReadAssignment ? keyId : undefined);
                }}
              >
                {authority}
                <Icon name="chevron" size={14} />
              </a>
            ) : (
              <span>{authority === 'arbitrary' ? 'Arbitrary signing' : authority}</span>
            )}
          </div>
        ))
      ) : (
        <p class="secondary">No authorities.</p>
      )}
      {authorities.includes('arbitrary') && (
        <Notice tone="warning">
          This key can sign any data. Keeper does not support authority policies in this mode.
        </Notice>
      )}
    </>
  );
}
