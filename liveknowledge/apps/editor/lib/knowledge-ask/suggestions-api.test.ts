// A suggested edit's Accept and Dismiss (docs/specs/030-knowledgebase/insights.md "A suggestion's row", Work Tracker
// 2022): a refusal is one request, never sent again by itself, and its words and staleness are read from it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@liveworkspace/workbench/lib/api/api-error';
import {
  apiAcceptKnowledgeSuggestion,
  apiDismissKnowledgeSuggestion,
  overviewFailureText,
  suggestionRefusal,
} from './suggestions-api';

const WHO = { ownerId: 'owner-1', shareCode: null };

/** Fetch answering `status` with `code` to the suggestion routes; their calls are counted. */
function answer(status: number, code?: string) {
  const sent: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url.includes('/suggestions/')) {
        sent.push(`${init?.method} ${url.slice(url.indexOf('/documents/'))}`);
        return Promise.resolve(
          status === 204
            ? new Response(null, { status })
            : Response.json(code ? { error: code } : { tab: { id: 't1', rev: 2 } }, { status }),
        );
      }
      // Anything else (the index's grant): refused, so the request goes as it is.
      return Promise.resolve(new Response(null, { status: 404 }));
    }),
  );
  return sent;
}

describe('a refused Accept', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    [409, 'suggestion_stale'],
    [403, 'forbidden'],
    [400, 'bad_request'],
    [429, 'rate_limited'],
  ])('a %i %s is one request, never sent again', async (status, code) => {
    const sent = answer(status, code);
    const refused = await apiAcceptKnowledgeSuggestion(WHO, 'd1', 's 1').catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(ApiError);
    expect((refused as ApiError).code).toBe(code);
    expect(sent).toEqual(['POST /documents/d1/suggestions/s%201/accept']);
  });

  it('a dismiss is one request too', async () => {
    const sent = answer(204);
    await apiDismissKnowledgeSuggestion(WHO, 'd1', 's1');
    expect(sent).toEqual(['POST /documents/d1/suggestions/s1/dismiss']);
  });
});

describe('suggestionRefusal', () => {
  it('a stale suggestion: the page-has-changed words, and stale', () => {
    expect(
      suggestionRefusal(
        new ApiError('accept suggestion', 409, 'suggestion_stale'),
        'accept-suggestion',
      ),
    ).toEqual({
      text: 'The page has changed since this was suggested, so it no longer fits. Open the page to make the change by hand, or dismiss it.',
      stale: true,
    });
  });

  it('on the page: a stale one asks for the change by hand there; anything else is worded as in Insights', () => {
    expect(
      suggestionRefusal(
        new ApiError('accept suggestion', 409, 'suggestion_stale'),
        'accept-suggestion',
        '“Start Here”',
        'page',
      ),
    ).toEqual({
      text: 'The page has changed since this was suggested, so it no longer fits. Change the page by hand, or dismiss it.',
      stale: true,
    });
    expect(
      suggestionRefusal(
        new ApiError('accept', 403, 'forbidden'),
        'accept-suggestion',
        null,
        'page',
      ),
    ).toEqual({ text: 'Only an Editor can do this.', stale: false });
  });

  it('anything else: its own words, the page named, and not stale', () => {
    expect(
      suggestionRefusal(new ApiError('accept', 403, 'forbidden'), 'accept-suggestion'),
    ).toEqual({
      text: 'Only an Editor can do this.',
      stale: false,
    });
    expect(suggestionRefusal(new Error('offline'), 'dismiss-suggestion', '“Start Here”')).toEqual({
      text: 'The edit to “Start Here” could not be dismissed. Try again.',
      stale: false,
    });
    expect(overviewFailureText(new ApiError('accept', 409, 'tab_busy'), 'accept-suggestion')).toBe(
      'The page was being saved. Try again.',
    );
  });
});
