import {
  PAYMENT_AMOUNT,
  POLICY_ABI_INTEGER,
  POLICY_BINDING_NAME,
  POLICY_BINDING_TOKEN,
  POLICY_DELEGATION_CONSTRAINTS,
  POLICY_NATIVE_EFFECTS,
  POLICY_NEGATIVE_INTEGER,
  POLICY_NETWORK_FIELD,
  POLICY_NUMERIC_TYPES,
  POLICY_PAYLOAD_FIELD,
  POLICY_SIGNED_INTEGER,
  POLICY_VERSION_FIELD,
  POLICY_ZERO_DIVISOR
} from '../constant/policy-function-form.ts';
import { POLICY_FUNCTION_CONTRACTS } from '../constant/policy-function-contract.ts';
import { POLICY_CURRENCY_DIGITS } from '../constant/policy-currency.ts';
import { BUILDER_DECIMAL, BUILDER_FIELD_NAME, BUILDER_RESERVED_NAMES } from '../constant/policy-builder.ts';
import type { JsonObject } from '../model/hub.ts';
import type {
  PolicyEffectField,
  PolicyEffectType,
  PolicyFunctionArgumentForm,
  PolicyFunctionForm
} from '../model/policy-function-form.ts';
import type { PolicyValueChoice, PolicyValueEdit, PolicyValueField } from '../model/policy-rule-builder.ts';
import type { VerdictFunction, VerdictValueType } from '../model/verdict-catalog.ts';
import { policyLabel, policyObject } from './policy-document.ts';
import {
  defaultPolicyValue,
  policyBuilderFields,
  policyFunctionResultType,
  policyValueTypesMatch
} from './policy-rule-builder.ts';
import { contractArgumentTypes, contractFunctionRows } from './policy-contract.ts';
import { getVerdictCatalog } from './verdict-catalog.ts';

const expression = (value: string): PolicyValueChoice => ({ mode: 'expression', value });

const literal = (value: string, literalType?: VerdictValueType): PolicyValueChoice => ({
  mode: 'literal',
  value,
  ...(literalType ? { literalType } : {})
});

export function policyFunctionForm(fn: VerdictFunction): PolicyFunctionForm {
  const contract = POLICY_FUNCTION_CONTRACTS[fn.id];
  const signature = [
    fn.name,
    fn.receiver ?? '',
    fn.receiverType ?? '',
    fn.arguments.map((arg) => `${arg.name}:${arg.type}${arg.items ? ':' + arg.items : ''}`).join(','),
    fn.returns
  ].join('|');

  if (!contract || contract.signature !== signature)
    throw new Error(`The function ${fn.name} needs a reviewed form contract. Use Source to write it.`);

  return contract;
}

export function policyPaymentAmountError(amount: string, currency: string): string | null {
  if (!Object.hasOwn(POLICY_CURRENCY_DIGITS, currency)) return 'Choose an ISO currency with defined minor units.';
  if (!PAYMENT_AMOUNT.test(amount)) return 'Enter a nonnegative amount, such as 100.00.';

  const digits = POLICY_CURRENCY_DIGITS[currency];

  if ((amount.split('.')[1]?.length ?? 0) > digits)
    return `${currency} allows ${digits === 0 ? 'whole amounts only' : `at most ${digits} decimal places`}.`;

  return null;
}

export function policyEffectTypes(document: JsonObject): PolicyEffectType[] {
  const config = policyObject(document.config);
  const contracts = objectRows(config.contracts);

  const hasStandard = (standard: string) =>
    contracts.some(
      (contract) => String(contract.standard ?? contract.type ?? contract.builtin ?? '').toLowerCase() === standard
    );

  const native = (POLICY_NATIVE_EFFECTS[String(document.type)] ?? [])
    .filter((effect) => !effect.type.startsWith('erc20.') || hasStandard('erc20'))
    .filter((effect) => !effect.type.startsWith('trc20.') || hasStandard('trc20'));
  const result = new Map(native.map((effect) => [effect.type, { ...effect, fields: [...effect.fields] }]));
  const declarations = [
    ...array(config.effects).map((value) => ({ value, argumentTypes: {} })),
    ...contracts.flatMap((contract) =>
      contractFunctionRows(contract.functions).flatMap((fn) =>
        array(fn.effects).map((value) => ({ value, argumentTypes: abiArgumentTypes(fn) }))
      )
    )
  ];

  for (const { value, argumentTypes } of declarations) {
    const declaration = policyObject(value);

    if (typeof declaration.type !== 'string') continue;

    const current = result.get(declaration.type) ?? {
      type: declaration.type,
      label: policyLabel(declaration.type),
      fields: []
    };
    const known = new Map(current.fields.map((field) => [field.name, field]));

    for (const [name, source] of Object.entries(policyObject(declaration.fields)))
      known.set(name, { name, label: policyLabel(name), type: effectSourceType(source, config, argumentTypes) });

    result.set(current.type, { ...current, fields: [...known.values()] });
  }

  return [...result.values()];
}

