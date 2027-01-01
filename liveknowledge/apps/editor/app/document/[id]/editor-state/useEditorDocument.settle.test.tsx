// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  draftOf,
  holdsDraft,
  KNOWLEDGEBASE_FLOW,
  pagesOf,
  withArticleFlow,
  withArticlePageHeight,
  withDraftDiscarded,
  type Tab,
} from '@liveknowledge/document';
import { useEditorDocument } from './useEditorDocument';

vi.mock('@/hooks/persistence/useAccountBootstrap', () => ({
  useAccountBootstrap: () => ({ authLoaded: true, accountUserId: null, accountDisplayName: null }),
}));

// docs/specs/030-knowledgebase/blueprints/continuous-page.md "Who settles it, and when": what a layout measures is
// written only while the page is being edited, and never onto the saved page for words still to be written.
const FLOW = KNOWLEDGEBASE_FLOW;
const heightOf = (t: Tab) => pagesOf(t).find((p) => p.flow === FLOW)!.fit!.height;
const tall = (height: number) => (ts: Tab[]) =>
  ts.map((t) => withArticlePageHeight(t, FLOW, height));
const words = (ts: Tab[]) =>
  ts.map((t) =>
    withArticleFlow(t, FLOW, {
      blocks: [{ id: 'w', type: 'paragraph', runs: [{ text: 'Typed' }] }],
    }),
  );

function editing() {
  const hook = renderHook(() => useEditorDocument());
  const doc = () => hook.result.current;
  const page = () => doc().tabs[0]!;
  act(() => doc().commitRealTabs(tall(1_497)));
  const edit = (on: boolean) => {
    doc().pageEditRef.current = on
      ? { tabId: page().id, writer: { by: 'Priya', now: () => 1_000 } }
      : null;
  };
  edit(true);
  /** Cancel, as useEditorPageEditing makes it. */
  const discard = () => {
    doc().commitRealTabs((ts) => ts.map(withDraftDiscarded));
    edit(false);
  };
  return { doc, page, discard };
}

describe("the page's height after Cancel", () => {
  it('is as it was saved when words were laid out before they were written', () => {
    const { doc, page, discard } = editing();
    act(() => doc().settleTabs(tall(1_665), true));
    expect([heightOf(page()), holdsDraft(page())]).toEqual([1_497, false]);
    act(() => doc().commitTabs(words));
    act(() => doc().settleTabs(tall(1_665), true));
    expect([heightOf(page()), draftOf(page())!.record.height]).toEqual([1_497, 1_665]);
    act(discard);
    expect([heightOf(page()), holdsDraft(page())]).toEqual([1_497, false]);
  });

  it('is as it was saved when a layout is asked for just before it, or arrives just after', () => {
    const { doc, page, discard } = editing();
    act(() => doc().commitTabs(words));
    act(() => {
      doc().settleTabs(tall(1_665), true);
      doc().tickTabs(tall(1_700));
      discard();
      doc().settleTabs(tall(1_665), true);
    });
    expect([heightOf(page()), holdsDraft(page())]).toEqual([1_497, false]);
  });

  it('still settles on a page nobody has written in since it was opened', () => {
    const { doc, page } = editing();
    act(() => doc().settleTabs(tall(1_300), false));
    expect([heightOf(page()), holdsDraft(page())]).toEqual([1_300, false]);
  });
});
