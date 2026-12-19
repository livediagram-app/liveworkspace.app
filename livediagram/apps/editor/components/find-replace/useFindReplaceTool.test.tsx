// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  ChromeToolsItem,
  ToolViewContext,
} from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';

// Find & Replace's row in Tools and its keys (docs/specs/007-editor/find-and-replace.md "Where it sits", "Share
// roles"): offered in the app's chrome, find-only unless an Editor, in Find after Search, kept open, stepping aside
// while a phone peeks, its view loaded when opened; Cmd+F on a Mac and Ctrl+F elsewhere open it from anywhere, the
// browser's find never; Alt+Shift+F opens it, but never from another text field, a menu or a dialog.

const door = vi.hoisted(() => ({
  published: [] as { key: string; items: readonly ChromeToolsItem[] }[],
  opened: [] as string[],
}));
vi.mock('@liveworkspace/workbench/components/chrome/tools-door', () => ({
  usePublishToolsItems: (key: string, items: readonly ChromeToolsItem[]) =>
    door.published.push({ key, items }),
  openToolFromTools: (id: string) => door.opened.push(id),
}));
const modal = vi.hoisted(() => ({ open: false }));
vi.mock('@liveworkspace/workbench/lib/modal-guard', () => ({ anyModalOpen: () => modal.open }));
const platform = vi.hoisted(() => ({ apple: true }));
vi.mock('@liveworkspace/workbench/lib/key-label', () => ({
  isApplePlatform: () => platform.apple,
}));
vi.mock('@/components/primitives/HelpArticleLink', () => ({
  HelpArticleLink: ({ article }: { article: string }) => <a href={`/help/${article}`}>Help</a>,
}));
vi.mock('./FindReplacePanel', () => ({
  FindReplacePanel: ({ sheet, findOnly }: { sheet: boolean; findOnly: boolean }) => (
    <p>
      Find & Replace panel {sheet ? 'sheet' : 'popover'}
      {findOnly ? ' find-only' : ''}
    </p>
  ),
}));

import { readFindReplace, resetFindReplace, setFindReplace } from './find-replace-state';
import {
  FIND_REPLACE_TOOL_ID,
  FIND_REPLACE_TOOL_RANK,
  useFindReplaceTool,
} from './useFindReplaceTool';
import { SEARCH_TOOL_RANK } from '@/components/chrome/ChromeControls';

const last = () => door.published.at(-1)!;
const chord = (target: EventTarget = document.body, over: KeyboardEventInit = {}) => {
  const e = new KeyboardEvent('keydown', {
    key: 'Ï',
    code: 'KeyF',
    altKey: true,
    shiftKey: true,
    bubbles: true,
    cancelable: true,
    ...over,
  });
  target.dispatchEvent(e);
  return e;
};

// The props EditorView passes for each share role (EditorView.tsx: offered in the app's chrome, Replace an Editor's).
const EDITOR = { offered: true, canReplace: true, shortcuts: true, presenting: false };
const FIND_ONLY = { ...EDITOR, canReplace: false };
const EMBED = { ...EDITOR, offered: false, canReplace: false };

const cmdF = (target: EventTarget = document.body, over: KeyboardEventInit = {}) =>
  chord(target, {
    key: 'f',
    altKey: false,
    shiftKey: false,
    ...(platform.apple ? { metaKey: true } : { ctrlKey: true }),
    ...over,
  });

beforeEach(() => {
  platform.apple = true;
  modal.open = false;
  door.opened.length = 0;
});
afterEach(() => {
  cleanup();
  door.published.length = 0;
  resetFindReplace();
  document.body.innerHTML = '';
});

