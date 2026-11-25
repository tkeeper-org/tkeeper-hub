export function policySectionControls(
  pending: { parameters: boolean; schema: boolean; rules: boolean; config: boolean; effects: boolean },
  disabled = false
) {
  return {
    typeDisabled: disabled || pending.parameters,
    schemaDisabled: disabled || pending.effects,
    effectsDisabled: disabled || pending.schema,
    parametersDisabled: disabled || pending.config,
    configDisabled: disabled || pending.parameters,
    rulesDisabled: disabled || pending.parameters,
    ruleValuesDisabled: disabled || pending.rules
  };
}
