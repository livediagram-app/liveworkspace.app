// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { useEditorKeyboardShortcuts } from './useEditorKeyboardShortcuts';
import { pageDimmed } from '@liveworkspace/workbench/lib/modal-guard';
import type { EditorKeyboardShortcutsDeps } from './editor-shortcut-keys';

// The listener itself, in a DOM: which keys it takes, which it leaves, and what stands in front of it.

// A case states the selection as values; the hook reads it through readSelection.
type Overrides = Partial<EditorKeyboardShortcutsDeps> & {
  selectedId?: string | null;
  multiSelectedIds?: ReadonlySet<string>;
};

function deps(overrides: Overrides = {}) {
  const spies = {
    setCanvasTool: vi.fn(),
  };
  const target: Record<string, unknown> = {
    selectedId: 'a',
    multiSelectedIds: new Set<string>(),
    isReadOnly: false,
    participant: false,
    enabled: true,
    zenMode: false,
    siteTab: false,
    ...spies,
    ...overrides,
  };
  // The hook reads the selection when a key is pressed (docs/specs/008-canvas/blueprints/selection-store.md).
  target.readSelection = () => ({
    selectedId: target.selectedId,
    multiSelectedIds: target.multiSelectedIds,
  });
  const base = new Proxy(
    target,
    // Every other callback in the bag is a harmless no-op.
    { get: (t, k: string) => (k in t ? t[k] : () => {}) },
  );
  return { bag: base as unknown as EditorKeyboardShortcutsDeps, spies };
}

