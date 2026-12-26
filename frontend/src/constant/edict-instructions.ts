export const EDICT_AUTHORING_WORKFLOW = `Use the requirements already provided in the conversation. Ask only for missing details that affect the policy: the permitted action, recipients or spenders, amount and fee limits, network, and required approvals. Do not treat the examples below as my requirements.

If a required detail is missing, ask concise questions about it before writing the policy. When the requirements are complete, write the policy directly without asking me to repeat or confirm them.

Return one complete .edict document in a single fenced edict code block. Start with language "edict-v1", followed by a blank line before the authority declaration. When editing an existing authority, preserve its ID, intent and rules unless I ask to change them. After the code, explain in my language what it allows, denies and requires, including fallback behavior. Give concrete scenarios for allowed and denied requests and any approvals. Use my actual values in the final policy.`;

export const EDICT_AUTHORING_CONTRACT = `Keep exact numbers and the intent's native units. A matching deny takes precedence. Matching require rules permit the request after every matching approval requirement is satisfied. The fallback applies only when no rule matches. Omitting the fallback means default deny. Use default require for fallback approvals. Guard optional values where they are used, and combine collection checks with the counts or totals required by my policy.

Use the supplied ABI, Borsh or XDR layouts for declared native calls; ask for a layout only when it is needed and missing. Use local wire structs inside contract/program blocks for tuples and nested records. Ordinary Edict structs do not define a native layout. Inline declarations are supported; this Hub has no installed external ABI/IDL/spec catalog.

Keep registry approver references digest-pinned. Use public keys only; never request private keys, seeds or unseal shares. Hub compiles the resulting Edict document against the selected intent's contract. When I provide compiler errors, correct the document while preserving my requirements.`;

export const EDICT_AUTHORING_INPUTS: Readonly<Record<string, string>> = {
  custom: 'Declare exactly one input named request with a record or Map<Text, T> shape.',
  'jwt.claims': 'Declare exactly one input named claims. It must declare iss, sub, aud, iat, exp and jti, and any other claim a token may contain. Claims cannot have defaults. Set issuer and maxTtlSeconds in config.',
  'x509.tbs-certificate': 'Use the built-in certificate inputs, including subject, issuer, validity and extensions. The optional validity.notBefore and validity.notAfter fields contain text timestamps.'
};
