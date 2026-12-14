// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Element, Tab } from '@livehuddle/document';
import { useTabCanvas } from './useTabCanvas';
import { loadTidyEngine } from '@/lib/tidy-engine';

// The tidiers load on demand (lib/tidy-engine.ts); these tests start with them loaded.
beforeAll(async () => {
  await loadTidyEngine();
});

const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', async (orig) => ({
  ...(await orig<typeof import('@/lib/telemetry')>()),
  track,
}));

const box = (id: string, over: Record<string, unknown> = {}): Element => ({
  id,
  type: 'shape',
  shape: 'focus-button',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  ...over,
});

function setup(elements: Element[], editsBlocked = false, notify = vi.fn()) {
  let tabs: Tab[] = [
    { id: 't1', name: 'One', elements },
    { id: 't2', name: 'Two', elements: [] },
  ];
  const commitTabs = vi.fn((map: (ts: Tab[]) => Tab[]) => {
    tabs = map(tabs);
  });
  let els = elements;
  const commit = vi.fn((map: (e: Element[]) => Element[]) => {
    els = map(els);
  });
  const { result } = renderHook(() =>
    useTabCanvas({
      notify,
      editsBlocked,
      activeId: 't1',
      activeTab: tabs[0]!,
      commit,
      commitTabs,
      tickTabs: vi.fn(),
      checkpointBurst: vi.fn(),
    }),
  );
  return { api: result.current, tabs: () => tabs, els: () => els, commit, commitTabs };
}

// Space Settings' floor (docs/specs/011-theme/space-settings.md).
describe('useTabCanvas floor', () => {
  it('sets the active tab’s floor as one step, and tracks the preset', () => {
    track.mockClear();
    const h = setup([box('a')]);
    h.api.setBackgroundPattern('carpet');
    expect(h.commitTabs).toHaveBeenCalledTimes(1);
    expect(h.tabs()[0]!.backgroundPattern).toBe('carpet');
    expect(h.tabs()[1]!.backgroundPattern).toBeUndefined();
    expect(track).toHaveBeenCalledWith('Canvas', 'Changed', 'Carpet');
  });

  it('does nothing when edits are blocked (a Participant or Viewer)', () => {
    const h = setup([box('a')], true);
    h.api.setBackgroundPattern('carpet');
    expect(h.commitTabs).not.toHaveBeenCalled();
  });
});

describe('useTabCanvas tidiers', () => {
  const tidy = [box('a', { width: 100, height: 50 }), box('b', { y: 200, width: 100, height: 50 })];

  it('refuses Auto-align on a tab already on the grid, saying so', () => {
    const notify = vi.fn();
    const h = setup(tidy, false, notify);
    h.api.autoAlignTab();
    expect(h.commit).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith('Auto-align: the tab is already tidy, so nothing moved.');
  });

  it('commits Auto-align once on a tab it helps, with no notice', () => {
    const notify = vi.fn();
    const h = setup([box('a', { x: 3, y: 7, width: 100, height: 50 })], false, notify);
    h.api.autoAlignTab();
    expect(h.commit).toHaveBeenCalledTimes(1);
    expect(notify).not.toHaveBeenCalled();
  });
});
