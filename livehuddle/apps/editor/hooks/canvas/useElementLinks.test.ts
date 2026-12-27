// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createLinkCard, createSticky, type Element, type Tab } from '@livehuddle/document';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const api = vi.hoisted(() => ({ apiUnfurl: vi.fn() }));
vi.mock('@/lib/api-client', () => api);

import {
  historyApplyRemoteOp,
  historyCommit,
  historyUndo,
  type History,
} from './useDocumentHistory';
import { useElementLinks } from './useElementLinks';

const linkCard: Element = { ...createLinkCard(0, 0), id: 'card' };
const square: Element = { ...createSticky(0, 0), id: 'box' };

function links(selected: string) {
  const tab: Tab = { id: 't', name: 'Tab', elements: [linkCard, square] };
  return renderHook(() =>
    useElementLinks({
      currentSelectionIds: () => new Set([selected]),
      commit: () => {},
      applyToEveryStep: () => {},
      tabs: [tab],
      setActiveId: () => {},
      setSelectedId: () => {},
      setEditingId: () => {},
      openDocument: () => {},
    }),
  ).result.current;
}

// livediagram/docs/specs/009-elements/link-cards.md "Fetching the preview": only a link card draws a preview, so only a link
// card's URL is sent to the unfurl endpoint.
describe('useElementLinks unfurl', () => {
  beforeEach(() => {
    api.apiUnfurl.mockReset();
    api.apiUnfurl.mockResolvedValue(null);
  });

  it('fetches a preview for a URL set on a link card', () => {
    links('card').applyElementLink({ kind: 'url', url: 'https://example.com' });
    expect(api.apiUnfurl).toHaveBeenCalledWith('https://example.com');
  });

  it('sends no request for a URL linked from any other element', () => {
    links('box').applyElementLink({ kind: 'url', url: 'https://example.com' });
    expect(api.apiUnfurl).not.toHaveBeenCalled();
  });

  it('lands the preview as part of the link, not a step of its own', async () => {
    api.apiUnfurl.mockResolvedValue({ title: 'Example', url: 'https://example.com/' });
    let history: History = {
      past: [],
      present: [{ id: 't', name: 'Tab', elements: [linkCard, square] }],
      future: [],
    };
    const { applyElementLink } = renderHook(() =>
      useElementLinks({
        currentSelectionIds: () => new Set(['card']),
        commit: (map) => {
          history = historyCommit(history, (tabs) =>
            tabs.map((t) => ({ ...t, elements: map(t.elements) })),
          );
        },
        applyToEveryStep: (apply) => {
          history = historyApplyRemoteOp(history, apply);
        },
        tabs: history.present,
        setActiveId: () => {},
        setSelectedId: () => {},
        setEditingId: () => {},
        openDocument: () => {},
      }),
    ).result.current;
    applyElementLink({ kind: 'url', url: 'https://example.com' });
    await vi.waitFor(() =>
      expect(history.present[0]!.elements[0]).toMatchObject({ meta: { title: 'Example' } }),
    );
    expect(history.past).toHaveLength(1);
    expect(historyUndo(history).present[0]!.elements[0]).toEqual(linkCard);
  });
});
