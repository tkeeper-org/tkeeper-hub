import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { h } from 'preact';
import { renderToString } from 'preact-render-to-string';

registerHooks({
  load(url, context, nextLoad) {
    if (!url.startsWith('file:') || !url.endsWith('.tsx')) return nextLoad(url, context);

    const fileName = fileURLToPath(url);
    const result = ts.transpileModule(readFileSync(fileName, 'utf8'), {
      fileName,
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2023,
        jsx: ts.JsxEmit.ReactJSX,
        jsxImportSource: 'preact'
      }
    });

    return { format: 'module', source: result.outputText, shortCircuit: true };
  }
});

const { RuntimeAccessContext } = await import('../../src/util/useAccess.ts');
const { NAVIGATION } = await import('../../src/constant/ui.ts');
const { VERDICT_AUTHORITY_TYPES } = await import('../../src/constant/verdict-catalog.ts');

export const FULL_ACCESS = {
  pages: Object.fromEntries(NAVIGATION.map((item) => [item.id, true])),
  actions: Object.fromEntries(
    [
      'identityList',
      'createKey',
      'importKey',
      'refreshKey',
      'rotateKey',
      'readPublicKey',
      'readApprovers',
      'registerApprover',
      'editApproverMetadata',
      'listInvitations',
      'readAuthorities',
      'writeAuthorities',
      'publishAuthorities',
      'readAllOperations',
      'manageIntegrations',
      'inventory',
      'expiredInventory',
      'verifyAudit',
      'sign',
      'compose',
      'verifySignature',
      'prepareApprovals',
      'promoteQuorum',
      'systemStatus',
      'systemConfig',
      'systemControls',
      'authorizationConfig',
      'auditSinks',
      'initialize',
      'unseal',
      'autoUnseal',
      'seal',
      'ping',
      'peerId',
      'rotateIntegrity',
      'fixConsistency',
      'recover'
    ].map((name) => [name, true])
  ),
  features: ['mandate'],
  authorityTypes: VERDICT_AUTHORITY_TYPES.map((type) => type.id),
  builtinAuthorities: ['arbitrary'],
  platforms: ['ED25519'],
  configurationStatus: 'CONSISTENT',
  serverTime: '2026-10-15T12:00:00Z'
};

export function render(component, props = {}, access = FULL_ACCESS) {
  return renderToString(h(RuntimeAccessContext.Provider, { value: access }, h(component, props)));
}

export function visibleText(html) {
  return html
    .replace(/<span\b[^>]*role="tooltip"[^>]*>[\s\S]*?<\/span>/g, '')
    .replace(/<select\b[\s\S]*?<\/select>/g, '')
    .replace(/<svg\b[\s\S]*?<\/svg>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
