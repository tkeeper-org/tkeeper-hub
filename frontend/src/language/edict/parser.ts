import { OPENING_BRACKETS } from '../../constant/text.ts';
import { EDICT_IDENTIFIER, EDICT_STANDALONE_CR, EDICT_KEYWORDS, EDICT_LIMITS } from '../../constant/edict.ts';
import { CharStream, CommonTokenStream, Token } from 'antlr4';
import type { ParserRuleContext } from 'antlr4';
import EdictLexer from './generated/EdictLexer.ts';
import EdictParser from './generated/EdictParser.ts';
import type {
  EdictAnalysis,
  EdictDeclaration,
  EdictDocument,
  EdictField,
  EdictNode,
  EdictRange,
  EdictRule,
  EdictToken
} from '../../model/edict.ts';
import type { PolicyIssue } from '../../model/policy.ts';
import { edictSyntaxMessage } from '../../util/edict-diagnostics.ts';

export const child = (node: EdictNode, kind: string) => node.children.find((item) => item.kind === kind);

export const children = (node: EdictNode, kind: string) => node.children.filter((item) => item.kind === kind);

export const terminals = (node: EdictNode) => node.children.filter((item) => item.kind === 'token');

export const unquote = (text: string): string => {
  try {
    const value: unknown = JSON.parse(text);

    return typeof value === 'string' ? value : text;
  } catch {
    return text;
  }
};

export const fieldName = (text: string) => (text.startsWith('`') ? text.slice(1, -1) : text);

function range(start: Token, stop = start): EdictRange {
  return {
    from: Math.max(0, start.start),
    to: Math.max(start.start, stop.stop + 1),
    line: start.line,
    column: start.column + 1
  };
}

function node(context: ParserRuleContext, source: string): EdictNode {
  const span = range(context.start, context.stop ?? context.start);

  const items = (context.children ?? []).map((item) => {
    if ('ruleIndex' in item) return node(item as unknown as ParserRuleContext, source);

    const token = (item as unknown as { symbol: Token }).symbol;

    return { ...range(token), kind: 'token', text: token.text ?? '', children: [] };
  });

  return {
    ...span,
    kind: EdictParser.ruleNames[(context as ParserRuleContext & { ruleIndex: number }).ruleIndex],
    text: source.slice(span.from, span.to),
    children: items
  };
}

function issue(message: string, at: EdictRange, code = 'SYNTAX'): PolicyIssue {
  return {
    stage: 'syntax',
    message,
    code,
    line: at.line,
    column: at.column,
    from: at.from,
    to: Math.max(at.from + 1, at.to),
    severity: 'error'
  };
}

function layout(tokens: Token[], issues: PolicyIssue[], source: string) {
  const stack: Array<{ text: string; token: Token }> = [];

  let previous = '';

  for (const token of tokens) {
    if (token.type === EdictLexer.NL) {
      const delimiter = stack.at(-1)?.text;

      if (delimiter === '(' || delimiter === '[') {
        token.channel = Token.HIDDEN_CHANNEL;
      } else if (delimiter === 'when') {
        token.type = EdictParser.WHEN_NL;
      }

      continue;
    }

    const text = token.text ?? '';
    const openingDelimiter = OPENING_BRACKETS.has(text);

    if (openingDelimiter) {
      stack.push({ text: text === '{' && previous === 'when' ? 'when' : text, token });

      if (stack.length > EDICT_LIMITS.depth) throw new Error('The document is nested too deeply.');
    } else if ([')', ']', '}'].includes(text)) {
      const open = stack.pop()?.text;
      const matches = text === ')' ? open === '(' : text === ']' ? open === '[' : open === '{' || open === 'when';

      if (!matches) {
        issues.push(issue('This closing bracket does not match its opening bracket.', range(token)));
      }
    }

    previous = text;
  }

  if (stack.length) {
    const opening = stack.at(-1)!;

    const close = (text: string) => (text === '(' ? ')' : text === '[' ? ']' : '}');

    const lines = source.replaceAll('\r\n', '\n').replaceAll('\r', '\n').split('\n');

    issues.push({
      ...issue(
        `Add "${close(opening.text)}" to close the ${opening.text === '(' || opening.text === '[' ? 'bracket' : 'block'} opened on line ${opening.token.line}.`,
        { from: source.length, to: source.length, line: lines.length, column: lines.at(-1)!.length + 1 }
      ),
      action: {
        label: 'Close open blocks',
        from: source.length,
        to: source.length,
        insert:
          '\n' +
          [...stack]
            .reverse()
            .map((frame) => close(frame.text))
            .join('\n')
      }
    });
  }
}