function press(key: string, init: KeyboardEventInit = {}) {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  window.dispatchEvent(e);
  return e;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: its size and the scrim".
describe('with the Explorer over the dimmed page', () => {
  it('nothing behind it is deselected, and search still opens', () => {
    const onDeselect = vi.fn();
    const onOpenSearch = vi.fn();
    const { bag } = deps({ onDeselect, onOpenSearch });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    const clear = pageDimmed();
    press('Escape');
    press('k', { ctrlKey: true });
    clear();
    expect(onDeselect).not.toHaveBeenCalled();
    expect(onOpenSearch).toHaveBeenCalledTimes(1);
    press('Escape');
    expect(onDeselect).toHaveBeenCalledTimes(1);
  });
});

// A Viewer's or Participant's canvas chord is the canvas's even when it may not run it (share-roles.md): the browser's
// select-all highlighted the whole page and Cmd+D opened the bookmark dialog.
describe('a canvas chord a role may not run', () => {
  it.each([{ participant: true }, { participant: false }])(
    'is swallowed, not left to the browser (%o)',
    ({ participant }) => {
      const { bag } = deps({ isReadOnly: true, participant });
      renderHook(() => useEditorKeyboardShortcuts(bag));
      expect(press('a', { metaKey: true }).defaultPrevented).toBe(true);
      expect(press('d', { metaKey: true }).defaultPrevented).toBe(true);
      // Copy stays the browser's: a Viewer copies text off the page.
      expect(press('c', { metaKey: true }).defaultPrevented).toBe(false);
    },
  );
});

// docs/specs/004-interface-design/menus.md: while focus is inside a menu of either kind the
// canvas's shortcuts stand down.
describe('inside a menu', () => {
  it('leaves the arrows and Escape to the menu', () => {
    const onDeselect = vi.fn();
    const { bag } = deps({ onDeselect });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    const menu = document.createElement('div');
    menu.setAttribute('data-menu-surface', 'control');
    const row = document.createElement('button');
    menu.append(row);
    document.body.append(menu);
    for (const key of ['ArrowDown', 'Escape', 'z']) {
      const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      row.dispatchEvent(e);
      expect(e.defaultPrevented).toBe(false);
    }
    expect(onDeselect).not.toHaveBeenCalled();
    menu.remove();
  });
});

describe('Escape with a selection', () => {
  it('deselects, and leaves zen mode only once nothing is selected', () => {
    const onDeselect = vi.fn();
    const onToggleZen = vi.fn();
    const zen = { onDeselect, onToggleZen, zenMode: true };
    const view = renderHook(() => useEditorKeyboardShortcuts(deps(zen).bag));
    press('Escape');
    expect(onDeselect).toHaveBeenCalledTimes(1);
    expect(onToggleZen).not.toHaveBeenCalled();
    view.unmount();
    renderHook(() => useEditorKeyboardShortcuts(deps({ ...zen, selectedId: null }).bag));
    press('Escape');
    expect(onDeselect).toHaveBeenCalledTimes(1);
    expect(onToggleZen).toHaveBeenCalledTimes(1);
  });
});

// docs/specs/007-editor/start-diagramming.md "Undo and redo reach the editor through an empty search".
describe('undo and redo from the start search', () => {
  function pressIn(input: HTMLInputElement, key: string, init: KeyboardEventInit = {}) {
    const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    input.dispatchEvent(e);
    return e;
  }
  function searchBox(value: string, optIn = true) {
    const input = document.createElement('input');
    if (optIn) input.dataset.editorHistory = '';
    input.value = value;
    document.body.appendChild(input);
    return input;
  }

  it('hands Cmd+Z, Cmd+Shift+Z and Ctrl+Y on while the search is empty', () => {
    const undo = vi.fn();
    const redo = vi.fn();
    renderHook(() => useEditorKeyboardShortcuts(deps({ undo, redo }).bag));
    const input = searchBox('');
    expect(pressIn(input, 'z', { metaKey: true }).defaultPrevented).toBe(true);
    pressIn(input, 'z', { metaKey: true, shiftKey: true });
    pressIn(input, 'y', { ctrlKey: true });
    expect(undo).toHaveBeenCalledTimes(1);
    expect(redo).toHaveBeenCalledTimes(2);
    input.remove();
  });

  it('leaves them to the box once something is typed, and to any box that has not opted in', () => {
    const undo = vi.fn();
    const redo = vi.fn();
    renderHook(() => useEditorKeyboardShortcuts(deps({ undo, redo }).bag));
    const typed = searchBox('flow');
    expect(pressIn(typed, 'z', { metaKey: true }).defaultPrevented).toBe(false);
    const other = searchBox('', false);
    pressIn(other, 'z', { metaKey: true, shiftKey: true });
    expect(undo).not.toHaveBeenCalled();
    expect(redo).not.toHaveBeenCalled();
    typed.remove();
    other.remove();
  });
});

describe('Alt with a plain key (docs/specs/008-canvas/canvas-and-palette.md "Navigate & select")', () => {
  it('runs no plain-key shortcut', () => {
    const onToggleZen = vi.fn();
    const { bag, spies } = deps({ selectedId: null, onToggleZen });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    expect(press('z', { code: 'KeyZ', altKey: true }).defaultPrevented).toBe(false);
    expect(press('h', { code: 'KeyH', altKey: true }).defaultPrevented).toBe(false);
    expect(onToggleZen).not.toHaveBeenCalled();
    expect(spies.setCanvasTool).not.toHaveBeenCalled();
  });
});

describe('on a tab with no site', () => {
  it('takes V and H as Select and Hand', () => {
    const { bag, spies } = deps({ selectedId: null });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    press('h');
    press('v');
    expect(spies.setCanvasTool.mock.calls).toEqual([['pan'], ['select']]);
  });
});

describe('on a site tab', () => {
  it('leaves the tool keys alone and keeps Z for zen', () => {
    const onToggleZen = vi.fn();
    const { bag, spies } = deps({ siteTab: true, selectedId: null, onToggleZen });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    for (const key of ['r', 'v', 'h', '1']) expect(press(key).defaultPrevented).toBe(false);
    expect(spies.setCanvasTool).not.toHaveBeenCalled();
    press('z');
    expect(onToggleZen).toHaveBeenCalledTimes(1);
  });
});