export function policyFunctionDefault(
  fn: VerdictFunction,
  document: JsonObject,
  fields: PolicyValueField[]
): PolicyValueChoice {
  const form = policyFunctionForm(fn);
  const args = fn.arguments.map((_, index) => defaultFunctionArgument(fn, form, index, document, fields));

  const receiverField =
    fields.find((field) => field.type === fn.receiverType) ??
    (fn.receiverType === 'any' ? fields.find((field) => !['object', 'list'].includes(field.type)) : undefined);

  let receiver: PolicyValueChoice | undefined;

  if (fn.receiver === 'value') {
    receiver = receiverField ? { mode: 'field', value: receiverField.path } : defaultPolicyValue(fn.receiverType);
  }

  return { mode: 'function', functionId: fn.id, value: '', arguments: args, ...(receiver ? { receiver } : {}) };
}

export function policyFieldAllowed(
  field: PolicyValueField,
  expected: VerdictValueType,
  allowedTypes?: VerdictValueType[],
  allowedListItems?: VerdictValueType[]
): boolean {
  if (!policyValueTypesMatch(expected, field.type)) return false;
  if (allowedTypes && !allowedTypes.includes(field.type)) return false;
  if (field.type !== 'list' || !allowedListItems) return true;

  return allowedListItems.includes(field.items!);
}

export function policyIdentityFields(fields: PolicyValueField[], group: 'merchants' | 'methods'): PolicyValueField[] {
  return fields.filter(
    (field) => field.type === 'object' && (field.path.startsWith(group + '.') || field.path.startsWith(group + '['))
  );
}

export function policyNumericEffectFields(effect?: PolicyEffectType): PolicyEffectField[] {
  return (
    effect?.fields.filter(
      (field) => POLICY_NUMERIC_TYPES.has(field.type) && field.type !== 'decimal' && field.type !== 'double'
    ) ?? []
  );
}

export function policyFunctionEffectTypes(fn: VerdictFunction, document: JsonObject): PolicyEffectType[] {
  return policyEffectTypes(document).filter((effect) =>
    fn.name === 'effect.amount'
      ? policyNumericEffectFields(effect).some((field) => field.name === 'amount')
      : fn.name === 'effect.sum'
        ? policyNumericEffectFields(effect).length > 0
        : true
  );
}

