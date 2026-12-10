// Describe a Document's call (docs/specs/007-editor/describe-a-document.md; blueprint "The editor"): `POST
// /api/document-drafts`, one step a request (the outline, one row again, one page). A refusal the api names throws a
// PageDraftRefusal in its fixed words, as Describe a Page's does (page-drafts.ts); anything else throws as a failure
// the dialog words itself. Aborted with its signal when the dialog cancels.
import {
  DOCUMENT_DRAFTS_PATH,
  type DocumentDraftRequest,
  type DocumentDraftResponse,
} from '@livedocuments/api-schema';
import { API_BASE, apiFetch, apiHeaders, expectOk } from './core';
import { refusalOf } from './page-drafts';

/** Asks for one step as `accountId` (their account's token rides apiHeaders). */
export async function draftDocumentStep(
  accountId: string,
  request: DocumentDraftRequest,
  signal: AbortSignal,
): Promise<DocumentDraftResponse> {
  const res = await apiFetch(`${API_BASE}/${DOCUMENT_DRAFTS_PATH}`, {
    method: 'POST',
    headers: await apiHeaders(accountId, { body: true }),
    body: JSON.stringify(request),
    signal,
  });
  if (!res.ok) {
    const refusal = await refusalOf(res);
    if (refusal) throw refusal;
  }
  return expectOk<DocumentDraftResponse>(res, 'describe a document');
}
