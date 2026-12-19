// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  ChromeToolsItem,
  ToolViewContext,
} from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';

// Find & Replace's row in Tools and its key (docs/specs/007-editor/find-and-replace.md "Where it sits", "Share
// roles"): offered to an Editor alone, in Find after Search, kept open, stepping aside while a phone peeks, its view
// loaded when opened; Alt+Shift+F opens it, but never from another text field, a menu or a dialog.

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
vi.mock('@/components/primitives/HelpArticleLink', () => ({
  HelpArticleLink: ({ article }: { article: string }) => <a href={`/help/${article}`}>Help</a>,
}));
vi.mock('./FindReplacePanel', () => ({
  FindReplacePanel: ({ sheet }: { sheet: boolean }) => (
    <p>Find & Replace panel {sheet ? 'sheet' : 'popover'}</p>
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

beforeEach(() => {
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
  it('publishes no row when not offered (a Participant, a Viewer, the Community, an embed)', () => {
    renderHook(() => useFindReplaceTool({ offered: false, shortcuts: true }));
    expect(last()).toEqual({ key: FIND_REPLACE_TOOL_ID, items: [] });
  });

  it('publishes its row in Find after Search, kept open, with its Help', () => {
    renderHook(() => useFindReplaceTool({ offered: true, shortcuts: true }));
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
    renderHook(() => useFindReplaceTool({ offered: true, shortcuts: true }));
    act(() => setFindReplace({ peeking: true }));
    expect(last().items[0]!.stepAside).toBe(true);
  });

  it('loads its view when opened', async () => {
    renderHook(() => useFindReplaceTool({ offered: true, shortcuts: true }));
    const ctx: ToolViewContext = { back: vi.fn(), close: vi.fn(), sheet: true, nest: vi.fn() };
    render(<>{last().items[0]!.view!(ctx)}</>);
    expect(await screen.findByText('Find & Replace panel sheet')).toBeTruthy();
  });
});

describe('useFindReplaceTool: Alt+Shift+F', () => {
  it('opens Tools at it with the caret asked into Find, claiming the key', () => {
    renderHook(() => useFindReplaceTool({ offered: true, shortcuts: true }));
    setFindReplace({ peeking: true });
    const e = chord();
    expect(e.defaultPrevented).toBe(true);
    expect(door.opened).toEqual(['find-replace']);
    expect(readFindReplace()).toMatchObject({ focusAsk: 1, peeking: false });
  });

  it('works from its own fields, to find the selection again', () => {
    renderHook(() => useFindReplaceTool({ offered: true, shortcuts: true }));
    document.body.innerHTML = '<div data-find-replace=""><input id="f" /></div>';
    chord(document.getElementById('f')!);
    expect(door.opened).toEqual(['find-replace']);
  });

  it('leaves the key alone in another text field, a menu, a dialog, or once taken', () => {
    renderHook(() => useFindReplaceTool({ offered: true, shortcuts: true }));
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
      initialProps: { offered: true, shortcuts: false },
    });
    chord();
    rerender({ offered: false, shortcuts: true });
    chord();
    expect(door.opened).toEqual([]);
    rerender({ offered: true, shortcuts: true });
    chord();
    expect(door.opened).toEqual(['find-replace']);
  });
});