export function validatePolicyFunctionValues(
  value: PolicyValueChoice,
  functions: VerdictFunction[],
  document?: JsonObject,
  knownFields?: PolicyValueField[]
): void {
  const fields =
    knownFields ??
    (document
      ? policyBuilderFields(document, getVerdictCatalog(String(document.type), policyObject(document.config)).fields)
      : []);

  if (value.mode === 'function') {
    const fn = functions.find((fn) => fn.id === value.functionId);

    if (!fn) throw new Error('Choose a function.');

    const form = policyFunctionForm(fn);

    fn.arguments.forEach((argument, index) => {
      const current = value.arguments?.[index];
      const argumentForm = form.arguments[index];
      const widget = argumentForm.widget;

      if (current) validatePolicyValueConstraints(current, argumentForm, fields, functions, document);

      const allowedListItems = argumentForm.allowedListItems;
      const typedByteList = current?.mode === 'literal' && allowedListItems && current.literalType === 'list';

      if (typedByteList) {
        if (!current.itemType || !allowedListItems.includes(current.itemType))
          throw new Error('Use a list of whole-number bytes or binary data encoded as Base64.');
        if (
          current.items?.some(
            (item) =>
              item.mode === 'literal' &&
              (!POLICY_SIGNED_INTEGER.test(item.value) || BigInt(item.value) < -128n || BigInt(item.value) > 255n)
          )
        )
          throw new Error('Each byte must be a whole number from −128 to 255.');
      }

      const missingChoice =
        current?.mode === 'literal' &&
        ['effect-type', 'effect-field', 'algorithm', 'timezone'].includes(widget) &&
        !current.value.trim();

      if (missingChoice) throw new Error(`Choose ${form.arguments[index].label.toLowerCase()}.`);

      const invalidCurrency =
        current?.mode === 'literal' && widget === 'currency' && !Object.hasOwn(POLICY_CURRENCY_DIGITS, current.value);

      if (invalidCurrency) throw new Error('Choose an ISO currency with defined minor units.');

      const invalidPaymentAmount =
        current?.mode === 'literal' &&
        form.family === 'payments' &&
        form.arguments[index].type === 'decimal' &&
        !BUILDER_DECIMAL.test(current.value);

      if (invalidPaymentAmount) throw new Error('Enter an amount, such as 100.00.');

      const invalidBinding =
        widget === 'binding' &&
        (!current || !BUILDER_FIELD_NAME.test(current.value) || BUILDER_RESERVED_NAMES.has(current.value));

      if (invalidBinding) throw new Error('Give the list entry a name such as item.');

      const missingIdentities = widget === 'identities' && current?.mode === 'literal' && !current.items?.length;

      if (missingIdentities) throw new Error(`Choose ${form.arguments[index].label.toLowerCase()}.`);

      const invalidConstraints =
        widget === 'constraints' &&
        current?.mode === 'literal' &&
        (!current.value ||
          current.value
            .split('\n')
            .some((type) => !POLICY_DELEGATION_CONSTRAINTS.some((constraint) => constraint.value === type)));

      if (invalidConstraints) throw new Error('Choose at least one supported future constraint.');
      if (!current) throw new Error(`Complete ${argument.name}.`);

      validatePolicyFunctionValues(current, functions, document, fields);
    });

    if (form.family === 'payments') {
      const amountIndex = form.arguments.findIndex((argument) => argument.type === 'decimal');
      const currencyIndex = form.arguments.findIndex((argument) => argument.widget === 'currency');

      const amount = value.arguments?.[amountIndex];
      const currency = value.arguments?.[currencyIndex];

      if (amount?.mode === 'literal' && currency?.mode === 'literal') {
        const error = policyPaymentAmountError(amount.value, currency.value);

        if (error) throw new Error(error);
      }
    }

    if (document && ['effect.amount', 'effect.sum'].includes(fn.id)) {
      const effect = policyFunctionEffectTypes(fn, document).find(
        (effect) => effect.type === value.arguments?.[1]?.value
      );

      if (!effect) throw new Error('Choose an effect with a whole-number amount or property.');
      if (
        fn.id === 'effect.sum' &&
        !policyNumericEffectFields(effect).some((field) => field.name === value.arguments?.[2]?.value)
      )
        throw new Error('Choose a whole-number property to total.');
    }

    const zeroDivisor =
      ['decimal.div', 'bigint.mod'].includes(fn.id) &&
      value.arguments?.[1]?.mode === 'literal' &&
      POLICY_ZERO_DIVISOR.test(value.arguments[1].value);

    if (zeroDivisor) throw new Error('The divisor must be different from zero.');

    if (['value.slice', 'value.flatten.depth', 'lists.range'].includes(fn.id))
      for (const argument of value.arguments ?? [])
        if (argument.mode === 'literal' && POLICY_NEGATIVE_INTEGER.test(argument.value))
          throw new Error('Use a nonnegative whole number.');
    if (value.receiver) {
      if (fn.receiverType && fn.receiverType !== 'any')
        validatePolicyValueConstraints(
          value.receiver,
          { expected: fn.receiverType, allowedTypes: [fn.receiverType] },
          fields,
          functions,
          document
        );

      validatePolicyFunctionValues(value.receiver, functions, document, fields);
    }
  }

  value.entries?.forEach((entry) => validatePolicyFunctionValues(entry.value, functions, document, fields));
  value.items?.forEach((item) => validatePolicyFunctionValues(item, functions, document, fields));
}