function jsonName(field: EdictNode): string | undefined {
  const alias = terminals(field).find((token) => token.text.startsWith('"'));

  return alias && unquote(alias.text);
}

function fields(parent: EdictNode): EdictField[] {
  return children(parent, 'inputField').map((item) => ({
    ...item,
    name: fieldName(child(item, 'memberName')?.text ?? ''),
    type: child(item, 'typeReference')?.text ?? '',
    jsonName: jsonName(item),
    defaultSource: child(item, 'expression')?.text,
    node: item
  }));
}

function declaration(item: EdictNode): EdictDeclaration {
  const names = terminals(item).filter((token) => EDICT_IDENTIFIER.test(token.text));
  const name = item.kind === 'property' ? names[0]?.text : names[1]?.text;

  return {
    ...item,
    kind: item.kind,
    name: name ?? '',
    node: item,
    fields: fields(item),
    type: child(item, 'typeReference')?.text,
    value: child(item, 'expression')?.text ?? child(item, 'recordLiteral')?.text
  };
}

function rule(item: EdictNode, index: number): EdictRule {
  const tokens = terminals(item);
  const effect = tokens[0]?.text as EdictRule['effect'];
  const fallback = tokens[1]?.text;

  return {
    ...item,
    effect,
    label: tokens[1]?.text.startsWith('"') ? unquote(tokens[1].text) : `${effect}-${index + 1}`,
    condition: child(item, 'condition') ?? null,
    requirement: child(item, 'requirement')?.text ?? null,
    fallback: effect === 'default' ? (fallback === 'deny' ? 'deny' : 'allow') : undefined,
    node: item
  };
}

function document(root: EdictNode): EdictDocument {
  const items = children(root, 'authorityItem').flatMap((item) =>
    item.children.filter((item) => item.kind !== 'token')
  );
  const properties = items.filter((item) => item.kind === 'property').map(declaration);

  const property = (name: string) => unquote(properties.find((item) => item.name === name)?.value ?? '""');

  const policy = items.find((item) => item.kind === 'policyDeclaration') ?? null;
  const rules = policy
    ? children(policy, 'policyItem')
        .flatMap((item) =>
          item.children.filter((item) => ['decisionRule', 'requirementRule', 'defaultRule'].includes(item.kind))
        )
        .map(rule)
    : [];

  return {
    id: unquote(terminals(root).find((item) => item.text.startsWith('"'))?.text ?? '""'),
    intent: property('intent'),
    version: property('version'),
    title: property('title'),
    description: property('description'),
    node: root,
    policy,
    policyId: policy ? unquote(terminals(policy)[1]?.text ?? '""') : '',
    properties,
    declarations: items.filter((item) => !['property', 'policyDeclaration'].includes(item.kind)).map(declaration),
    rules
  };
}

function highlights(tokens: Token[], source: string): EdictToken[] {
  const result: EdictToken[] = [];
  let end = 0;

  for (const token of tokens) {
    const gap = source.slice(end, token.start);
    const comment = gap.indexOf('//');

    if (comment >= 0)
      result.push({
        from: end + comment,
        to: token.start,
        line: token.line,
        column: 1,
        text: gap.slice(comment),
        kind: 'comment'
      });

    const visibleToken = token.type !== Token.EOF && token.type !== EdictLexer.NL && token.type !== EdictParser.WHEN_NL;

    if (visibleToken) {
      const text = token.text ?? '';

      result.push({
        ...range(token),
        text,
        kind: [EdictLexer.STRING, EdictLexer.BYTES].includes(token.type)
          ? 'string'
          : token.type === EdictLexer.NUMBER
            ? 'number'
            : EDICT_KEYWORDS.has(text)
              ? 'keyword'
              : [EdictLexer.ID, EdictLexer.ESCAPED_ID].includes(token.type)
                ? 'name'
                : 'operator'
      });
    }

    end = token.stop + 1;
  }

  return result;
}

