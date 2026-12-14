// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { onToolbarSearchRequest } from '@liveworkspace/workbench/lib/toolbar-search-request';
import { useEditorKeyboardShortcuts } from './useEditorKeyboardShortcuts';
import type { EditorKeyboardShortcutsDeps } from './editor-shortcut-keys';

// Type-to-edit straight after a draw, and Next Step from the keyboard
// (docs/specs/008-canvas/canvas-and-palette.md "Type-to-edit" and "Next Step"; Work Tracker 1639 and 1640).

type Overrides = Partial<EditorKeyboardShortcutsDeps> & {
  selectedId?: string | null;
  multiSelectedIds?: ReadonlySet<string>;
};

function deps(overrides: Overrides = {}) {
  const target: Record<string, unknown> = {
    formatSourceId: null,
    pendingDraw: null,
    selectedId: 'a',
    multiSelectedIds: new Set<string>(),
    editingId: null,
    isReadOnly: false,
    participant: false,
    canvasTool: 'select',
    enabled: true,
    zenMode: false,
    canGrowMindNode: () => false,
    onEscapeMindNode: () => false,
    setCanvasTool: vi.fn(),
    whiteboard: null,
    ...overrides,
  };
  target.readSelection = () => ({
    selectedId: target.selectedId,
    multiSelectedIds: target.multiSelectedIds,
  });
  const bag = new Proxy(target, { get: (t, k: string) => (k in t ? t[k] : () => {}) });
  return { bag: bag as unknown as EditorKeyboardShortcutsDeps, target };
}

function press(key: string, init: KeyboardEventInit = {}, on: EventTarget = window) {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  on.dispatchEvent(e);
  return e;
}

