import { POLICY_TRAILING_SLASH, POLICY_ROOTS } from '../../../../src/constant/policy.ts';
import { validateValue } from '../../../../src/util/schema.ts';
import { EDICT_TEMPLATES } from '../../../../src/constant/edict-templates.ts';
import nativeTypes from '../../../../src/constant/edict-native-types.json' with { type: 'json' };
import { analyzeEdict } from '../../../../src/util/edict-language.ts';
import { edictSymbols } from '../../../../src/util/edict-types.ts';
import { edictJsonSchema } from '../../../../src/util/edict-schema.ts';
import { evaluatePublishedEdictExample } from '../util/edict-example.ts';
import { edictRecordValues } from '../../../../src/util/edict-record.ts';
import { unquote } from '../../../../src/language/edict/parser.ts';
import { EDICT_HELP_DOCUMENTATION } from '../../../../src/constant/edict-help.ts';
import { ApiError } from '../../../../src/exception/ApiError.ts';
import type { EdictType } from '../../../../src/model/edict.ts';
import type { Json, JsonObject } from '../../../../src/model/hub.ts';
import type { PolicyCatalogState, PolicyDraft, PolicyFormat, PolicySource, PolicyVersion } from '../../../../src/model/policy.ts';
import type { PolicyPreview } from '../../../../src/model/policy-preview.ts';
import { object, parseJson, text } from '../../../../src/util/json.ts';
import { NATIVE_ARTIFACT_SCHEMAS } from '../constant/native-command-schema.ts';
import { lintPolicySource, policyIdentity } from '../../../../src/util/policy.ts';
import { parsePolicyDocument, policyObject } from '../../../../src/util/policy-document.ts';
import { readPolicyBuilder } from '../../../../src/util/policy-builder.ts';
import { previewPolicy } from '../../../../src/util/policy-preview.ts';
import { customCommandFields } from '../../../../src/util/custom-command-schema.ts';

export class ExamplePolicies {
  private readonly drafts = new Map<string, PolicyDraft>();
  private readonly versions: PolicyVersion[] = [];
  private readonly sources = new Map<string, PolicySource>();

  constructor() {
    const sources = EDICT_TEMPLATES.map((template) => template.source);

    for (const [index, source] of sources.entries()) {
      const identity = policyIdentity(source, 'EDICT');
      const draft: PolicyDraft = {
        ...identity,
        source,
        format: 'EDICT',
        revision: 1,
        updatedAt: new Date(Date.now() - index * 3_600_000).toISOString(),
        updatedByIssuer: 'demo',
        updatedBySubject: 'alex.morgan'
      };

      this.drafts.set(draft.id, draft);
      this.release(draft, (index + 1).toString(16).repeat(64));
    }
  }

  commandSchema(id: string, reference: string): JsonObject {
    const release = this.versions.find((row) => row.id === id && row.oci === reference);
    const source = release ? this.sources.get(release.releaseId) : undefined;
    const type = id === 'arbitrary' ? 'arbitrary' : release?.type;

    if (!type || !NATIVE_ARTIFACT_SCHEMAS[type])
      throw new ApiError(
        'The command fields for this published authority are unavailable.',
        404,
        'AUTHORITY_SCHEMA_UNAVAILABLE'
      );

    const schema: JsonObject = {
      type: 'object',
      additionalProperties: false,
      required: ['type', 'authorityId', 'artifact'],
      properties: {
        type: { const: type },
        authorityId: { const: id },
        artifact: structuredClone(NATIVE_ARTIFACT_SCHEMAS[type])
      }
    };

    if (!source || type !== 'custom') return schema;

    if (source.format === 'EDICT') {
      const document = analyzeEdict(source.source).document;
      const request = document && edictSymbols(document).find((symbol) => symbol.name === 'request');

      if (!request) throw new ApiError('The request schema is incomplete.', 422, 'INVALID_POLICY');

      object(object(object(schema.properties).artifact).properties).typed = edictJsonSchema(request.type);

      return schema;
    }

    const fields = policyObject(
      policyObject(parsePolicyDocument(source.source, source.format).document?.config).fields
    );
    const artifact = object(object(schema.properties).artifact);

    object(artifact.properties).typed = customCommandFields(fields);

    return schema;
  }