export function validatePolicyValueConstraints(
  value: PolicyValueChoice,
  constraints: Pick<PolicyValueEdit, 'allowedTypes' | 'allowedListItems'> & { expected?: VerdictValueType },
  fields: PolicyValueField[],
  functions: VerdictFunction[],
  document?: JsonObject
): void {
  if (value.mode === 'expression') return;

  const type =
    value.mode === 'field'
      ? (fields.find((field) => field.path === value.value)?.type ?? 'any')
      : value.mode === 'function'
        ? policyFunctionResultType(value, fields, functions)
        : (value.literalType ?? (constraints.expected === 'any' ? 'string' : constraints.expected) ?? 'string');
  const incompatibleResultType =
    constraints.expected && type !== 'any' && !policyValueTypesMatch(constraints.expected, type);

  if (incompatibleResultType) throw new Error('Choose a calculation with a compatible result type.');

  const unsupportedValueType =
    constraints.allowedTypes &&
    ((type !== 'any' && !constraints.allowedTypes.includes(type)) || (type === 'any' && value.mode === 'function'));

  if (unsupportedValueType) throw new Error('Choose a supported value type.');

  if (constraints.allowedListItems && type === 'list') {
    const types = policyListItemTypes(value, fields, functions, document);

    if (types.some((item) => !constraints.allowedListItems!.includes(item)))
      throw new Error('Choose a list of whole-number bytes.');

    if (value.mode === 'literal')
      for (const item of value.items ?? [])
        validatePolicyValueConstraints(
          item.mode === 'literal' && !item.literalType ? { ...item, literalType: value.itemType } : item,
          { allowedTypes: constraints.allowedListItems },
          fields,
          functions,
          document
        );
  }
}

function policyListItemTypes(
  value: PolicyValueChoice | undefined,
  fields: PolicyValueField[],
  functions: VerdictFunction[],
  document?: JsonObject,
  depth = 0
): VerdictValueType[] {
  if (!value || depth > 5) return ['any'];
  if (value.mode === 'expression') return ['any'];
  if (value.mode === 'field') return [fields.find((field) => field.path === value.value)?.items ?? 'any'];

  if (value.mode === 'literal') {
    if (value.items)
      return [
        ...new Set(
          value.items.map((item) =>
            item.mode === 'field'
              ? (fields.find((field) => field.path === item.value)?.type ?? 'any')
              : item.mode === 'function'
                ? policyFunctionResultType(item, fields, functions)
                : item.mode === 'expression'
                  ? 'any'
                  : (item.literalType ?? value.itemType ?? 'string')
          )
        )
      ];

    return value.value ? [value.itemType ?? 'string'] : [];
  }

  const fn = functions.find((fn) => fn.id === value.functionId);

  if (!fn) return ['any'];
  if (fn.id === 'lists.range') return ['int'];
  if (fn.id === 'effect.types') return ['string'];
  if (fn.id === 'effect.of') return ['object'];
  if (fn.id === 'effect.values' && document)
    return [
      policyEffectTypes(document)
        .find((effect) => effect.type === value.arguments?.[1]?.value)
        ?.fields.find((field) => field.name === value.arguments?.[2]?.value)?.type ?? 'any'
    ];
  if (fn.id === 'lists.concat')
    return [
      ...new Set(
        (value.arguments ?? []).flatMap((argument) =>
          policyListItemTypes(argument, fields, functions, document, depth + 1)
        )
      )
    ];
  if (['lists.without', 'lists.distinct', 'dyn'].includes(fn.id))
    return policyListItemTypes(value.arguments?.[0], fields, functions, document, depth + 1);
  if (['value.slice', 'value.reverse', 'value.distinct', 'value.sort', 'value.sortBy', 'value.filter'].includes(fn.id))
    return policyListItemTypes(value.receiver, fields, functions, document, depth + 1);

  return ['any'];
}

export function renamePolicyBinding(source: string, previous: string, next: string): string {
  if (!POLICY_BINDING_NAME.test(previous) || !POLICY_BINDING_NAME.test(next)) return source;

  let output = '';
  let index = 0;
  let quote = '';
  let escaped = false;

  while (index < source.length) {
    const character = source[index];

    if (quote) {
      output += character;

      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === quote) quote = '';

      index++;

      continue;
    }
    if (character === "'" || character === '"') {
      quote = character;
      output += character;
      index++;

      continue;
    }

    const token = POLICY_BINDING_TOKEN.exec(source.slice(index))?.[0];

    if (token) {
      output += token === previous && source[index - 1] !== '.' ? next : token;
      index += token.length;
    } else {
      output += character;
      index++;
    }
  }

  return output;
}