function highlightOffsets(node: EdictNode, types: Set<number>, keywords: Set<number>) {
  if (node.kind === 'typeReference' || node.kind === 'wireType') {
    for (const part of child(node, 'qualifiedName')?.children ?? []) types.add(part.from);
  } else if (node.kind === 'pdpMethod' || node.kind === 'pdpItem') {
    const keyword = node.kind === 'pdpMethod' ? terminals(node)[0] : terminals(child(node, 'property') ?? node)[0];

    if (keyword?.text === 'request' || keyword?.text === 'endpoint') keywords.add(keyword.from);
  }

  for (const item of node.children) highlightOffsets(item, types, keywords);
}

export function parseEdict(source: string): EdictAnalysis {
  const issues: PolicyIssue[] = [];
  const result: EdictAnalysis = { document: null, issues, warnings: [], tokens: [] };

  if (source.length > EDICT_LIMITS.source) {
    issues.push(
      issue('The document exceeds the 65,536 character limit.', { from: 0, to: 1, line: 1, column: 1 }, 'LIMIT')
    );

    return result;
  }

  try {
    const normalized = source.replace(EDICT_STANDALONE_CR, '\n');

    const lexer = new EdictLexer(new CharStream(normalized));

    const listener = {
      syntaxError: (_recognizer: unknown, symbol: unknown, line: number, column: number, message: string) => {
        const token = symbol && typeof symbol === 'object' ? (symbol as Token) : null;

        if (issues.length >= EDICT_LIMITS.diagnostics) throw new Error('Too many syntax errors.');

        const from =
          token?.start ??
          normalized
            .split('\n')
            .slice(0, line - 1)
            .reduce((sum, item) => sum + item.length + 1, 0) + column;

        if (token?.type === Token.EOF && issues.some((issue) => issue.action?.label === 'Close open blocks')) return;

        issues.push({
          ...issue(edictSyntaxMessage(message, token?.text ?? source[from] ?? '<EOF>'), {
            from,
            to: token ? token.stop + 1 : from + 1,
            line,
            column: column + 1
          }),
          detail: message
        });
      }
    };

    lexer.removeErrorListeners();
    lexer.addErrorListener(listener);

    const stream = new CommonTokenStream(lexer);

    stream.fill();

    const tokens = stream.tokens as Token[];

    if (tokens.length > EDICT_LIMITS.tokens) throw new Error('The document exceeds the 8,192 token limit.');

    layout(
      tokens.filter((token) => token.type !== Token.EOF),
      issues,
      source
    );

    result.tokens = highlights(tokens, source);
    (stream as unknown as { seek: (index: number) => void }).seek(0);

    const parser = new EdictParser(stream);

    parser.removeErrorListeners();
    parser.addErrorListener(listener);

    const root = node(parser.document(), source);

    const types = new Set<number>();
    const keywords = new Set<number>();

    highlightOffsets(root, types, keywords);

    for (const token of result.tokens) {
      if (keywords.has(token.from)) token.kind = 'keyword';
      else if (token.kind === 'name' && types.has(token.from)) token.kind = 'type';
    }

    result.document = document(root);

    const version = child(result.document.node, 'languageDeclaration');

    if (version && terminals(version)[1]?.text !== '"edict-v1"')
      issues.push(issue('Use language "edict-v1".', version, 'INVALID_POLICY'));
  } catch (failure) {
    if (!issues.length)
      issues.push(
        issue(failure instanceof Error ? failure.message : 'Could not read this policy.', {
          from: 0,
          to: 1,
          line: 1,
          column: 1
        })
      );
  }

  return result;
}
