import type { EdictDeclaration } from '../model/edict.ts';
import type { Hub } from '../model/hub.ts';
import { unquote } from '../language/edict/parser.ts';
import { edictRecordValues } from './edict-record.ts';
import { useApproverNames } from './useApproverNames.ts';

export function useEdictApproverNames(hub: Hub | undefined, declarations: EdictDeclaration[]): ReadonlyMap<string, string> {
  const approvers = declarations.filter(({ kind }) => kind === 'approverDeclaration').map(({ name, node }) => {
    const fields = edictRecordValues(node);
    const id = unquote(fields.id ?? '""');
    const reference = unquote(fields.type ?? '""') === 'reference' ? unquote(fields.ref ?? '""') : '';

    return { name, id, reference };
  });
  const names = useApproverNames(hub, approvers.map(({ reference }) => reference));

  return new Map(approvers.map(({ name, id, reference }) => [
    name, names.get(reference) ?? (reference.split('@')[0] || id || name)
  ]));
}