// The Toolbar strip's Search answering S (ToolbarPalette registers the same way while it is on show).
function stripSearch() {
  const opened = vi.fn();
  const off = onToolbarSearchRequest(opened);
  return { opened, off };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('type-to-edit on a just-drawn shape (Work Tracker 1639)', () => {
  it('seeds the label with the first key of a word, never the Search', () => {
    const { opened, off } = stripSearch();
    // A draw ends with the new shape selected: the selection the store holds when the next key lands.
    const onTypeIntoSelected = vi.fn(() => true);
    const { bag } = deps({ selectedId: 'drawn', onTypeIntoSelected });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    const e = press('S', { shiftKey: true });
    expect(onTypeIntoSelected).toHaveBeenCalledWith('drawn', 'S');
    expect(e.defaultPrevented).toBe(true);
    expect(opened).not.toHaveBeenCalled();
    off();
  });

  it('keeps a label-bearing selection from running a shortcut when its editor cannot open this moment', () => {
    const { opened, off } = stripSearch();
    const setCanvasTool = vi.fn();
    const addShape = vi.fn();
    const { bag } = deps({
      onTypeIntoSelected: () => false,
      holdsTyping: () => true,
      setCanvasTool,
      addShape,
    });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    expect(press('s').defaultPrevented).toBe(true);
    press('r');
    press('v');
    expect(opened).not.toHaveBeenCalled();
    expect(addShape).not.toHaveBeenCalled();
    expect(setCanvasTool).not.toHaveBeenCalled();
    off();
  });

  it('still opens the Search, and runs the tool keys, with nothing label-bearing selected', () => {
    const { opened, off } = stripSearch();
    const addShape = vi.fn();
    // Nothing selected.
    const none = deps({ selectedId: null, addShape });
    const { unmount } = renderHook(() => useEditorKeyboardShortcuts(none.bag));
    press('s');
    press('r');
    expect(opened).toHaveBeenCalledTimes(1);
    expect(addShape).toHaveBeenCalledWith('square');
    unmount();
    // An image: no label, so its keys are the shortcuts'.
    const image = deps({ onTypeIntoSelected: () => false, holdsTyping: () => false });
    renderHook(() => useEditorKeyboardShortcuts(image.bag));
    press('s');
    expect(opened).toHaveBeenCalledTimes(2);
    off();
  });

  it('types into a pasted copy whose render has not landed yet, rather than opening the Search', () => {
    vi.useFakeTimers();
    const { opened, off } = stripSearch();
    // The paste selected its copy (the store answers at once) but the render with the copy has not run: the
    // element is unknown, so type-to-edit alone would decline and S would reach the Search.
    let rendered = false;
    const onTypeIntoSelected = vi.fn(() => rendered);
    const { bag } = deps({
      selectedId: 'copy',
      onTypeIntoSelected,
      holdsTyping: () => rendered,
      landing: () => !rendered,
    });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    expect(press('S', { shiftKey: true }).defaultPrevented).toBe(true);
    expect(opened).not.toHaveBeenCalled();
    rendered = true;
    vi.runAllTimers();
    expect(onTypeIntoSelected).toHaveBeenLastCalledWith('copy', 'S');
    expect(opened).not.toHaveBeenCalled();
    off();
    vi.useRealTimers();
  });

  it('drops the waiting key when the selection moved on before the render', () => {
    vi.useFakeTimers();
    const onTypeIntoSelected = vi.fn(() => true);
    const { bag, target } = deps({ selectedId: 'copy', onTypeIntoSelected, landing: () => true });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    press('s');
    target.selectedId = 'other';
    vi.runAllTimers();
    expect(onTypeIntoSelected).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("leaves a Viewer's S to the Search, as a Viewer never types", () => {
    const { opened, off } = stripSearch();
    const { bag } = deps({ isReadOnly: true, holdsTyping: () => true });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    press('s');
    expect(opened).toHaveBeenCalledTimes(1);
    off();
  });
});

describe('Next Step from the keyboard (Work Tracker 1640)', () => {
  it('adds one along the flow on Tab', () => {
    const onAddNextStep = vi.fn();
    const { bag } = deps({ canAddNextStep: () => true, onAddNextStep });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    const e = press('Tab');
    expect(e.defaultPrevented).toBe(true);
    expect(onAddNextStep).toHaveBeenCalledWith('a');
  });

  it('leaves Tab alone for Shift+Tab, a shape without one, a Viewer, an open editor, a multi-selection and a field', () => {
    const onAddNextStep = vi.fn();
    const cases: Overrides[] = [
      { canAddNextStep: () => false },
      { canAddNextStep: () => true, isReadOnly: true },
      { canAddNextStep: () => true, editingId: 'a' },
      { canAddNextStep: () => true, selectedId: null, multiSelectedIds: new Set(['a', 'b']) },
    ];
    for (const c of cases) {
      const { bag } = deps({ onAddNextStep, ...c });
      const { unmount } = renderHook(() => useEditorKeyboardShortcuts(bag));
      expect(press('Tab').defaultPrevented).toBe(false);
      unmount();
    }
    const { bag } = deps({ onAddNextStep, canAddNextStep: () => true });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    expect(press('Tab', { shiftKey: true }).defaultPrevented).toBe(false);
    const field = document.createElement('input');
    document.body.append(field);
    expect(press('Tab', {}, field).defaultPrevented).toBe(false);
    field.remove();
    expect(onAddNextStep).not.toHaveBeenCalled();
  });

  it('keeps the mind map its own Tab', () => {
    const onAddNextStep = vi.fn();
    const onGrowMindNode = vi.fn();
    const { bag } = deps({
      canGrowMindNode: () => true,
      onGrowMindNode,
      canAddNextStep: () => true,
      onAddNextStep,
    });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    press('Tab');
    expect(onGrowMindNode).toHaveBeenCalledWith('a', 'child');
    expect(onAddNextStep).not.toHaveBeenCalled();
  });

  it('adds one on the side Cmd or Ctrl and an arrow key name, instead of nudging', () => {
    const onAddNextStep = vi.fn();
    const onNudgeSelection = vi.fn();
    const { bag } = deps({ canAddNextStep: () => true, onAddNextStep, onNudgeSelection });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    press('ArrowRight', { metaKey: true });
    press('ArrowDown', { ctrlKey: true });
    press('ArrowLeft', { metaKey: true });
    press('ArrowUp', { metaKey: true });
    expect(onAddNextStep.mock.calls).toEqual([
      ['a', 'right'],
      ['a', 'below'],
      ['a', 'left'],
      ['a', 'above'],
    ]);
    expect(onNudgeSelection).not.toHaveBeenCalled();
  });

  it('does nothing with Cmd and an arrow without a shape that takes one, with Shift, or for a Viewer', () => {
    const onAddNextStep = vi.fn();
    for (const c of [
      { canAddNextStep: () => false },
      { canAddNextStep: () => true, isReadOnly: true },
      { canAddNextStep: () => true, selectedId: null },
    ] as Overrides[]) {
      const { bag } = deps({ onAddNextStep, ...c });
      const { unmount } = renderHook(() => useEditorKeyboardShortcuts(bag));
      expect(press('ArrowRight', { metaKey: true }).defaultPrevented).toBe(false);
      unmount();
    }
    const { bag } = deps({ onAddNextStep, canAddNextStep: () => true });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    press('ArrowRight', { metaKey: true, shiftKey: true });
    expect(onAddNextStep).not.toHaveBeenCalled();
  });
});
