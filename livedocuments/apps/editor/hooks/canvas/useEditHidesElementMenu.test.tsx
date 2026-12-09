// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { EditorContextMenuState } from '@/components/palette/EditorContextMenu';
import { menuWhileEditing, useEditHidesElementMenu } from './useEditHidesElementMenu';

// docs/specs/008-canvas/canvas-and-palette.md "Editing shows one bar" (Work Tracker 1655): editing a label shows only
// its text toolbar, never the element menu beside it.
describe('menuWhileEditing', () => {
  const elementMenu: EditorContextMenuState = { mode: 'element', elementId: 'q1', x: 10, y: 20 };

  it("closes the edited element's own menu", () => {
    expect(menuWhileEditing(elementMenu, 'q1')).toBeNull();
  });

  it("leaves another element's menu, the multi and canvas menus, and no edit alone", () => {
    expect(menuWhileEditing(elementMenu, 'other')).toBe(elementMenu);
    const multi: EditorContextMenuState = { mode: 'multi', x: 1, y: 2 };
    expect(menuWhileEditing(multi, 'q1')).toBe(multi);
    expect(menuWhileEditing(elementMenu, null)).toBe(elementMenu);
    expect(menuWhileEditing(null, 'q1')).toBeNull();
  });
});

describe('useEditHidesElementMenu', () => {
  it('never opens a menu as an edit begins, and closes the one open for the edited element', () => {
    let state: EditorContextMenuState | null = { mode: 'element', elementId: 'q1', x: 10, y: 20 };
    const setContextMenu = vi.fn(
      (next: React.SetStateAction<EditorContextMenuState | null>) =>
        (state = typeof next === 'function' ? next(state) : next),
    );
    const { rerender } = renderHook(
      ({ editingId }: { editingId: string | null }) =>
        useEditHidesElementMenu({ editingId, setContextMenu }),
      { initialProps: { editingId: null as string | null } },
    );
    // Not editing: the menu a right-click opened stays.
    expect(setContextMenu).not.toHaveBeenCalled();
    rerender({ editingId: 'q1' });
    expect(state).toBeNull();
    // Editing a fresh element with no menu: nothing opens.
    rerender({ editingId: 'q2' });
    expect(state).toBeNull();
    // The edit ending opens nothing either.
    rerender({ editingId: null });
    expect(state).toBeNull();
  });
});
