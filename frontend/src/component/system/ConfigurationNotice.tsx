import { CONFIGURATION_FIELDS, CONFIGURATION_RISKS } from '../../constant/system.ts';
import { Notice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';

export function ConfigurationNotice({
  status,
  mismatches = [],
  dangerous = []
}: {
  status: string;
  mismatches?: string[];
  dangerous?: string[];
}) {
  const incomplete = status === 'INCOMPLETE' || status === 'UNAVAILABLE';

  return (
    <>
      {status === 'MISMATCH' && (
        <Notice tone="danger" title="Keepers use different settings">
          <p>
            Differences: {mismatches.map((item) => CONFIGURATION_FIELDS[item] ?? item).join(', ') || 'configuration'}.
            Operations can fail when peers use different quorum rules, commands or authentication settings.
          </p>
          <p>Reconfigure the peers to use the same settings before continuing.</p>
        </Notice>
      )}
      {incomplete && (
        <Notice tone="warning" title="Keeper configuration is not fully checked">
          <p>
            Hub cannot confirm that every peer supports the same operations. Check unavailable peers and make sure all
            Keeper addresses are configured in Hub.
          </p>
        </Notice>
      )}
      <ConfigurationRisks dangerous={dangerous} />
    </>
  );
}

export function ConfigurationRisks({ dangerous }: { dangerous: string[] }) {
  const risks = CONFIGURATION_RISKS.filter((risk) => risk.applies.some((id) => dangerous.includes(id)));

  if (!risks.length) return null;

  return (
    <section class="configuration-review configuration-review-warning" role="status" aria-label="Security warnings">
      <div class="configuration-review-heading">
        <Icon name="warning" size={18} />
        <h3>Security warnings</h3>
      </div>
      <ul class="configuration-risks">
        {risks.map((risk) => (
          <li key={risk.id}>
            <h4>{risk.title}</h4>
            <p>{risk.reason}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