export function policyCollectionItemFields(
  document: JsonObject,
  list: PolicyValueChoice | undefined,
  fields: PolicyValueField[],
  binding = 'item'
): PolicyValueField[] {
  if (!POLICY_BINDING_NAME.test(binding)) return [];

  const listField = fields.find((field) => list?.mode === 'field' && field.path === list.value);

  if (!listField) return [];

  const declaration = typedDeclaration(policyObject(policyObject(document.config).fields), listField.path.split('.'));

  if (declaration?.type === 'list') return itemFields(policyObject(declaration.items), binding);

  if (listField.path === 'effects') {
    const known = new Map(
      policyEffectTypes(document)
        .flatMap((effect) => effect.fields)
        .map((field) => [field.name, field])
    );

    return [
      { path: binding + '.type', label: 'Effect type', type: 'string' },
      ...[...known.values()].map((field) => ({
        path: `${binding}.${field.name}`,
        label: field.label,
        type: field.type,
        optional: true
      }))
    ];
  }

  if (listField.items && listField.items !== 'object')
    return [{ path: binding, label: 'Entry', type: listField.items }];

  if (document.type === 'bitcoin.transaction' && ['inputs', 'outputs'].includes(listField.path)) {
    const outputFields: Array<[string, VerdictValueType]> = [
      ['index', 'int'],
      ['amount', 'bigint'],
      ['address', 'string'],
      ['scriptType', 'string'],
      ['scriptPubKeyHex', 'string'],
      ['spendable', 'bool'],
      ['dataHex', 'string'],
      ['dataUtf8', 'string']
    ];
    const inputFields: Array<[string, VerdictValueType]> = [
      ['index', 'int'],
      ['prevTxId', 'string'],
      ['vout', 'int'],
      ['sequence', 'int'],
      ['finalSequence', 'bool'],
      ['rbf', 'bool'],
      ['willSign', 'bool'],
      ['hasScriptSig', 'bool'],
      ['hasWitness', 'bool'],
      ['prevout.amount', 'bigint'],
      ['prevout.address', 'string'],
      ['prevout.scriptType', 'string'],
      ['prevout.scriptPubKeyHex', 'string']
    ];

    return (listField.path === 'outputs' ? outputFields : inputFields).map(([name, type]) => ({
      path: `${binding}.${name}`,
      label: policyLabel(name),
      type
    }));
  }

  return [{ path: binding, label: 'Entry', type: listField.items ?? 'any' }];
}

function defaultFunctionArgument(
  fn: VerdictFunction,
  form: PolicyFunctionForm,
  index: number,
  document: JsonObject,
  fields: PolicyValueField[]
): PolicyValueChoice {
  const argument = fn.arguments[index];
  const argumentForm = form.arguments[index];
  const widget = argumentForm.widget;

  switch (widget) {
    case 'binding':
      return expression('item');
    case 'algorithm':
      return literal('sha-256');
    case 'timezone':
      return literal('UTC');
    case 'currency':
      return literal('USD');
    case 'effect-type':
      return literal(policyFunctionEffectTypes(fn, document)[0]?.type ?? '');
    case 'effect-field': {
      const effect = policyFunctionEffectTypes(fn, document)[0];
      const properties = fn.name === 'effect.sum' ? policyNumericEffectFields(effect) : (effect?.fields ?? []);

      return literal(properties.find((field) => field.name === 'amount')?.name ?? properties[0]?.name ?? '');
    }
    case 'identity':
      return { mode: 'field', value: policyIdentityFields(fields, argumentForm.group!)[0]?.path ?? '' };
    case 'identities':
      return { mode: 'literal', value: '', itemType: 'object', items: [] };
    case 'constraints':
      return defaultPolicyValue('list');
  }

  if (form.family === 'payments') return defaultPolicyValue(argument.type, argument.items);
  if (fn.name.startsWith('effect.') && index === 0) {
    return { mode: 'field', value: fields.find((field) => field.path === 'effects')?.path ?? '' };
  }
  if (widget === 'presence') return expression(fields.find((field) => field.path.includes('.'))?.path ?? '');
  if (fn.name === 'duration') return { mode: 'literal', value: '', literalType: 'string' };
  if (fn.name === 'timestamp' && !fields.some((field) => field.type === 'time')) {
    return { mode: 'literal', value: '', literalType: 'time' };
  }

  const preferRequestField = (index === 0 && !['currency', 'binding'].includes(widget)) || argument.name === 'now';

  if (preferRequestField) {
    const match = defaultRequestField(form.family, argumentForm, fields);

    if (match) return { mode: 'field', value: match.path };
  }

  const result = defaultPolicyValue(argumentForm.type, argument.items);

  if (argumentForm.type !== argument.type) result.literalType = argumentForm.type;
  else if (argumentForm.type === 'any' && argumentForm.allowedTypes) {
    result.literalType = argumentForm.allowedTypes.includes('string') ? 'string' : argumentForm.allowedTypes[0];
  }

  return result;
}

