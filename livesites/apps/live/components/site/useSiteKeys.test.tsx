// @vitest-environment jsdom
// The site editor's keys (docs/specs/004-interface-design/site-editor.md "Keyboard"): Escape steps out, Delete, Alt+Arrow,
// Mod+D, Enter and Shift+S act on the selected section, 1, 2 and 3 show a breakpoint; never while typing, and never
// inside a panel.
import { cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blankSite } from '@livesites/templates/site';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from './site-editor-store';

const actions = { remove: vi.fn(), move: vi.fn(), duplicate: vi.fn() };
const shuffle = vi.fn();
const held = { site: blankSite('Shop') as ReturnType<typeof blankSite> | null };

vi.mock('./useSectionActions', () => ({ useSectionActions: () => actions }));
vi.mock('./useShuffle', () => ({ useShuffle: () => shuffle }));
vi.mock('./useSite', () => ({ useSite: () => ({ site: held.site }) }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const { useSiteKeys, useSiteViewKeys } = await import('./useSiteKeys');

function press(init: KeyboardEventInit, target: Element | Window = window) {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

beforeEach(() => {
  resetSiteEditorForTests();
  vi.clearAllMocks();
  held.site = blankSite('Shop');
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

describe('the section keys', () => {
  it('does nothing while off', () => {
    renderHook(() => useSiteKeys(false));
    setSiteEditor({ selection: { sectionId: 's1' } });
    expect(press({ key: 'Delete' }).defaultPrevented).toBe(false);
    expect(actions.remove).not.toHaveBeenCalled();
  });

  it('steps Escape out one step at a time, and lets it pass when there is none', () => {
    renderHook(() => useSiteKeys(true));
    setSiteEditor({ selection: { sectionId: 's1', nodeId: 'n1' } });
    expect(press({ key: 'Escape' }).defaultPrevented).toBe(true);
    expect(siteEditorState().selection).toEqual({ sectionId: 's1' });
    press({ key: 'Escape' });
    expect(siteEditorState().selection).toBeNull();
    expect(press({ key: 'Escape' }).defaultPrevented).toBe(false);
  });

  it('leaves Escape inside a panel to the panel, save Connect Content and Style', () => {
    renderHook(() => useSiteKeys(true));
    document.body.innerHTML = '<section data-floating-panel><button id="in">x</button></section>';
    const inside = document.getElementById('in')!;
    setSiteEditor({ selection: { sectionId: 's1' } });
    expect(press({ key: 'Escape' }, inside).defaultPrevented).toBe(false);
    expect(siteEditorState().selection).not.toBeNull();
    setSiteEditor({ panel: 'style' });
    press({ key: 'Escape' }, inside);
    expect(siteEditorState().panel).toBeNull();
  });

  it('leaves Escape to a list or a sheet opened from Style, and Style as it was', () => {
    renderHook(() => useSiteKeys(true));
    document.body.innerHTML =
      '<div data-responsive-popover><button id="pop">x</button></div>' +
      '<div role="dialog" aria-modal="true"><button id="sheet">x</button></div>';
    setSiteEditor({ panel: 'style', styleView: 'type' });
    for (const id of ['pop', 'sheet']) press({ key: 'Escape' }, document.getElementById(id)!);
    expect(siteEditorState()).toMatchObject({ panel: 'style', styleView: 'type' });
  });

  it('deletes, moves and duplicates the selected section, never a selected node', () => {
    renderHook(() => useSiteKeys(true));
    setSiteEditor({ selection: { sectionId: 's1' } });
    expect(press({ key: 'Delete' }).defaultPrevented).toBe(true);
    press({ key: 'Backspace' });
    expect(actions.remove).toHaveBeenCalledTimes(2);
    press({ key: 'ArrowUp', altKey: true });
    press({ key: 'ArrowDown', altKey: true });
    expect(actions.move).toHaveBeenNthCalledWith(1, 's1', -1);
    expect(actions.move).toHaveBeenNthCalledWith(2, 's1', 1);
    press({ key: 'd', ctrlKey: true });
    press({ key: 'D', metaKey: true });
    expect(actions.duplicate).toHaveBeenCalledTimes(2);
    setSiteEditor({ selection: { sectionId: 's1', nodeId: 'n1' } });
    expect(press({ key: 'Delete' }).defaultPrevented).toBe(false);
    expect(actions.remove).toHaveBeenCalledTimes(2);
  });

  it('types into the selected words on Enter, and ignores other keys', () => {
    renderHook(() => useSiteKeys(true));
    setSiteEditor({ selection: { sectionId: 's1', nodeId: 'n1' } });
    expect(press({ key: 'Enter' }).defaultPrevented).toBe(true);
    expect(siteEditorState().editing).toEqual({ sectionId: 's1', nodeId: 'n1' });
    // While editing, the keys are the field's.
    expect(press({ key: 'Delete' }).defaultPrevented).toBe(false);
    setSiteEditor({ editing: null, selection: { sectionId: 's1' } });
    expect(press({ key: 'Enter' }).defaultPrevented).toBe(false);
    expect(press({ key: 'q' }).defaultPrevented).toBe(false);
  });

  it('shuffles on Shift+S, with or without a selection, but not with a modifier', () => {
    renderHook(() => useSiteKeys(true));
    press({ key: 'S', shiftKey: true });
    expect(shuffle).toHaveBeenCalledTimes(1);
    press({ key: 'S', shiftKey: true, ctrlKey: true });
    press({ key: 'S', shiftKey: true, altKey: true });
    expect(shuffle).toHaveBeenCalledTimes(1);
  });

  it('leaves keys alone while typing, and in a panel or a sheet', () => {
    renderHook(() => useSiteKeys(true));
    setSiteEditor({ selection: { sectionId: 's1' } });
    document.body.innerHTML = `<input id="field"><div contenteditable="true" id="words"></div>
      <div role="dialog"><button id="in">x</button></div>`;
    const field = document.getElementById('field') as HTMLInputElement;
    expect(press({ key: 'Delete' }, field).defaultPrevented).toBe(false);
    // jsdom does not compute isContentEditable.
    const words = document.getElementById('words')!;
    Object.defineProperty(words, 'isContentEditable', { value: true });
    expect(press({ key: 'Delete' }, words).defaultPrevented).toBe(false);
    field.focus();
    expect(press({ key: 'Delete' }).defaultPrevented).toBe(false);
    field.blur();
    expect(press({ key: 'Delete' }, document.getElementById('in')!).defaultPrevented).toBe(false);
    expect(press({ key: 'Delete' }, document.getElementById('in')!).defaultPrevented).toBe(false);
    expect(actions.remove).not.toHaveBeenCalled();
  });

  it('does not act with nothing selected', () => {
    renderHook(() => useSiteKeys(true));
    expect(press({ key: 'Delete' }).defaultPrevented).toBe(false);
  });
});

describe('the breakpoint keys', () => {
  it('shows Desktop, Tablet and Phone on 1, 2 and 3 only', () => {
    renderHook(() => useSiteViewKeys(true));
    expect(press({ key: '2' }).defaultPrevented).toBe(true);
    expect(siteEditorState().breakpoint).toBe('tablet');
    press({ key: '3' });
    expect(siteEditorState().breakpoint).toBe('phone');
    press({ key: '1' });
    expect(siteEditorState().breakpoint).toBe('desktop');
    expect(press({ key: '2', ctrlKey: true }).defaultPrevented).toBe(false);
    expect(press({ key: '2', repeat: true }).defaultPrevented).toBe(false);
    expect(press({ key: 'x' }).defaultPrevented).toBe(false);
    setSiteEditor({ editing: { sectionId: 's', nodeId: 'n' } });
    expect(press({ key: '3' }).defaultPrevented).toBe(false);
  });

  it('is off when off, and not while typing', () => {
    const { rerender } = renderHook(({ on }) => useSiteViewKeys(on), {
      initialProps: { on: false },
    });
    expect(press({ key: '3' }).defaultPrevented).toBe(false);
    rerender({ on: true });
    const { container } = render(<input data-testid="f" />);
    expect(press({ key: '3' }, container.querySelector('input')!).defaultPrevented).toBe(false);
    expect(siteEditorState().breakpoint).toBe('desktop');
  });
});
