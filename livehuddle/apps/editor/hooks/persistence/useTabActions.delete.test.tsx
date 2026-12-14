// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Element, Tab } from '@livehuddle/document';
import { useTabActions } from './useTabActions';

// Deleting a floor never opened (its content still the empty placeholder, per-tab-storage.md) fetches its content
// first, so the delete's undo puts the floor back with what was on it.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const desk = { id: 'd1', type: 'shape', shape: 'desk' } as unknown as Element;

function setup(opts: { loaded: boolean; loadFails?: boolean }) {
  // The document's tabs as the history holds them: floor 2 a placeholder until its fetch lands.
  let state: Tab[] = [
    { id: 'f1', name: 'Floor 1', elements: [] },
    { id: 'f2', name: 'Floor 2', elements: [] },
  ];
  const loaded = new Set<string>(['f1', ...(opts.loaded ? ['f2'] : [])]);
  const history: Tab[][] = [];
  const commitTabs = vi.fn((map: (ts: Tab[]) => Tab[]) => {
    history.push(state);
    state = map(state);
  });
  const loadTabs = vi.fn(async (only: readonly string[]) => {
    if (opts.loadFails) return [...only];
    state = state.map((t) => (only.includes(t.id) ? { ...t, elements: [desk] } : t));
    only.forEach((id) => loaded.add(id));
    return [];
  });
  const toast = { error: vi.fn(), success: vi.fn() };
  const deps = new Proxy<Record<string, unknown>>(
    {
      get tabs() {
        return state;
      },
      activeId: 'f1',
      commitTabs,
      isTabLoaded: (id: string) => loaded.has(id),
      loadTabs,
      toast,
    },
    { get: (target, key: string) => (key in target ? target[key] : vi.fn()) },
  );
  const { result } = renderHook(() => useTabActions(deps as never));
  return { result, history, loadTabs, toast, tabs: () => state };
}

describe('deleting a floor', () => {
  it('loads a floor never opened before deleting it, so undo has its content', async () => {
    const s = setup({ loaded: false });
    await act(async () => s.result.current.deleteTab('f2'));
    expect(s.loadTabs).toHaveBeenCalledWith(['f2']);
    expect(s.tabs().map((t) => t.id)).toEqual(['f1']);
    // What an undo restores: the floor with its desk, not the empty placeholder.
    const undone = s.history.at(-1)!;
    expect(undone.find((t) => t.id === 'f2')?.elements).toEqual([desk]);
  });

  it('deletes nothing when the floor cannot be loaded', async () => {
    const s = setup({ loaded: false, loadFails: true });
    await act(async () => s.result.current.deleteTab('f2'));
    expect(s.tabs().map((t) => t.id)).toEqual(['f1', 'f2']);
    expect(s.toast.error).toHaveBeenCalled();
  });

  it('deletes a loaded floor at once', () => {
    const s = setup({ loaded: true });
    act(() => s.result.current.deleteTab('f2'));
    expect(s.loadTabs).not.toHaveBeenCalled();
    expect(s.tabs().map((t) => t.id)).toEqual(['f1']);
  });
});