function defaultRequestField(
  family: string,
  argument: PolicyFunctionArgumentForm,
  fields: PolicyValueField[]
): PolicyValueField | undefined {
  const expected = argument.type;
  const eligible = fields.filter(
    (field) =>
      field.path !== 'effects' && policyFieldAllowed(field, expected, argument.allowedTypes, argument.allowedListItems)
  );

  if (expected === 'time') return eligible.find((field) => field.type === 'time');

  switch (family) {
    case 'network':
      return eligible.find((field) => POLICY_NETWORK_FIELD.test(field.path));
    case 'semver':
      return eligible.find((field) => POLICY_VERSION_FIELD.test(field.path));
    case 'decimal':
    case 'bigint':
      if (expected === 'any') {
        return (
          eligible.find((field) => field.type === family) ??
          eligible.find((field) => POLICY_NUMERIC_TYPES.has(field.type))
        );
      }
      break;
    case 'crypto':
      if (expected === 'any') {
        return (
          eligible.find((field) => field.type === 'bytes') ??
          eligible.find((field) => POLICY_PAYLOAD_FIELD.test(field.path))
        );
      }
  }

  if (expected === 'any' && !argument.allowedTypes) {
    return eligible.find((field) => !['object', 'list'].includes(field.type));
  }

  return eligible.find((field) => field.type === expected) ?? eligible[0];
}

function effectSourceType(
  source: unknown,
  config: JsonObject,
  argumentTypes: Record<string, VerdictValueType>
): VerdictValueType {
  const fieldReference = typeof source === 'string' && source.startsWith('$') && !source.startsWith('$$');

  if (fieldReference) {
    const declaration = typedDeclaration(policyObject(config.fields), source.slice(1).split('.'));

    if (typeof declaration?.type === 'string') return declaration.type as VerdictValueType;
    if (argumentTypes[source.slice(1)]) return argumentTypes[source.slice(1)];
    if (source.startsWith('$transaction.'))
      return ['value', 'gasPrice', 'gasLimit', 'nonce', 'chainId', 'maxFeePerGas', 'maxPriorityFeePerGas'].includes(
        source.slice(13)
      )
        ? 'bigint'
        : ['to', 'from', 'data', 'selector', 'type'].includes(source.slice(13))
          ? 'string'
          : 'any';

    return 'any';
  }

  return typeof source === 'number'
    ? Number.isInteger(source)
      ? 'int'
      : 'double'
    : typeof source === 'boolean'
      ? 'bool'
      : Array.isArray(source)
        ? 'list'
        : source && typeof source === 'object'
          ? 'object'
          : 'string';
}

function abiArgumentTypes(fn: JsonObject): Record<string, VerdictValueType> {
  const types = contractArgumentTypes(String(fn.signature ?? ''));

  return Object.fromEntries(
    array(fn.arguments ?? fn.argumentNames ?? fn.args).flatMap((name, index) =>
      typeof name === 'string'
        ? [
            [
              name,
              types[index]?.includes('[')
                ? 'list'
                : POLICY_ABI_INTEGER.test(types[index] ?? '')
                  ? 'bigint'
                  : types[index] === 'bool'
                    ? 'bool'
                    : 'string'
            ]
          ]
        : []
    )
  );
}

function typedDeclaration(fields: JsonObject, path: string[]): JsonObject | null {
  const declaration = policyObject(fields[path[0]]);

  return path.length === 1 ? declaration : typedDeclaration(policyObject(declaration.fields), path.slice(1));
}

function itemFields(declaration: JsonObject, path: string): PolicyValueField[] {
  if (declaration.type !== 'object')
    return [
      {
        path,
        label: 'Entry',
        type: typeof declaration.type === 'string' ? (declaration.type as VerdictValueType) : 'any'
      }
    ];

  return Object.entries(policyObject(declaration.fields)).flatMap(([name, value]) => {
    const item = policyObject(value);
    const child = `${path}.${name}`;

    return item.type === 'object'
      ? itemFields(item, child)
      : [
          {
            path: child,
            label: policyLabel(name),
            type: String(item.type ?? 'any') as VerdictValueType,
            ...(item.type === 'list'
              ? { items: String(policyObject(item.items).type ?? 'any') as VerdictValueType }
              : {}),
            optional: item.required === false || item.nullable === true
          }
        ];
  });
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function objectRows(value: unknown): JsonObject[] {
  return (Array.isArray(value) ? value : Object.values(policyObject(value))).map(policyObject);
}