  previewCommand(id: string, reference: string, command: JsonObject): PolicyPreview | null {
    const edictSource = this.publishedSource(id, reference);

    if (edictSource?.format === 'EDICT') {
      const document = analyzeEdict(edictSource.source).document;

      if (!document || document.intent !== 'custom') return null;
      if (command.type !== 'custom' || command.authorityId !== id)
        throw new ApiError('The request must match the selected authority.', 422, 'INVALID_COMMAND');

      const values = object(object(command.artifact).typed);

      try {
        validateValue(
          object(object(object(this.commandSchema(id, reference).properties).artifact).properties).typed as JsonObject,
          values
        );
      } catch (failure) {
        throw new ApiError(
          failure instanceof Error ? failure.message : 'Review the request fields.',
          422,
          'INVALID_COMMAND'
        );
      }

      const fields = edictSymbols(document).find((symbol) => symbol.name === 'request')?.type.fields ?? {};
      const prepared = { ...values };

      for (const [name, field] of Object.entries(fields))
        if (!(name in prepared) && field.defaultSource !== undefined) {
          try {
            prepared[name] = parseJson(field.defaultSource);
          } catch {
            return null;
          }
        }

      return evaluatePublishedEdictExample(document, prepared);
    }

    const document = this.publishedDocument(id, reference);

    if (!document) return null;

    const { model } = readPolicyBuilder(document);

    if (!model) return null;
    if (command.type !== 'custom' || command.authorityId !== id)
      throw new ApiError(
        'The request type and authority must match the selected signing policy.',
        422,
        'INVALID_COMMAND'
      );

    const artifact = policyObject(command.artifact);

    if (!artifact.typed || typeof artifact.typed !== 'object')
      throw new ApiError('Complete the request inputs before signing.', 422, 'INVALID_COMMAND');
    if (Array.isArray(artifact.typed))
      throw new ApiError('Complete the request inputs before signing.', 422, 'INVALID_COMMAND');

    const typed = policyObject(artifact.typed);

    if (Object.keys(typed).some((name) => !model.fields.some((field) => field.name === name)))
      throw new ApiError('The request contains inputs that are not defined by this authority.', 422, 'INVALID_COMMAND');

    const values: Record<string, string> = Object.create(null);

    for (const field of model.fields) {
      const value = typed[field.name];

      if (value === undefined) continue;

      const valid =
        field.type === 'bool'
          ? typeof value === 'boolean'
          : field.type === 'int'
            ? typeof value === 'number' && Number.isSafeInteger(value)
            : typeof value === 'string';

      if (!valid)
        throw new ApiError(
          `Use the expected value type for ${field.name}. Exact amounts and large integers are text.`,
          422,
          'INVALID_COMMAND'
        );

      values[field.name] = String(value);
    }

    try {
      return previewPolicy(model, values);
    } catch (failure) {
      throw new ApiError(
        failure instanceof Error ? failure.message : 'Review the request inputs.',
        422,
        'INVALID_COMMAND'
      );
    }
  }

  previewRequirements(id: string, reference: string, preview: PolicyPreview): Json[] {
    const source = this.publishedSource(id, reference);

    if (source?.format === 'EDICT') {
      const document = analyzeEdict(source.source).document;
      const aliases = Object.fromEntries(
        (document?.declarations ?? [])
          .filter((item) => item.kind === 'approverDeclaration')
          .map((item) => [
            item.name,
            Object.fromEntries(
              Object.entries(edictRecordValues(item.node)).map(([name, value]) => [name, unquote(value)])
            )
          ])
      );

      return preview.groups.map((group) => ({
        threshold: group.threshold,
        keys: group.approvers.map((alias) => aliases[alias]),
        source: 'AUTHORITY',
        authorityId: id,
        policyId: document?.policyId ?? id,
        ruleId: group.rule
      }));
    }

    const document = this.publishedDocument(id, reference);
    const policy = policyObject(document?.policy);
    const aliases = policyObject(policy.approvers);

    return preview.groups.map((group) => ({
      threshold: group.threshold,
      keys: group.approvers.map((alias) => aliases[alias]),
      source: 'AUTHORITY',
      authorityId: id,
      policyId: policy.id ?? id,
      ruleId: group.rule
    }));
  }

  private publishedSource(id: string, reference: string): PolicySource | undefined {
    const version = this.versions.find((row) => row.id === id && row.oci === reference);

    return version ? this.sources.get(version.releaseId) : undefined;
  }

  private publishedDocument(id: string, reference: string): JsonObject | null {
    const release = this.versions.find((row) => row.id === id && row.oci === reference);
    const source = release ? this.sources.get(release.releaseId) : undefined;

    return source ? parsePolicyDocument(source.source, source.format).document : null;
  }

