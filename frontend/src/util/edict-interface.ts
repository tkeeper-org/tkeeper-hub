import type { EdictDeclaration, EdictDocument, EdictNode } from '../model/edict.ts';
import type { PolicyIssue } from '../model/policy.ts';
import type {
  EdictAccount,
  EdictInterfaceDraft,
  EdictMethodDraft,
  EdictWireParameter,
  EdictWireStruct
} from '../model/edict-interface.ts';
import { EDICT_IDENTIFIER } from '../constant/edict.ts';
import {
  EDICT_ABI_MODULES,
  EDICT_DISCRIMINATOR,
  EDICT_EVM_ADDRESS,
  EDICT_TRON_ADDRESS,
  EDICT_TRON_ADDRESS_ERROR
} from '../constant/edict-wire.ts';
import { child, children, terminals, unquote } from '../language/edict/parser.ts';
import { edictFieldSource, edictText } from './edict-document.ts';
import { edictRecordSource, edictRecordValues, edictValueNode, findEdictNode } from './edict-record.ts';
import { parseEdictWire, readEdictWireStruct } from './edict-wire.ts';

export function readEdictInterface(declaration?: EdictDeclaration): EdictInterfaceDraft {
  const items = declaration ? children(declaration.node, 'extensionItem') : [];
  const structs = items.flatMap((item) => {
    const node = child(item, 'structDeclaration');

    return node ? [readEdictWireStruct(node)] : [];
  });
  const methods = items.flatMap((item) => {
    const node = child(item, 'signatureDeclaration');

    return node ? [readMethod(node)] : [];
  });

  return {
    name: declaration?.name ?? '',
    address: unquote(interfaceProperties(declaration).address ?? '""'),
    methods,
    structs
  };
}

export function edictInterfaceAddressError(module: string, address: string): string {
  if (!address) return '';

  if (module === 'evm' && !EDICT_EVM_ADDRESS.test(address)) return 'Use 0x followed by 40 hexadecimal digits.';

  if (module === 'tron' && !EDICT_TRON_ADDRESS.test(address)) return EDICT_TRON_ADDRESS_ERROR;

  return '';
}

export function edictInterfaceIssues(document: EdictDocument): PolicyIssue[] {
  return document.declarations
    .filter((item) => item.kind === 'extensionDeclaration')
    .flatMap((declaration) => {
      const module = terminals(declaration.node)[3]?.text ?? '';

      if (!EDICT_ABI_MODULES.has(module)) return [];

      return children(declaration.node, 'extensionItem').flatMap((item) => {
        const property = child(item, 'property');

        if (!property || terminals(property)[0]?.text !== 'address') return [];

        const expression = child(property, 'expression');

        if (!expression) return [];

        let value: unknown;

        try {
          value = JSON.parse(expression.text);
        } catch {
          return [];
        }

        const message =
          typeof value !== 'string'
            ? 'Enter the contract address as text.'
            : value
              ? edictInterfaceAddressError(module, value)
              : 'Enter a contract address.';

        return message
          ? [
              {
                stage: 'policy',
                code: 'INVALID_POLICY',
                severity: 'error' as const,
                message,
                from: expression.from,
                to: expression.to,
                line: expression.line,
                column: expression.column
              }
            ]
          : [];
      });
    });
}

export function validEdictInterface(value: EdictInterfaceDraft, module: string): boolean {
  if (!EDICT_IDENTIFIER.test(value.name) || !value.address.trim()) return false;
  if (edictInterfaceAddressError(module, value.address)) return false;

  if (!value.methods.length || new Set(value.methods.map((method) => method.name)).size !== value.methods.length)
    return false;

  if (new Set(value.structs.map((struct) => struct.name)).size !== value.structs.length) return false;

  return (
    value.structs.every((struct) => EDICT_IDENTIFIER.test(struct.name) && validParameters(struct.fields)) &&
    value.methods.every((method) => validMethod(method, module))
  );
}

