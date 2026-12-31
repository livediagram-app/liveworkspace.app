// @vitest-environment jsdom

import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// The search panel's command palette (docs/specs/007-editor/command-palette.md): the catalogue follows
// the editor's state, and a command runs the editor's action as it is when it runs.

let ctx: Record<string, unknown> = {};
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useEditorContext: () => ctx,
  useOptionalEditorContext: () => ctx,
}));
vi.mock('@/hooks/persistence/useIsOfflineSite', () => ({ useIsOfflineSite: () => false }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => false,
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const { useEditorCommands } = await import('./useEditorCommands');

const run = () => renderHook(() => useEditorCommands());

function editor(over: Record<string, unknown> = {}) {
  return {
    isReadOnly: false,
    hydrated: true,
    can: { level: 'edit' },
    canShareSite: true,
    siteId: 'd1',
    activeTab: { id: 't1', elements: [] },
    canUndo: true,
    canRedo: false,
    zenMode: false,
    undo: vi.fn(),
    redo: vi.fn(),
    ...over,
  };
}

const ids = (items: { id: string }[] | undefined) => (items ?? []).map((i) => i.id);

describe('useEditorCommands', () => {
  it('offers Undo only while there is something to undo', () => {
    ctx = editor();
    const { result, rerender } = run();
    expect(ids(result.current.commandItems)).toContain('undo');
    ctx = editor({ canUndo: false });
    rerender();
    expect(ids(result.current.commandItems)).not.toContain('undo');
  });

  it('offers Publish to an Editor, Site Status to a Participant, and neither to a Viewer', () => {
    const site = { pages: [], sections: [], theme: { darkMode: 'always' } };
    const as = (level: string) => {
      ctx = editor({
        can: { level },
        isReadOnly: level !== 'edit',
        activeTab: { id: 't1', elements: [], site },
      });
      const { result, unmount } = run();
      const got = ids(result.current.commandItems).filter((id) =>
        ['site:publish', 'site:status'].includes(id),
      );
      unmount();
      return got;
    };
    expect(as('edit')).toEqual(['site:publish']);
    expect(as('participate')).toEqual(['site:status']);
    expect(as('view')).toEqual([]);
  });

  it('keeps the catalogue while only the handlers change', () => {
    ctx = editor();
    const { result, rerender } = run();
    const first = result.current.commandItems;
    ctx = editor({ undo: vi.fn() });
    rerender();
    expect(result.current.commandItems).toBe(first);
  });

  it('runs the editor action as it is now', () => {
    const first = vi.fn();
    const second = vi.fn();
    ctx = editor({ undo: first });
    const { result, rerender } = run();
    ctx = editor({ undo: second });
    rerender();
    result.current.runCommand('undo');
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
