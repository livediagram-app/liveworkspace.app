import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DocumentDraftRequest } from '@livedocuments/api-schema';
import { draftDocumentStep } from './document-drafts';
import { PageDraftRefusal } from './page-drafts';
import { apiBeforeAiEdit } from './versions';

vi.mock('../guest-token', () => ({
  readGuestToken: () => ({ token: 'guest-jwt', id: 'guest_1', expiresAt: 1 }),
}));

// Describe a Document's calls (docs/specs/007-editor/describe-a-document.md; blueprint "The editor"): one step posted
// and its answer, the api's refusals thrown in its words, anything else a failure; the Before an AI edit version.
const request: DocumentDraftRequest = {
  step: 'outline',
  prompt: 'A pitch',
  pages: null,
  documentId: 'doc_1',
  tabId: 't1',
  kind: 'slide',
};
const answer = (status: number, body: unknown) => {
  const seen: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      seen.push({ url: String(url), init });
      return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });
    }),
  );
  return seen;
};
afterEach(() => vi.unstubAllGlobals());

describe('draftDocumentStep', () => {
  it('posts the step and answers it', async () => {
    const outline = { title: 'T', summary: '', style: 'strategy', rows: [] };
    const seen = answer(200, { outline, provider: 'built-in', model: 'm' });
    const out = await draftDocumentStep('guest_1', request, new AbortController().signal);
    expect(out).toEqual({ outline, provider: 'built-in', model: 'm' });
    expect(seen[0]!.url).toMatch(/\/api\/document-drafts$/);
    expect(seen[0]!.init!.method).toBe('POST');
    expect(JSON.parse(seen[0]!.init!.body as string)).toEqual(request);
  });

  it('throws the api’s refusal in its words, and anything else as a failure', async () => {
    answer(429, { error: 'page_draft_built_in_limit', message: 'Used up for today.' });
    const refused = await draftDocumentStep('guest_1', request, new AbortController().signal).catch(
      (e: unknown) => e,
    );
    expect(refused).toBeInstanceOf(PageDraftRefusal);
    expect(refused).toMatchObject({
      code: 'page_draft_built_in_limit',
      message: 'Used up for today.',
    });
    answer(500, 'oops');
    const failed = await draftDocumentStep('guest_1', request, new AbortController().signal).catch(
      (e: unknown) => e,
    );
    expect(failed).toBeInstanceOf(Error);
    expect(failed).not.toBeInstanceOf(PageDraftRefusal);
  });
});

describe('apiBeforeAiEdit', () => {
  it('asks for the version on the tab and says whether one was kept', async () => {
    const seen = answer(200, { kept: true });
    expect(await apiBeforeAiEdit({ ownerId: 'guest_1', shareCode: null }, 'doc_1', 't1')).toBe(
      true,
    );
    expect(seen[0]!.url).toMatch(/\/documents\/doc_1\/tabs\/t1\/versions\/before-ai$/);
    expect(seen[0]!.init!.method).toBe('POST');
  });
});
