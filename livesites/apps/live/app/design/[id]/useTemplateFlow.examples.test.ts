// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { hasUntouchedExamples, type Tab } from '@livesites/design';
import { useTemplateFlow } from './useTemplateFlow';

// docs/specs/006-design/template-examples.md: a picked template lands marked, and Clear Example Content and Keep It
// are each one commit (one undo step) on the active tab.

function flow(start: Tab) {
  let tabs: Tab[] = [start];
  const commitTabs = vi.fn((update: (ts: Tab[]) => Tab[]) => {
    tabs = update(tabs);
  });
  const { result } = renderHook(() =>
    useTemplateFlow({
      activeId: start.id,
      tabs,
      selfParticipant: { id: 'me', name: 'Me', color: '#000' } as never,
      designName: 'Untitled',
      nameDesign: vi.fn(),
      getViewportCenter: () => ({ x: 0, y: 0 }),
      commitTabs,
      confirmName: vi.fn(),
      setSelectedId: vi.fn(),
      setEditingId: vi.fn(),
      setSelfParticipant: vi.fn(),
      setIdentityPromptOpen: vi.fn(),
      requestFit: vi.fn(),
      putToolDown: vi.fn(),
      markTabLoaded: vi.fn(),
    }),
  );
  return { result, commitTabs, tab: () => tabs[0]! };
}

const empty: Tab = { id: 't1', name: '', elements: [], theme: 'slate' };
// The texts on the pages: a blog's sample posts are example copy, its headings are not.
const texts = (tab: Tab) => tab.elements.filter((e) => e.type === 'text').map((e) => e.label ?? '');
const emptied = (tab: Tab) => texts(tab).filter((t) => t === '').length;

describe('template example content in the editor', () => {
  it('lands marked, and Clear Example Content empties the sample copy in one commit', async () => {
    const f = flow(empty);
    await act(async () => {
      await f.result.current.chooseTemplate('wireframe-blog');
    });
    const landed = f.tab();
    expect(hasUntouchedExamples(landed.elements)).toBe(true);
    // The hook keeps its first render's tabs, so it is rendered again over the landed one.
    const g = flow(landed);
    act(() => g.result.current.clearExampleContent());
    expect(g.commitTabs).toHaveBeenCalledTimes(1);
    expect(emptied(g.tab())).toBeGreaterThan(emptied(landed));
    expect(texts(g.tab()).some((t) => t !== '')).toBe(true);
    expect(g.tab().elements).toHaveLength(landed.elements.length);
  });

  it('Keep It keeps the sample copy in one commit', async () => {
    const f = flow(empty);
    await act(async () => {
      await f.result.current.chooseTemplate('wireframe-blog');
    });
    const landed = f.tab();
    const g = flow(landed);
    act(() => g.result.current.keepExampleContent());
    expect(g.commitTabs).toHaveBeenCalledTimes(1);
    expect(texts(g.tab())).toEqual(texts(landed));
    expect(hasUntouchedExamples(g.tab().elements)).toBe(false);
  });
});
