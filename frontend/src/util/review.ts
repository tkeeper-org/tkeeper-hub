import type { Json, Operation } from '../model/hub.ts';
import type { ReviewDocument } from '../model/review.ts';
import type { TransactionPreview } from '../model/transaction-preview.ts';
import { operationPayloadVisible } from './operation-privacy.ts';
import { signedRequestFile } from './signature-file.ts';

export function reviewDocuments(request?: Json, preview?: TransactionPreview | null, result?: Json): ReviewDocument[] {
  const documents: ReviewDocument[] = [];

  if (request !== undefined) documents.push({ id: 'request', label: 'Original request', value: request });

  if (preview) documents.push({ id: 'decoded', label: 'Decoded data', value: preview.details });

  if (result !== undefined && result !== null) documents.push({ id: 'response', label: 'Response', value: result });

  return documents;
}

export function operationReviewDocuments(value: Operation, preview?: TransactionPreview | null): ReviewDocument[] {
  const policyReferences: ReviewDocument[] = [];

  if (value.signingPolicies?.length) policyReferences.push({
    id: 'signing-policies', label: 'Authority references', value: value.signingPolicies.map(({ reference }) => reference)
  });

  if (value.policyBaseline) policyReferences.push({
    id: 'previous-policies', label: 'Previous authority references', value: value.policyBaseline.policies.map(({ reference }) => reference)
  });

  if (!operationPayloadVisible(value)) return policyReferences;

  const request = Object.keys(value.request).length ? value.request : undefined;
  const documents = reviewDocuments(request, preview, value.response);
  const signedRequest = signedRequestFile(value);

  if (signedRequest) {
    documents.push({
      id: 'signed-request',
      label: 'Signed request',
      value: signedRequest,
      download: { label: 'Download signed request', filename: `signed-request-${value.operationId}.json` }
    });
  }

  return [...documents, ...policyReferences];
}
