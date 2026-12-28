// @vitest-environment jsdom

// The page's own suggestion card (docs/specs/030-knowledgebase/insights.md "On the page", Work Tracker 2022): a
// stale accept is one request, said on the card where the press was, which then leaves Dismiss; any other refusal
// keeps Accept. The review bar, with no card open, says it in a toast.
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KnowledgeSuggestion } from '@liveknowledge/api-schema';
import { ApiError } from '@liveworkspace/workbench/lib/api/api-error';

const SUGGESTION: KnowledgeSuggestion = {
  id: 's1',
  tab: 'p1',
  title: 'Release Process',
  agent: 'Docs Agent',
  reason: 'Say how to sign commits.',
  summary: 'Say how to sign commits.',
  kind: 'replace',
  before: 'Commit with one line.',
  after: 'Commit with one signed line.',
  createdAt: Date.now() - 60_000,
};

const store = vi.hoisted(() => ({
  healthOf: vi.fn(),
  subscribe: () => () => {},
  version: () => 0,
  load: vi.fn(() => Promise.resolve()),
  dropSuggestion: vi.fn(),
}));
vi.mock('@/lib/knowledge/page-knowledge-store', () => ({ pageKnowledgeStore: store }));
const suggestionsApi = vi.hoisted(() => ({
  apiAcceptKnowledgeSuggestion: vi.fn(),
  apiDismissKnowledgeSuggestion: vi.fn(),
}));
vi.mock('@/lib/knowledge-ask/suggestions-api', async (actual) => ({
  ...(await actual<typeof import('@/lib/knowledge-ask/suggestions-api')>()),
  ...suggestionsApi,
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/hooks/persistence/useIsOfflineDocument', () => ({ useIsOfflineDocument: () => false }));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), info: vi.fn() }));
vi.mock('@/hooks/ui/useToast', () => ({ useToast: () => toast }));

import { chromeValue, page, renderInEditor } from '@/components/ask/test-chrome';
import { suggestionsView } from '@/lib/knowledge/page-suggestions-view';
import { PageSuggestionsHost } from './PageSuggestionsHost';

const STALE = new ApiError('accept suggestion', 409, 'suggestion_stale');

function mount() {
  const tab = page('p1', 'Release Process');
  renderInEditor(
    <PageSuggestionsHost sheet={false} />,
    chromeValue('edit', { pageTab: tab, activeTab: tab }),
  );
}

const card = () => screen.getByRole('dialog', { name: 'Suggested Edit' });

beforeEach(() => {
  suggestionsView.reset();
  vi.clearAllMocks();
  store.healthOf.mockReturnValue({ suggestions: [SUGGESTION] });
});
afterEach(() => {
  cleanup();
  suggestionsView.reset();
});

describe('a refused Accept on the page', () => {
  it('a stale one is one request, said on the open card, which then offers Dismiss alone', async () => {
    suggestionsApi.apiAcceptKnowledgeSuggestion.mockRejectedValue(STALE);
    mount();
    act(() => suggestionsView.open('s1', null));
    fireEvent.click(await screen.findByRole('button', { name: 'Accept' }));
    const said = await screen.findByRole('alert');
    expect(said.textContent).toBe(
      'The page has changed since this was suggested, so it no longer fits. Open the page to make the change by hand, or dismiss it.',
    );
    expect(card().contains(said)).toBe(true);
    expect(suggestionsApi.apiAcceptKnowledgeSuggestion).toHaveBeenCalledTimes(1);
    expect(suggestionsApi.apiAcceptKnowledgeSuggestion).toHaveBeenCalledWith(
      { ownerId: 'me', shareCode: null },
      'd1',
      's1',
    );
    // On the card where the press was, not in a toast as well; the suggestion stays to be dismissed.
    expect(toast.error).not.toHaveBeenCalled();
    expect(store.dropSuggestion).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull());
    expect(screen.queryByRole('button', { name: 'Show in Page' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeTruthy();
  });

  it('any other refusal keeps Accept, and pressing again sends it once more and no more', async () => {
    suggestionsApi.apiAcceptKnowledgeSuggestion.mockRejectedValue(
      new ApiError('accept suggestion', 403, 'forbidden'),
    );
    mount();
    act(() => suggestionsView.open('s1', null));
    fireEvent.click(await screen.findByRole('button', { name: 'Accept' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Only an Editor can do this.');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Accept' }).getAttribute('aria-busy')).toBeNull(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
    await waitFor(() =>
      expect(suggestionsApi.apiAcceptKnowledgeSuggestion).toHaveBeenCalledTimes(2),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Accept' }).getAttribute('aria-busy')).toBeNull(),
    );
    expect(suggestionsApi.apiAcceptKnowledgeSuggestion).toHaveBeenCalledTimes(2);
  });

  it('from the review bar, with no card open, the words come in a toast', async () => {
    suggestionsApi.apiAcceptKnowledgeSuggestion.mockRejectedValue(STALE);
    mount();
    act(() => suggestionsView.show('s1'));
    fireEvent.click(await screen.findByRole('button', { name: 'Accept' }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'The page has changed since this was suggested, so it no longer fits. Open the page to make the change by hand, or dismiss it.',
      ),
    );
    expect(suggestionsApi.apiAcceptKnowledgeSuggestion).toHaveBeenCalledTimes(1);
  });
});