describe('useFindReplaceTool: the row', () => {
  it('publishes no row in an embed (no footer, so no Tools)', () => {
    renderHook(() => useFindReplaceTool(EMBED));
    expect(last()).toEqual({ key: FIND_REPLACE_TOOL_ID, items: [] });
  });

  it('publishes a find-only row for a Participant, a Viewer and the Community', async () => {
    renderHook(() => useFindReplaceTool(FIND_ONLY));
    const [item] = last().items;
    expect(item).toMatchObject({
      id: 'find-replace',
      label: 'Find & Replace',
      description: 'Find text on this tab or every tab.',
    });
    const ctx: ToolViewContext = { back: vi.fn(), close: vi.fn(), sheet: false, nest: vi.fn() };
    render(<>{item!.view!(ctx)}</>);
    expect(await screen.findByText('Find & Replace panel popover find-only')).toBeTruthy();
  });

  it('publishes its row in Find after Search, kept open, with its Help', () => {
    renderHook(() => useFindReplaceTool(EDITOR));
    const [item] = last().items;
    expect(item).toMatchObject({
      id: 'find-replace',
      group: 'find',
      label: 'Find & Replace',
      description: 'Find text on this tab or every tab, and replace it.',
      keepOpen: true,
      stepAside: false,
    });
    expect(FIND_REPLACE_TOOL_RANK).toBeGreaterThan(SEARCH_TOOL_RANK);
    expect(FIND_REPLACE_TOOL_RANK).toBeLessThan(0);
    item!.onSelect(null);
    render(<>{item!.help}</>);
    expect(screen.getByRole('link', { name: 'Help' }).getAttribute('href')).toBe(
      '/help/findAndReplace',
    );
  });

  it('steps aside while a phone peeks', () => {
    renderHook(() => useFindReplaceTool(EDITOR));
    act(() => setFindReplace({ peeking: true }));
    expect(last().items[0]!.stepAside).toBe(true);
  });

  it('loads its view when opened', async () => {
    renderHook(() => useFindReplaceTool(EDITOR));
    const ctx: ToolViewContext = { back: vi.fn(), close: vi.fn(), sheet: true, nest: vi.fn() };
    render(<>{last().items[0]!.view!(ctx)}</>);
    expect(await screen.findByText('Find & Replace panel sheet')).toBeTruthy();
  });
});

describe('useFindReplaceTool: Alt+Shift+F', () => {
  it('opens Tools at it with the caret asked into Find, claiming the key', () => {
    renderHook(() => useFindReplaceTool(EDITOR));
    setFindReplace({ peeking: true });
    const e = chord();
    expect(e.defaultPrevented).toBe(true);
    expect(door.opened).toEqual(['find-replace']);
    expect(readFindReplace()).toMatchObject({ focusAsk: 1, peeking: false });
  });

  it('works from its own fields, to find the selection again', () => {
    renderHook(() => useFindReplaceTool(EDITOR));
    document.body.innerHTML = '<div data-find-replace=""><input id="f" /></div>';
    chord(document.getElementById('f')!);
    expect(door.opened).toEqual(['find-replace']);
  });

  it('leaves the key alone in another text field, a menu, a dialog, or once taken', () => {
    renderHook(() => useFindReplaceTool(EDITOR));
    document.body.innerHTML =
      '<input id="other" /><div data-menu-surface=""><button id="m">x</button></div>';
    chord(document.getElementById('other')!);
    chord(document.getElementById('m')!);
    modal.open = true;
    chord();
    modal.open = false;
    const taken = new KeyboardEvent('keydown', {
      code: 'KeyF',
      altKey: true,
      shiftKey: true,
      cancelable: true,
    });
    taken.preventDefault();
    window.dispatchEvent(taken);
    chord(document.body, { code: 'KeyG' });
    expect(door.opened).toEqual([]);
  });

  it('listens for nothing when shortcuts are off, presenting, or not offered', () => {
    const { rerender } = renderHook((p) => useFindReplaceTool(p), {
      initialProps: { ...EDITOR, shortcuts: false },
    });
    chord();
    rerender({ ...EDITOR, presenting: true });
    chord();
    rerender(EMBED);
    chord();
    expect(door.opened).toEqual([]);
    rerender(FIND_ONLY);
    chord();
    expect(door.opened).toEqual(['find-replace']);
  });
});

