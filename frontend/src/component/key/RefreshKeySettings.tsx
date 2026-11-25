import { INTENT_LIST_THRESHOLD } from '../../constant/transaction-preview.ts';
import type { currentKeySettings } from '../../util/commands.ts';
import { IntentListReview } from '../operation/IntentListReview.tsx';

export function RefreshKeySettings({ keyId, settings }: { keyId: string; settings: ReturnType<typeof currentKeySettings> }) {
  const names = settings.authorities.map(({ id }) => id);

  return (
    <dl class="key-setup-facts">
      <div><dt>Key</dt><dd><bdi>{keyId}</bdi></dd></div>
      <div><dt>Active generation</dt><dd>{settings.generation}</dd></div>
      <div><dt>Algorithm</dt><dd>{settings.algorithm}</dd></div>
      <div><dt>Public key</dt><dd>Stays the same</dd></div>
      <div>
        <dt>Authorities</dt>
        <dd>
          {names.length < INTENT_LIST_THRESHOLD ? <bdi>{names.join(', ')}</bdi> : (
            <IntentListReview title="Authorities" count={names.length}>
              {() => <ul class="intent-values" role="list">{names.map((name) => <li key={name}><bdi>{name}</bdi></li>)}</ul>}
            </IntentListReview>
          )}
        </dd>
      </div>
      <div>
        <dt>Key protection</dt>
        <dd>{settings.policyChoice === 'none' ? 'No key approvals or expiration' : 'Keep current rules'}</dd>
      </div>
      {settings.assetOwner && <div><dt>Asset owner</dt><dd><bdi>{settings.assetOwner}</bdi></dd></div>}
    </dl>
  );
}
