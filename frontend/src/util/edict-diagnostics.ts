import {
  EDICT_NEWLINES_ONLY,
  EDICT_EXPECTED_TOKEN,
  EDICT_MISSING_NEWLINE,
  EDICT_DIAGNOSTIC_PREFIX,
  EDICT_SYNTAX_ERROR,
  EDICT_ERROR_TOKEN,
  EDICT_ADDRESS_ERROR,
  EDICT_UNKNOWN_NAME,
  EDICT_APPROVER_REFERENCE_ERROR
} from '../constant/edict-editor.ts';
import type { PolicyIssue } from '../model/policy.ts';
import type { EdictDocument } from '../model/edict.ts';
import { EDICT_APPROVER_REFERENCE } from '../constant/edict.ts';
import { EDICT_TRON_ADDRESS_ERROR } from '../constant/edict-wire.ts';
import { child, children, terminals, unquote } from '../language/edict/parser.ts';
import { edictRecordValues } from './edict-record.ts';

function tokenLabel(value: string): string {
  if (value === '<EOF>') return 'the end of the file';
  if (EDICT_NEWLINES_ONLY.test(value)) return 'the next line';

  return JSON.stringify(value.length > 40 ? value.slice(0, 40) + '…' : value);
}

export function edictSyntaxMessage(message: string, found: string): string {
  if (message.startsWith('token recognition error')) {
    if (found === "'") return 'Use double quotes for text, for example "USD".';
    if (found === '"') return 'Close this text with a double quote. Use \\" for a quote inside text.';

    return `Remove the unrecognized character ${tokenLabel(found)}.`;
  }

  const expected = EDICT_EXPECTED_TOKEN.exec(message)?.[1];

  if (expected === 'ID') return `Enter a name before ${tokenLabel(found)}.`;
  if (expected === 'STRING') return `Enter text in double quotes before ${tokenLabel(found)}.`;
  if (expected === 'NUMBER') return `Enter a number before ${tokenLabel(found)}.`;
  if (expected?.startsWith("'")) return `Add ${JSON.stringify(expected.slice(1, -1))} before ${tokenLabel(found)}.`;
  if (EDICT_MISSING_NEWLINE.test(message)) return `Start a new line before ${tokenLabel(found)}.`;

  return found === '<EOF>'
    ? 'Finish this declaration before the end of the file.'
    : `Unexpected ${tokenLabel(found)} here.`;
}

export function edictPolicyIssue(issue: PolicyIssue): PolicyIssue {
  const prefix = EDICT_DIAGNOSTIC_PREFIX.exec(issue.message);
  let message = prefix ? issue.message.slice(prefix[0].length) : issue.message;
  const raw = message;

  if (EDICT_SYNTAX_ERROR.test(message)) {
    const found = EDICT_ERROR_TOKEN.exec(message)?.[1] ?? '<EOF>';

    message = edictSyntaxMessage(message, found);
  } else if (EDICT_ADDRESS_ERROR.test(message)) {
    message = 'Enter an EVM address: 0x followed by 40 hexadecimal digits.';
  } else if (message.startsWith('TRON address requires ')) {
    message = EDICT_TRON_ADDRESS_ERROR;
  } else {
    const unknown = EDICT_UNKNOWN_NAME.exec(message);

    if (unknown)
      message =
        unknown[1] === 'function'
          ? `No function named ${JSON.stringify(unknown[2])}.`
          : `${JSON.stringify(unknown[2])} is not declared. Check the name or add its declaration.`;
  }

  return {
    ...issue,
    code: issue.code ?? prefix?.[1],
    line: issue.line ?? (prefix ? Number(prefix[2]) : undefined),
    column: issue.column ?? (prefix ? Number(prefix[3]) : undefined),
    message,
    detail: issue.detail ?? (message !== raw ? issue.message : undefined)
  };
}

export function edictPolicyIssues(issues: PolicyIssue[], document?: EdictDocument | null): PolicyIssue[] {
  const seen = new Set<string>();

  return issues
    .map(edictPolicyIssue)
    .map((issue) => {
      if (!document || !EDICT_APPROVER_REFERENCE_ERROR.test(issue.message)) return issue;

      const candidates = document.declarations.filter((item) => {
        if (item.kind !== 'approverDeclaration') return false;

        const values = edictRecordValues(item.node);

        return unquote(values.type ?? '') === 'reference' && !EDICT_APPROVER_REFERENCE.test(unquote(values.ref ?? ''));
      });
      const approver =
        candidates.find((item) => issue.from !== undefined && issue.from >= item.from && issue.from <= item.to) ??
        candidates[0];

      if (!approver) return issue;

      const field = children(child(approver.node, 'recordLiteral')!, 'recordField').find(
        (field) => unquote(terminals(field)[0]?.text ?? '') === 'ref'
      );

      return {
        ...issue,
        message: `Enter the full registry reference for approver "${approver.name}". Copy it from Approvers.`,
        from: field?.from ?? approver.from,
        to: field?.to ?? approver.to,
        line: field?.line ?? approver.line,
        column: field?.column ?? approver.column,
        target: { kind: 'approver' as const, name: approver.name }
      };
    })
    .filter((issue) => {
      const key = `${issue.severity ?? 'error'}:${issue.line ?? ''}:${issue.column ?? ''}:${issue.message}`;

      if (seen.has(key)) return false;

      seen.add(key);

      return true;
    });
}