  resolveAuthority(reference: string): JsonObject {
    if (reference === 'arbitrary') return { id: reference };

    const version = this.versions.find((row) => row.oci === reference);

    if (!version) throw new ApiError('Authority not found.', 404, 'AUTHORITY_NOT_FOUND');

    return { id: version.id, oci: reference, version: version.version };
  }

  requiresApprovals(id: string, reference: string): boolean {
    const release = this.versions.find((row) => row.id === id && row.oci === reference);
    const source = release ? this.sources.get(release.releaseId) : undefined;

    if (!source) return false;
    if (source.format === 'EDICT')
      return analyzeEdict(source.source).document?.rules.some((rule) => rule.requirement != null) ?? false;

    const policy = policyObject(parsePolicyDocument(source.source, source.format).document?.policy);

    return (
      policy.fallbackApprovals != null ||
      (Array.isArray(policy.allow) && policy.allow.some((rule) => policyObject(rule).approvals != null))
    );
  }

  async request(url: URL, method: string, body: Json): Promise<Json> {
    const path = url.pathname.slice('/v1/policies'.length).replace(POLICY_TRAILING_SLASH, '');
    const id = url.searchParams.get('id') ?? '';
    const request = body === null ? {} : object(body);

    if (path === '/capabilities')
      return {
        engineVersion: 'edict-v1',
        read: true,
        write: true,
        publish: true,
        registryConfigured: true,
        registryUrl: 'https://registry.example',
        repository: 'tkeeper/authorities',
        authorityTypes: Object.keys(nativeTypes),
        maxSourceBytes: 1024 * 1024
      };
    if (path === '/help')
      return {
        engineVersion: 'edict-v1',
        documentation: EDICT_HELP_DOCUMENTATION,
        rootVariables: Object.fromEntries(
          Object.entries(nativeTypes).map(([type, fields]) => [type, Object.keys(fields)])
        ),
        inputTypes: nativeTypes
      };
    if (path === '/templates') return EDICT_TEMPLATES as unknown as Json;
    if (path.startsWith('/templates/'))
      return this.found(EDICT_TEMPLATES.find((row) => row.id === path.split('/')[2])) as unknown as Json;
    if (!path) return this.catalog(url.searchParams.get('state'));
    if (path === '/validate') return this.validate(request);
    if (path === '/draft' && method === 'GET') return this.found(this.drafts.get(id)) as unknown as Json;
    if (path === '/draft' && method === 'PUT') return this.save(request, id) as unknown as Json;
    if (path === '/versions')
      return { items: this.versions.filter((row) => row.id === id) as unknown as Json, nextCursor: null };

    if (path === '/publish' && method === 'POST') {
      const draft = this.found(this.drafts.get(id));

      if (draft.revision !== request.revision) this.conflict();

      const previous = this.versions.find((row) => row.id === id && row.version === draft.version);

      if (previous) {
        if (this.sources.get(previous.releaseId)?.source !== draft.source)
          throw new ApiError(
            'This version is already published. Choose a new version before publishing changes.',
            409,
            'VERSION_CONFLICT'
          );

        return previous as unknown as Json;
      }

      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(draft.source));

      const digest = [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

      return this.release(draft, digest) as unknown as Json;
    }
    if (path.startsWith('/versions/') && method === 'GET') {
      const version = this.found(this.versions.find((row) => row.releaseId === path.split('/')[2]));

      if (path.endsWith('/source')) return this.found(this.sources.get(version.releaseId)) as unknown as Json;

      return version as unknown as Json;
    }

    if (path === '/registry/tags')
      return { items: this.versions.map((row) => `hub-${row.releaseId}`), nextCursor: null };

    if (path === '/registry/policy') {
      const reference = url.searchParams.get('tag');
      const version = this.found(this.versions.find((row) => `hub-${row.releaseId}` === reference || row.digest === reference));

      return {
        digest: version.digest,
        oci: version.oci,
        source: this.found(this.sources.get(version.releaseId)) as unknown as Json
      };
    }
    if (path === '/import' && method === 'POST') {
      const version = this.found(this.versions.find((row) => row.digest === request.digest));

      return this.save(
        { ...this.found(this.sources.get(version.releaseId)), revision: request.revision },
        version.id
      ) as unknown as Json;
    }

    throw new ApiError('This policy could not be found.', 404, 'NOT_FOUND');
  }