export function writeEdictInterface(
  value: EdictInterfaceDraft,
  module: string,
  declaration?: EdictDeclaration
): string {
  const address = module === 'evm' ? value.address.toLowerCase() : value.address;
  const properties = { ...interfaceProperties(declaration), address: edictText(address) };
  const fields = Object.entries(properties).map(([name, source]) => `        ${name} = ${source}`);
  const structs = value.structs.map((struct) => '        ' + structSource(struct, declaration));
  const methods = value.methods.map((method) => '        ' + methodSource(method, module));
  const body = [...fields, ...structs, ...methods].join('\n');

  return `${module === 'solana' ? 'program' : 'contract'} ${value.name}: ${module} {\n${body}\n    }`;
}

function interfaceProperties(declaration?: EdictDeclaration): Record<string, string> {
  const items = declaration ? children(declaration.node, 'extensionItem') : [];

  return Object.fromEntries(
    items.flatMap((item) => {
      const property = child(item, 'property');

      return property ? [[terminals(property)[0]?.text ?? '', child(property, 'expression')?.text ?? 'null']] : [];
    })
  );
}

function readMethod(node: EdictNode): EdictMethodDraft {
  const properties = child(node, 'recordLiteral');
  const values = edictRecordValues(properties);
  const accounts = findEdictNode(edictValueNode(values.accounts ?? '[]'), 'listLiteral');

  return {
    name: child(node, 'memberName')?.text ?? '',
    parameters: children(node, 'wireParameter').map((parameter) => ({
      name: child(parameter, 'memberName')?.text ?? '',
      type: child(parameter, 'wireType')?.text ?? ''
    })),
    returns: child(node, 'wireType')?.text ?? '',
    properties: properties?.text ?? '',
    discriminator: unquote(values.discriminator ?? '""'),
    accounts: accounts ? children(accounts, 'expression').map(readAccount) : []
  };
}

function readAccount(node: EdictNode): EdictAccount {
  const values = edictRecordValues(node);

  return {
    name: unquote(values.name ?? '""'),
    signer: values.signer === 'true',
    writable: values.writable === 'true',
    address: unquote(values.address ?? '""')
  };
}

function validParameters(parameters: EdictWireParameter[]): boolean {
  if (new Set(parameters.map((parameter) => parameter.name)).size !== parameters.length) return false;

  return parameters.every((parameter) => EDICT_IDENTIFIER.test(parameter.name) && parseEdictWire(parameter.type));
}

function validMethod(method: EdictMethodDraft, module: string): boolean {
  if (!EDICT_IDENTIFIER.test(method.name) || !validParameters(method.parameters)) return false;

  if (method.returns && !parseEdictWire(method.returns)) return false;

  return (
    module !== 'solana' ||
    (EDICT_DISCRIMINATOR.test(method.discriminator) &&
      method.accounts.every((account) => EDICT_IDENTIFIER.test(account.name)))
  );
}

function structSource(struct: EdictWireStruct, declaration?: EdictDeclaration): string {
  const original =
    declaration &&
    children(declaration.node, 'extensionItem')
      .map((item) => child(item, 'structDeclaration'))
      .find((node) => node && child(node, 'memberName')?.text === struct.name);

  if (original && JSON.stringify(readEdictWireStruct(original)) === JSON.stringify(struct)) return original.text;

  const fields = struct.fields.map((field) => '            ' + edictFieldSource(field.name, field.type));

  return `struct ${struct.name} {\n${fields.join('\n')}\n        }`;
}

function methodSource(method: EdictMethodDraft, module: string): string {
  const parameters = method.parameters.map((parameter) => edictFieldSource(parameter.name, parameter.type)).join(', ');
  const result = method.returns ? ': ' + method.returns : '';
  const properties = module === 'solana' ? solanaProperties(method) : method.properties;

  return `fn ${method.name}(${parameters})${result}${properties ? ' ' + properties : ''}`;
}

function solanaProperties(method: EdictMethodDraft): string {
  return edictRecordSource(
    {
      ...edictRecordValues(edictValueNode(method.properties || '{}')),
      discriminator: edictText(method.discriminator),
      accounts: '[' + method.accounts.map(accountSource).join(', ') + ']'
    },
    '            '
  );
}

function accountSource(account: EdictAccount): string {
  const address = account.address ? ', address = ' + edictText(account.address) : '';

  return `{name = ${edictText(account.name)}, signer = ${account.signer}, writable = ${account.writable}${address}}`;
}