describe('useFindReplaceTool: Cmd+F on a Mac, Ctrl+F elsewhere', () => {
  const opensFrom = (target: EventTarget) => {
    const e = cmdF(target);
    expect(e.defaultPrevented).toBe(true);
    expect(door.opened).toEqual(['find-replace']);
    door.opened.length = 0;
  };

  for (const apple of [true, false]) {
    describe(apple ? 'on a Mac' : 'on Windows and Linux', () => {
      beforeEach(() => {
        platform.apple = apple;
      });

      it('opens it on the canvas with the caret asked into Find, never the browser find', () => {
        renderHook(() => useFindReplaceTool(EDITOR));
        setFindReplace({ peeking: true });
        opensFrom(document.body);
        expect(readFindReplace()).toMatchObject({ focusAsk: 1, peeking: false });
      });

      it('opens it from inside a text field: a label being edited, a comment, a menu, its own Find', () => {
        renderHook(() => useFindReplaceTool(EDITOR));
        document.body.innerHTML =
          '<div contenteditable="true" id="label"></div><textarea id="comment"></textarea>' +
          '<div data-menu-surface=""><button id="m">x</button></div>' +
          '<div data-find-replace=""><input id="find" /></div>';
        for (const id of ['label', 'comment', 'm', 'find']) opensFrom(document.getElementById(id)!);
      });

      it('opens it find-only for a Participant, a Viewer and the Community', () => {
        renderHook(() => useFindReplaceTool(FIND_ONLY));
        opensFrom(document.body);
        expect(last().items[0]!.description).toBe('Find text on this tab or every tab.');
      });

      it('holds with Keyboard Shortcuts off', () => {
        renderHook(() => useFindReplaceTool({ ...EDITOR, shortcuts: false }));
        opensFrom(document.body);
      });

      it('is matched on the letter typed, or the place where the layout types no Latin letter', () => {
        renderHook(() => useFindReplaceTool(EDITOR));
        opensFrom(document.body);
        const shifted = cmdF(document.body, { key: 'F' });
        expect(shifted.defaultPrevented).toBe(true);
        door.opened.length = 0;
        // Cyrillic: the key at F types а.
        expect(cmdF(document.body, { key: 'а', code: 'KeyF' }).defaultPrevented).toBe(true);
        door.opened.length = 0;
        // Dvorak: the key at F types u, and f is elsewhere.
        expect(cmdF(document.body, { key: 'u', code: 'KeyF' }).defaultPrevented).toBe(false);
        expect(cmdF(document.body, { key: 'f', code: 'KeyY' }).defaultPrevented).toBe(true);
      });

      it('claims the key under a dialog or a presenting deck, opening nothing behind it', () => {
        const { rerender } = renderHook((p) => useFindReplaceTool(p), { initialProps: EDITOR });
        modal.open = true;
        expect(cmdF().defaultPrevented).toBe(true);
        modal.open = false;
        rerender({ ...EDITOR, presenting: true });
        expect(cmdF().defaultPrevented).toBe(true);
        expect(door.opened).toEqual([]);
      });
    });
  }

  it('leaves Ctrl+F on a Mac (the caret forward a letter) and Cmd+F elsewhere alone', () => {
    renderHook(() => useFindReplaceTool(EDITOR));
    document.body.innerHTML = '<textarea id="t"></textarea>';
    const t = document.getElementById('t')!;
    expect(
      chord(t, { key: 'f', altKey: false, shiftKey: false, ctrlKey: true }).defaultPrevented,
    ).toBe(false);
    platform.apple = false;
    cleanup();
    renderHook(() => useFindReplaceTool(EDITOR));
    expect(
      chord(t, { key: 'f', altKey: false, shiftKey: false, metaKey: true }).defaultPrevented,
    ).toBe(false);
    expect(door.opened).toEqual([]);
  });

  it('leaves the browser its find in an embed (no Tools)', () => {
    renderHook(() => useFindReplaceTool(EMBED));
    expect(cmdF().defaultPrevented).toBe(false);
    expect(door.opened).toEqual([]);
  });

  it('leaves a key already taken alone', () => {
    renderHook(() => useFindReplaceTool(EDITOR));
    const taken = new KeyboardEvent('keydown', { key: 'f', metaKey: true, cancelable: true });
    taken.preventDefault();
    window.dispatchEvent(taken);
    expect(door.opened).toEqual([]);
  });

  it('never takes Cmd/Ctrl+Shift+F or Cmd/Ctrl+Alt+F', () => {
    renderHook(() => useFindReplaceTool(EDITOR));
    expect(cmdF(document.body, { shiftKey: true }).defaultPrevented).toBe(false);
    expect(cmdF(document.body, { altKey: true }).defaultPrevented).toBe(false);
    expect(door.opened).toEqual([]);
  });
});
