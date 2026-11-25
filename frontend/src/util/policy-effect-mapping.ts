import type { JsonObject } from '../model/hub.ts';
import { policyObject } from './policy-document.ts';
import { rootsForAuthority } from './verdict-catalog.ts';

export function readPolicyEffectMappings(document: JsonObject): JsonObject[] {
  const value = policyObject(document.config).effects;

  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((effect) => !effect || typeof effect !== 'object' || Array.isArray(effect)))
    throw new Error('Effect mappings must be a list of actions. Review them in Source.');

  return value.map(policyObject);
}

export function policyEffectMappingSources(document: JsonObject): Array<{ value: string; label: string }> {
  return rootsForAuthority('custom', policyObject(document.config))
    .filter((field) => field.path !== 'effects')
    .map((field) => ({ value: '$' + field.path, label: field.label }));
}

export function policyEffectMappingIssues(effects: JsonObject[], document: JsonObject): string[] {
  const sources = new Set(policyEffectMappingSources(document).map((source) => source.value));
  const issues: string[] = [];

  for (const effect of effects) {
    if (typeof effect.type !== 'string' || !effect.type.trim()) issues.push('Give this action a name.');
    if (Object.keys(effect).some((key) => !['type', 'fields'].includes(key)))
      issues.push('This action has settings that need review in Source.');

    const invalidEffectFields =
      effect.fields !== undefined &&
      (!effect.fields || typeof effect.fields !== 'object' || Array.isArray(effect.fields));

    if (invalidEffectFields) {
      issues.push('Action properties must be named fields.');

      continue;
    }

    for (const [name, value] of Object.entries(policyObject(effect.fields))) {
      if (!name.trim()) issues.push('Give every action property a name.');
      if (name === 'type') issues.push('The property name type is reserved for the action name.');

      const unknownEffectSource =
        typeof value === 'string' && value.startsWith('$') && !value.startsWith('$$') && !sources.has(value);

      if (unknownEffectSource) issues.push(`Choose a declared request field for ${name || 'this property'}.`);
    }
  }

  return [...new Set(issues)];
}

export function writePolicyEffectMappings(document: JsonObject, effects: JsonObject[]): JsonObject {
  const issues = policyEffectMappingIssues(effects, document);

  if (issues.length) throw new Error(issues[0]);

  const config = { ...policyObject(document.config) };

  if (effects.length || 'effects' in config) config.effects = effects;

  return { ...document, config };
}