  private catalog(filter: string | null): Json {
    if (filter !== null && filter !== 'DRAFT' && filter !== 'PUBLISHED')
      throw new ApiError('Choose a valid authority status.', 400, 'INVALID_REQUEST');

    const items = [...this.drafts.values()].map(({ id, type, version, revision, updatedAt, source, format }) => {
      const release = this.versions.find((row) => row.id === id && row.version === version);
      const published = release && this.sources.get(release.releaseId);
      const state: PolicyCatalogState = published?.source === source && published.format === format ? 'PUBLISHED' : 'DRAFT';

      return { id, type, version, revision, updatedAt, state };
    });

    return { items: filter ? items.filter((item) => item.state === filter) : items, nextCursor: null };
  }

  private validate(request: JsonObject): JsonObject {
    const source = text(request.source, '');
    const format: PolicyFormat = request.format === 'EDICT' ? 'EDICT' : request.format === 'JSON' ? 'JSON' : 'YAML';

    if (format === 'EDICT') {
      const analysis = analyzeEdict(source);
      const document = analysis.document;
      const types = document
        ? Object.fromEntries(
            edictSymbols(
              document,
              (nativeTypes as unknown as Record<string, Record<string, EdictType>>)[document.intent]
            ).map((symbol) => [symbol.name, symbol.type])
          )
        : {};

      return {
        valid: analysis.issues.length === 0,
        engineVersion: 'edict-v1',
        authority: document ? { id: document.id, type: document.intent, version: document.version } : null,
        rootVariables: Object.keys(types),
        inputTypes: types as unknown as Json,
        errors: analysis.issues as unknown as Json,
        warnings: ['The demo checks policy structure. Saving against Hub also runs the Edict compiler.']
      };
    }

    const errors = lintPolicySource(source, format);
    const identity = policyIdentity(source, format);
    const authority = parsePolicyDocument(source, format).document;
    const roots =
      identity.type === 'custom'
        ? Object.keys(policyObject(policyObject(authority?.config).fields))
        : (POLICY_ROOTS[identity.type] ?? []);

    return {
      valid: errors.length === 0,
      engineVersion: 'Legacy demo',
      authority: errors.length ? null : authority,
      rootVariables: roots,
      errors: errors as unknown as Json,
      warnings: ['Configuration and CEL expressions require complete validation before production use.']
    };
  }

  private save(request: JsonObject, id: string): PolicyDraft {
    const validation = this.validate(request);

    if (!validation.valid)
      throw new ApiError(
        'Correct the highlighted policy issues before saving.',
        422,
        'INVALID_POLICY',
        false,
        validation
      );

    const identity = policyIdentity(
      text(request.source, ''),
      request.format === 'EDICT' ? 'EDICT' : request.format === 'JSON' ? 'JSON' : 'YAML'
    );

    if (identity.id !== id) throw new ApiError('The document ID must match this policy.', 400, 'ID_MISMATCH');

    if ((this.drafts.get(id)?.revision ?? 0) !== request.revision) this.conflict();

    const draft: PolicyDraft = {
      ...identity,
      source: text(request.source, ''),
      format: request.format === 'EDICT' ? 'EDICT' : request.format === 'JSON' ? 'JSON' : 'YAML',
      revision: Number(request.revision) + 1,
      updatedAt: new Date().toISOString(),
      updatedByIssuer: 'demo',
      updatedBySubject: 'alex.morgan'
    };

    this.drafts.set(id, draft);

    return draft;
  }

  private release(draft: PolicyDraft, digest: string): PolicyVersion {
    const publishedAt = new Date().toISOString();
    const version: PolicyVersion = {
      releaseId: crypto.randomUUID(),
      id: draft.id,
      type: draft.type,
      version: draft.version,
      format: draft.format,
      sourceDigest: `sha256:${digest}`,
      registryUrl: 'https://registry.example',
      repository: 'tkeeper/authorities',
      digest: `sha256:${digest}`,
      state: 'PUBLISHED',
      createdAt: publishedAt,
      publishedAt,
      createdByIssuer: 'demo',
      createdBySubject: 'alex.morgan',
      oci: `oci://registry.example/tkeeper/authorities@sha256:${digest}`
    };

    this.versions.unshift(version);
    this.sources.set(version.releaseId, { source: draft.source, format: draft.format });

    return version;
  }

  private found<T>(value: T | undefined): T {
    if (value === undefined) throw new ApiError('This policy could not be found.', 404, 'NOT_FOUND');

    return value;
  }

  private conflict(): never {
    throw new ApiError('The draft changed. Load the latest revision before saving.', 409, 'REVISION_CONFLICT');
  }
}
