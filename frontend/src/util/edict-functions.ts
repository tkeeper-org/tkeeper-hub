import catalog from '../constant/edict-functions.json' with { type: 'json' };
import { EDICT_FUNCTIONS, EDICT_METHODS } from '../constant/edict.ts';
import { EDICT_FUNCTION_HELP, EDICT_FUNCTION_MODULES } from '../constant/edict-functions.ts';
import type { EdictDocument, EdictFunction, EdictFunctionReference } from '../model/edict.ts';
import { edictType, edictTypeName } from './edict-types.ts';
import { child, children, terminals } from '../language/edict/parser.ts';

export function edictFunctionModules(features: string[]): string[] {
  return Object.entries(EDICT_FUNCTION_MODULES)
    .filter(([, module]) => !module.feature || features.includes(module.feature))
    .map(([id]) => id);
}

export function edictFunctions(intent: string, modules?: string[]): EdictFunctionReference[] {
  const core: EdictFunctionReference[] = EDICT_FUNCTIONS.map((fn) => ({
    ...fn,
    label: fn.name,
    signature: `${fn.name}(${fn.parameters.join(', ')}): ${fn.result}`,
    parameters: fn.parameters.map((kind) => ({ kind })),
    result: { kind: fn.result },
    module: 'core',
    constant: true
  }));
  const provided = (catalog as EdictFunction[])
    .filter((fn) => {
      const module = EDICT_FUNCTION_MODULES[fn.module as keyof typeof EDICT_FUNCTION_MODULES];

      return (
        module &&
        (!modules || modules.includes(fn.module)) &&
        (!module.intents.length || module.intents.includes(intent))
      );
    })
    .map((fn) => {
      const label = fn.receiver ? `${edictTypeName(fn.receiver)}.${fn.name}` : fn.name;
      const [insert, detail] = EDICT_FUNCTION_HELP[label] ?? [`${fn.name}()`, ''];

      return {
        ...fn,
        label,
        signature: `${label}(${fn.parameters.map(edictTypeName).join(', ')}): ${edictTypeName(fn.result)}`,
        insert,
        detail
      };
    });

  return [...core, ...provided];
}

export function edictDocumentFunctions(document: EdictDocument): EdictFunctionReference[] {
  const helpers = document.declarations
    .filter((item) => item.kind === 'functionDeclaration')
    .map((fn) => {
      const parameters = children(fn.node, 'parameter');
      const names = parameters.map((item) => terminals(item)[0]?.text ?? 'value');
      const result = edictType(fn.type ?? '', document);
      const types = parameters.map((item) => edictType(child(item, 'typeReference')?.text ?? '', document));

      return {
        module: 'document',
        name: fn.name,
        label: fn.name,
        parameters: types,
        result,
        constant: false,
        signature: `${fn.name}(${types.map((type, index) => `${names[index]}: ${edictTypeName(type)}`).join(', ')}): ${edictTypeName(result)}`,
        insert: `${fn.name}(${names.join(', ')})`,
        detail: 'Declared in this policy.'
      };
    });

  return [...helpers, ...edictPdpFunctions(document)];
}

export function edictPdpFunctions(document: EdictDocument): EdictFunctionReference[] {
  return document.declarations.filter((item) => item.kind === 'pdpDeclaration').flatMap((pdp) =>
    children(pdp.node, 'pdpItem').flatMap((item) => {
      const request = child(item, 'pdpMethod');

      if (!request) return [];

      const name = `${pdp.name}.${terminals(request)[1]?.text ?? ''}`;
      const parameters = children(request, 'pdpParameter');
      const names = parameters.map((parameter) => child(parameter, 'memberName')?.text ?? 'value');
      const annotations = parameters.map((parameter) => child(parameter, 'typeReference')?.text ?? '');

      return [{
        module: 'document',
        name,
        label: name,
        parameters: annotations.map((annotation) => edictType(annotation, document)),
        result: { kind: 'Boolean' },
        constant: false,
        signature: `${name}(${annotations.map((type, index) => `${names[index]}: ${type}`).join(', ')}): Boolean`,
        insert: `${name}(${names.join(', ')})`,
        detail: 'Request a decision from an external policy service.'
      }];
    })
  );
}

export function edictCollectionFunctions(): EdictFunctionReference[] {
  return Object.entries(EDICT_METHODS).flatMap(([receiver, methods]) =>
    methods.map(([name, insert, result, detail]) => ({
      module: 'core',
      name,
      label: `${receiver}.${name}`,
      receiver: { kind: receiver },
      parameters: [],
      result: { kind: result },
      constant: true,
      signature:
        receiver === 'List' && name === 'count'
          ? 'List.count([item -> condition]): Integer'
          : name === 'sum'
            ? 'List.sum([item -> number]): Integer or Number'
            : `${receiver}.${insert}: ${result}`,
      insert: `${receiver === 'List' ? 'items' : 'values'}.${insert}`,
      detail
    }))
  );
}
