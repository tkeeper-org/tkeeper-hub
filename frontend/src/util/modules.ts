import { MODULE_GROUPS, MODULE_LABELS } from '../constant/modules.ts';
import type { FeatureModuleGroup } from '../model/modules.ts';

export function groupFeatureModules(features: readonly string[]): FeatureModuleGroup[] {
  const groups = new Map<string, FeatureModuleGroup>();

  for (const feature of new Set(features)) {
    const groupId = Object.keys(MODULE_GROUPS).find(
      (id) => feature === id || feature.startsWith(`${id}:`) || Object.hasOwn(MODULE_GROUPS[id].variants, feature)
    );
    const definition = groupId ? MODULE_GROUPS[groupId] : undefined;
    const id = groupId ?? feature;
    const label = definition?.label ?? (Object.hasOwn(MODULE_LABELS, feature) ? MODULE_LABELS[feature] : feature);
    const group = groups.get(id) ?? { id, label, variants: [] };

    if (definition && feature !== groupId)
      group.variants.push(Object.hasOwn(definition.variants, feature) ? definition.variants[feature] : feature);

    groups.set(id, group);
  }

  return [...groups.values()]
    .map((group) => ({ ...group, variants: group.variants.sort(compareLabels) }))
    .sort((left, right) => compareLabels(left.label, right.label));
}

export function moduleLabel(feature: string): string {
  const [group] = groupFeatureModules([feature]);

  return group.variants.length ? `${group.label} (${group.variants.join(', ')})` : group.label;
}

function compareLabels(left: string, right: string): number {
  return left.localeCompare(right, 'en', { sensitivity: 'base' }) || left.localeCompare(right, 'en');
}
