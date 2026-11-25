import { groupFeatureModules } from '../../util/modules.ts';

export function ModulesList({ features }: { features: readonly string[] }) {
  const groups = groupFeatureModules(features);

  if (!groups.length) return <p class="field-note">No modules reported.</p>;

  return (
    <ul class="module-list" aria-label="Loaded modules">
      {groups.map((group) => (
        <li key={group.id}>
          <span class="module-name">{group.label}</span>
          {group.variants.length > 0 && <span class="module-variants"> ({group.variants.join(', ')})</span>}
        </li>
      ))}
    </ul>
  );
}
