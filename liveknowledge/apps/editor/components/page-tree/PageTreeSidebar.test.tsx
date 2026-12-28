// @vitest-environment jsdom

// The page tree's sidebar and its phone sheet (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The page
// tree"): the knowledgebase's name, New Page at the foot, the collapse to a rail, the brand tint's contrast.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccessLevel } from '@liveknowledge/api-schema';
import { contrastRatio, MAX_KNOWLEDGEBASE_PAGES } from '@liveknowledge/document';
import { resolveEditorCapabilities } from '@/lib/editor-capabilities';
import type { PageTreeActions } from './PageTree';
import { PageTreeSheet } from './PageTreeSheet';
import {
  PEEK_CLOSE_MS,
  PEEK_OPEN_MS,
  PageTreeSidebar,
  type PageTreeSidebarProps,
} from './PageTreeSidebar';
import { SLIDE_MS } from '@/lib/ui/use-slide-out';
import { PAGE_TREE_RAIL_WIDTH, PAGE_TREE_TOUCH_ROW, PAGE_TREE_WIDTH } from './page-tree-view';
import { PAGE_TREE_WIDTH_KEY } from './page-tree-width';
import { resetSidebarWidthStores } from '@liveworkspace/workbench/hooks/ui/useSidebarWidth';
import type { SidebarViews } from '@/components/sidebar-views/useSidebarViews';
import type { PagesQuick } from './usePageTreeModel';

const TABS = [
  { id: 'a', name: 'Start Here' },
  { id: 'b', name: 'Release Process', parent: 'a' },
];

function actions(): PageTreeActions {
  return {
    onSelect: vi.fn(),
    onRename: vi.fn(),
    onAdd: vi.fn(),
    onDuplicate: vi.fn(),
    onDelete: vi.fn(),
    onMove: vi.fn(),
    onStep: vi.fn(),
    onIndent: vi.fn(),
    onOutdent: vi.fn(),
    onCopyLink: vi.fn(),
  };
}

// The head's menu, as the tree's host hands it (usePageTreeChrome): here a button that starts the rename, so the
// sidebar's own part (the name, and the field it becomes) is tested without the editor's store. The menu itself is
// components/knowledge-menu/KnowledgebaseMenu.test.tsx. A second button starts it as a name typed at the menu does.
const menu: NonNullable<PageTreeSidebarProps['menu']> = (head) =>
  head.onRename ? (
    <>
      <button type="button" onClick={() => head.onRename?.()}>
        {head.name}
      </button>
      <button type="button" onClick={() => head.onRename?.('T')}>
        Typed T
      </button>
    </>
  ) : (
    <p>{head.name}</p>
  );

// A name typed at the menu (Work Tracker 1376): the field opens holding the letters already typed, the caret after
// them, so the rest of the name carries on rather than replacing them.
function typesOnFromTheMenu(onRenameKnowledgebase: unknown) {
  fireEvent.click(screen.getByRole('button', { name: 'Typed T' }));
  const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Knowledgebase name' });
  expect(document.activeElement).toBe(field);
  expect(field.value).toBe('T');
  expect([field.selectionStart, field.selectionEnd]).toEqual([1, 1]);
  fireEvent.change(field, { target: { value: 'Team Handbook' } });
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(onRenameKnowledgebase).toHaveBeenCalledWith('Team Handbook');
  expect(screen.queryByRole('textbox', { name: 'Knowledgebase name' })).toBeNull();
}

function props(over: Partial<PageTreeSidebarProps> = {}): PageTreeSidebarProps {
  return {
    tabs: TABS,
    activeId: 'a',
    opened: new Set(TABS.map((t) => t.id)),
    onSetOpen: vi.fn(),
    canEdit: true,
    actions: actions(),
    name: 'Engineering',
    onRenameKnowledgebase: vi.fn(),
    menu,
    collapsed: false,
    onSetCollapsed: vi.fn(),
    top: 64,
    joined: true,
    ...over,
  };
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  resetSidebarWidthStores();
});

describe('PageTreeSidebar', () => {
  // liveworkspace/docs/specs/011-workbench/sidebar-width.md: the width this browser keeps, the handle at the open
  // tree's edge, and none on the rail.
  it('draws at the width kept in this browser, resized from its edge, and the rail has no handle', () => {
    localStorage.setItem(PAGE_TREE_WIDTH_KEY, '360');
    const { rerender } = render(<PageTreeSidebar {...props()} />);
    const aside = screen.getByRole('complementary', { name: 'Pages' });
    expect(aside.style.width).toBe('360px');
    const handle = within(aside).getByRole('separator', { name: 'Resize Pages' });
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    expect(aside.style.width).toBe('352px');
    expect(localStorage.getItem(PAGE_TREE_WIDTH_KEY)).toBe('352');
    fireEvent.doubleClick(handle);
    expect(aside.style.width).toBe(`${PAGE_TREE_WIDTH}px`);
    rerender(<PageTreeSidebar {...props({ collapsed: true })} />);
    expect(screen.queryByRole('separator')).toBeNull();
  });

  it('is the Pages landmark, 264px wide, measured as the docked sidebar', () => {
    render(<PageTreeSidebar {...props()} />);
    const aside = screen.getByRole('complementary', { name: 'Pages' });
    expect(aside.style.width).toBe(`${PAGE_TREE_WIDTH}px`);
    // What the page framing and Zoom to Fit measure, so the page centres beside it.
    expect(aside.hasAttribute('data-contents-sidebar')).toBe(true);
    // Joined to the menu box, it rises to the canvas's top.
    expect(aside.style.top).toBe('0px');
    expect(within(aside).getByText('Pages')).toBeTruthy();
    expect(within(aside).getByRole('tree', { name: 'Pages' })).toBeTruthy();
  });

  it('shows the name alone, as text, with no menu to host (an embed, a preview)', () => {
    render(<PageTreeSidebar {...props({ menu: undefined })} />);
    expect(screen.getByText('Engineering').tagName).toBe('P');
    expect(screen.queryByRole('button', { name: 'Engineering' })).toBeNull();
  });

  it('shows the knowledgebase’s name and renames it in place', () => {
    const p = props();
    render(<PageTreeSidebar {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Engineering' }));
    const field = screen.getByRole('textbox', { name: 'Knowledgebase name' });
    fireEvent.change(field, { target: { value: 'Platform' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(p.onRenameKnowledgebase).toHaveBeenCalledWith('Platform');
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('a rename started by typing at the menu keeps the letters typed and carries on after them', () => {
    const p = props();
    render(<PageTreeSidebar {...p} />);
    typesOnFromTheMenu(p.onRenameKnowledgebase);
  });

  it('a rename from the menu’s row opens on the name, all of it selected', () => {
    render(<PageTreeSidebar {...props()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Engineering' }));
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Knowledgebase name' });
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 'Engineering'.length]);
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(screen.queryByRole('textbox', { name: 'Knowledgebase name' })).toBeNull();
  });

  it('names an unnamed knowledgebase Untitled Knowledgebase', () => {
    render(<PageTreeSidebar {...props({ name: ' ' })} />);
    expect(screen.getByRole('button', { name: 'Untitled Knowledgebase' })).toBeTruthy();
  });

  it('adds a top-level page from New Page at its foot', () => {
    const p = props();
    render(<PageTreeSidebar {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'New Page' }));
    expect(p.actions.onAdd).toHaveBeenCalledWith();
  });

  it('disables New Page at the page limit, and says why', () => {
    const full = Array.from({ length: MAX_KNOWLEDGEBASE_PAGES }, (_, i) => ({
      id: `t${i}`,
      name: `P${i}`,
    }));
    render(<PageTreeSidebar {...props({ tabs: full, activeId: 't0', opened: new Set() })} />);
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'New Page' });
    expect(button.disabled).toBe(true);
    expect(document.getElementById(button.getAttribute('aria-describedby')!)?.textContent).toBe(
      'A knowledgebase holds 500 pages at most.',
    );
  });

  it('says why the rail’s New Page is disabled at the page limit', () => {
    const full = Array.from({ length: MAX_KNOWLEDGEBASE_PAGES }, (_, i) => ({
      id: `t${i}`,
      name: `P${i}`,
    }));
    render(
      <PageTreeSidebar
        {...props({ tabs: full, activeId: 't0', opened: new Set() })}
        collapsed
        joined={false}
      />,
    );
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'New Page' });
    expect(button.disabled).toBe(true);
    expect(document.getElementById(button.getAttribute('aria-describedby')!)?.textContent).toBe(
      'A knowledgebase holds 500 pages at most.',
    );
  });

  it('collapses to a rail with the way back, and no tree', () => {
    const p = props();
    const { rerender } = render(<PageTreeSidebar {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide Pages' }));
    expect(p.onSetCollapsed).toHaveBeenCalledWith(true);
    rerender(<PageTreeSidebar {...p} collapsed joined={false} />);
    const rail = screen.getByRole('complementary', { name: 'Pages' });
    expect(rail.style.width).toBe(`${PAGE_TREE_RAIL_WIDTH}px`);
    // The rail stands under the menu box rather than joined to it.
    expect(rail.style.top).toBe('64px');
    expect(screen.queryByRole('tree')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show Pages' }));
    expect(p.onSetCollapsed).toHaveBeenCalledWith(false);
  });

  it('slides the whole tree out over the page while a mouse rests on the rail, and back when it leaves', () => {
    vi.useFakeTimers();
    try {
      const p = props({ collapsed: true, joined: false });
      render(<PageTreeSidebar {...p} />);
      const rail = document.querySelector<HTMLElement>('[data-page-tree="rail"]')!;
      // Touch has no hover: a tap on the rail is not a peek.
      fireEvent.pointerEnter(rail, { pointerType: 'touch' });
      act(() => {
        vi.advanceTimersByTime(PEEK_OPEN_MS);
      });
      expect(document.querySelector('[data-page-tree-over="peek"]')).toBeNull();
      fireEvent.pointerEnter(rail, { pointerType: 'mouse' });
      act(() => {
        vi.advanceTimersByTime(PEEK_OPEN_MS);
      });
      const peek = document.querySelector<HTMLElement>('[data-page-tree-over="peek"]')!;
      expect(peek.style.width).toBe(`${PAGE_TREE_WIDTH}px`);
      // Over the page: the framing still measures the rail.
      expect(document.querySelectorAll('[data-contents-sidebar]')).toHaveLength(1);
      expect(within(peek).getByRole('tree')).toBeTruthy();
      fireEvent.pointerLeave(peek, { pointerType: 'mouse' });
      act(() => {
        vi.advanceTimersByTime(PEEK_CLOSE_MS);
      });
      // Sliding out, then gone.
      expect(peek.className.split(' ')).toContain('-translate-x-full');
      act(() => {
        vi.advanceTimersByTime(SLIDE_MS);
      });
      expect(document.querySelector('[data-page-tree-over="peek"]')).toBeNull();
      // Keep Pages Open opens the tree for good.
      fireEvent.pointerEnter(rail, { pointerType: 'mouse' });
      act(() => {
        vi.advanceTimersByTime(PEEK_OPEN_MS);
      });
      fireEvent.click(screen.getByRole('button', { name: 'Keep Pages Open' }));
      expect(p.onSetCollapsed).toHaveBeenCalledWith(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the peek out while a page is being renamed in it, and slides it back once that is done', () => {
    vi.useFakeTimers();
    try {
      const p = props({ collapsed: true, joined: false });
      render(<PageTreeSidebar {...p} />);
      fireEvent.pointerEnter(document.querySelector('[data-page-tree="rail"]')!, {
        pointerType: 'mouse',
      });
      act(() => {
        vi.advanceTimersByTime(PEEK_OPEN_MS);
      });
      const peek = document.querySelector<HTMLElement>('[data-page-tree-over="peek"]')!;
      fireEvent.doubleClick(within(peek).getByRole('treeitem', { name: 'Release Process' }));
      const field = within(peek).getByRole('textbox', { name: 'Page name' });
      fireEvent.change(field, { target: { value: 'Releases' } });
      fireEvent.pointerLeave(peek, { pointerType: 'mouse' });
      for (const ms of [PEEK_CLOSE_MS, PEEK_CLOSE_MS, SLIDE_MS])
        act(() => {
          vi.advanceTimersByTime(ms);
        });
      expect(field.isConnected).toBe(true);
      fireEvent.keyDown(field, { key: 'Enter' });
      expect(p.actions.onRename).toHaveBeenCalledWith('b', 'Releases');
      act(() => {
        vi.advanceTimersByTime(PEEK_CLOSE_MS);
      });
      act(() => {
        vi.advanceTimersByTime(SLIDE_MS);
      });
      expect(document.querySelector('[data-page-tree-over="peek"]')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens a folded tree on Pages for Rename Page, with the row’s field ready', async () => {
    const setView = vi.fn();
    const views: SidebarViews = { views: ['pages', 'recent'], view: 'pages', setView };
    function Host({ nonce }: { nonce: number }) {
      const [collapsed, setCollapsed] = useState(true);
      return (
        <PageTreeSidebar
          {...props({ onRevealActive, views })}
          collapsed={collapsed}
          onSetCollapsed={setCollapsed}
          renameNonce={nonce}
        />
      );
    }
    const onRevealActive = vi.fn();
    const { rerender } = render(<Host nonce={0} />);
    expect(screen.queryByRole('tree')).toBeNull();
    rerender(<Host nonce={1} />);
    expect(onRevealActive).toHaveBeenCalledOnce();
    expect(setView).toHaveBeenCalledWith('pages');
    const field = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Page name' });
    expect(field.value).toBe('Start Here');
  });

  it('opens the phone’s sheet for Rename Page', async () => {
    const { collapsed: _c, onSetCollapsed: _s, top: _t, joined: _j, menu: _m, ...p } = props();
    const { rerender } = render(<PageTreeSheet {...p} renameNonce={0} />);
    expect(screen.queryByRole('tree')).toBeNull();
    rerender(<PageTreeSheet {...p} renameNonce={1} />);
    expect(await screen.findByRole('textbox', { name: 'Page name' })).toBeTruthy();
  });

  it('keeps presses and the context menu from reaching the canvas under it', () => {
    const onPointerDown = vi.fn();
    render(
      <div onPointerDown={onPointerDown}>
        <PageTreeSidebar {...props()} />
      </div>,
    );
    fireEvent.pointerDown(screen.getByRole('complementary', { name: 'Pages' }));
    expect(onPointerDown).not.toHaveBeenCalled();
  });

  // docs/specs/030-knowledgebase/knowledgebases-and-pages.md "Share roles".
  describe.each(['edit', 'participate', 'view'] as AccessLevel[])('share roles: %s', (level) => {
    const may = resolveEditorCapabilities(level).editPages;
    it(`${may ? 'offers' : 'withholds'} New Page and the knowledgebase’s rename, open or collapsed`, () => {
      const p = props({ canEdit: may, onRenameKnowledgebase: may ? vi.fn() : undefined });
      const { rerender } = render(<PageTreeSidebar {...p} />);
      expect(screen.queryByRole('button', { name: 'New Page' }) !== null).toBe(may);
      expect(screen.queryByRole('button', { name: 'Engineering' }) !== null).toBe(may);
      // The name still reads, and the tree still collapses, whatever the role.
      expect(screen.getByText('Engineering')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Hide Pages' })).toBeTruthy();
      rerender(<PageTreeSidebar {...p} collapsed joined={false} />);
      expect(screen.queryByRole('button', { name: 'New Page' }) !== null).toBe(may);
    });
  });
});

// docs/specs/030-knowledgebase/sidebar-views.md "The switch" and "Pages" (Work Tracker 1692): Pages first; under the
// switch no Pages heading, the quick filters (Due, Waiting) leading the row instead.
describe('the views’ switch over the tree', () => {
  const views = (over: Partial<SidebarViews> = {}): SidebarViews => ({
    views: ['pages', 'recent'],
    view: 'pages',
    setView: vi.fn(),
    ...over,
  });
  const quick = (counts = { due: 2, waiting: 0 }): PagesQuick => ({
    filter: 'all',
    counts,
    onFilter: vi.fn(),
  });
  const heading = () => screen.queryByText('Pages', { selector: 'p' });

  it('leads with Pages, and has no Pages heading under it, the quick filters in its place', () => {
    render(<PageTreeSidebar {...props({ views: views(), quick: quick() })} />);
    const tabs = within(screen.getByRole('tablist', { name: 'Sidebar view' }))
      .getAllByRole('tab')
      .map((t) => t.textContent);
    expect(tabs).toEqual(['Pages', 'Recent']);
    expect(heading()).toBeNull();
    const chips = screen.getByRole('group', { name: 'Show pages' });
    expect(
      within(chips)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Due2']);
    // The tree keeps a little room under the switch.
    const area = document.querySelector<HTMLElement>('[data-page-tree-scroll]')!;
    expect(area.className.split(' ')).toContain('pt-1.5');
  });

  it('with no quick filter to show, draws nothing between the switch and the tree', () => {
    render(
      <PageTreeSidebar {...props({ views: views(), quick: quick({ due: 0, waiting: 0 }) })} />,
    );
    expect(heading()).toBeNull();
    expect(screen.queryByRole('group', { name: 'Show pages' })).toBeNull();
  });

  it('has no For You anywhere: not a tab, not a bell on the rail, no count on a phone (Work Tracker 1893)', () => {
    const { rerender } = render(<PageTreeSidebar {...props({ views: views() })} />);
    expect(screen.queryByRole('tab', { name: /For You/ })).toBeNull();
    rerender(<PageTreeSidebar {...props({ views: views(), collapsed: true, joined: false })} />);
    expect(screen.getByRole('button', { name: 'Show Pages' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /For You/ })).toBeNull();
    expect(document.querySelector('[data-rail-for-you]')).toBeNull();
    cleanup();
    render(<PageTreeSheet {...props()} />);
    expect(screen.getByRole('button', { name: 'Pages' })).toBeTruthy();
    expect(document.querySelector('[data-for-you-count]')).toBeNull();
  });

  it('switches to Recent from its tab', () => {
    const v = views();
    render(<PageTreeSidebar {...props({ views: v })} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Recent' }));
    expect(v.setView).toHaveBeenCalledWith('recent');
  });

  it('keeps the Pages heading where there is no switch, the quick filters under it', () => {
    render(<PageTreeSidebar {...props({ quick: quick() })} />);
    expect(heading()).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Show pages' })).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  // Work Tracker 2020 (sidebar-views.md "On a phone"): the phone has Pages alone, so no switch and no heading; the
  // desktop's sidebar keeps both views.
  it('in the phone sheet: no switch and no Pages heading, the quick filters on their own row', () => {
    render(<PageTreeSheet {...props({ quick: quick() })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }));
    const sheet = screen.getByRole('dialog', { name: 'Pages' });
    expect(within(sheet).queryByRole('tablist')).toBeNull();
    expect(within(sheet).queryByText('Pages', { selector: 'p' })).toBeNull();
    expect(within(sheet).getByRole('group', { name: 'Show pages' })).toBeTruthy();
    expect(within(sheet).getByRole('tree', { name: 'Pages' })).toBeTruthy();
    cleanup();
    render(<PageTreeSidebar {...props({ views: views(), quick: quick() })} />);
    expect(screen.getByRole('tablist', { name: 'Sidebar view' })).toBeTruthy();
  });
});

describe('PageTreeSheet', () => {
  it('opens the same tree in a sheet from the Pages button, its rows 44px tall', () => {
    render(<PageTreeSheet {...props()} />);
    expect(screen.queryByRole('tree')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }));
    const sheet = screen.getByRole('dialog', { name: 'Pages' });
    expect(within(sheet).getByText('Engineering')).toBeTruthy();
    const rows = within(sheet).getAllByRole('treeitem');
    expect(rows).toHaveLength(2);
    for (const row of rows) expect(row.style.height).toBe(`${PAGE_TREE_TOUCH_ROW}px`);
    expect(PAGE_TREE_TOUCH_ROW).toBeGreaterThanOrEqual(44);
    // On touch only the current page's row shows its buttons; the others open their menu on a long press.
    expect(within(sheet).getAllByRole('button', { name: /^Page Options for/ })).toHaveLength(1);
  });

  it('closes on Escape', () => {
    render(<PageTreeSheet {...props()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }));
    expect(screen.getByRole('dialog', { name: 'Pages' })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Pages' })).toBeNull();
  });

  it('renames from a name typed at the sheet’s menu, keeping the letters typed', () => {
    const p = props();
    render(<PageTreeSheet {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }));
    typesOnFromTheMenu(p.onRenameKnowledgebase);
    // The sheet stays: the rename is in its head.
    expect(screen.getByRole('dialog', { name: 'Pages' })).toBeTruthy();
  });

  it('leaves Escape to a row menu open inside it', () => {
    render(<PageTreeSheet {...props()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }));
    const sheet = screen.getByRole('dialog', { name: 'Pages' });
    fireEvent.click(within(sheet).getAllByRole('button', { name: /^Page Options for/ })[0]!);
    expect(document.querySelector('[role=menu]')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: 'Pages' })).toBeTruthy();
  });

  it('closes the open page’s parent by its chevron, and opens a closed page as it is chosen (Work Tracker 1622)', () => {
    const p = props({ activeId: 'b' });
    render(<PageTreeSheet {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }));
    const sheet = screen.getByRole('dialog', { name: 'Pages' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Collapse Start Here' }));
    expect(p.onSetOpen).toHaveBeenCalledWith('a', false);
    // The sheet stays: a chevron chooses no page.
    expect(screen.getByRole('dialog', { name: 'Pages' })).toBeTruthy();
    cleanup();

    const closed = props({ activeId: 'b', opened: new Set() });
    render(<PageTreeSheet {...closed} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }));
    fireEvent.click(screen.getByRole('treeitem', { name: 'Start Here' }));
    expect(closed.onSetOpen).toHaveBeenCalledWith('a', true);
    expect(closed.actions.onSelect).toHaveBeenCalledWith('a');
  });

  it('closes when a page is chosen or added', () => {
    const p = props();
    render(<PageTreeSheet {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }));
    fireEvent.click(screen.getByRole('treeitem', { name: 'Release Process' }));
    expect(p.actions.onSelect).toHaveBeenCalledWith('b');
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }));
    fireEvent.click(screen.getByRole('button', { name: 'New Page' }));
    expect(p.actions.onAdd).toHaveBeenCalledWith(undefined);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('gives a reader the tree with no New Page', () => {
    render(<PageTreeSheet {...props({ canEdit: false })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }));
    expect(screen.getByRole('tree', { name: 'Pages' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New Page' })).toBeNull();
  });
});

describe('the current page’s tint', () => {
  it('is brand-900 on brand-100, over 4.5:1', () => {
    // The suite runs from the editor's own folder.
    const theme = readFileSync(resolve('../../packages/tailwind-config/theme.css'), 'utf8');
    const colour = (step: number) =>
      new RegExp(`--color-brand-${step}:\\s*(#[0-9a-fA-F]{6})`).exec(theme)![1]!;
    expect(contrastRatio(colour(900), colour(100))).toBeGreaterThan(4.5);
    const row = readFileSync(resolve('components/page-tree/page-tree-row-styles.ts'), 'utf8');
    expect(row).toContain('bg-brand-100 font-medium text-brand-900');
  });
});

// Work Tracker 1459: a wheel or two-finger scroll over the pages scrolls them. The list area is the one box that
// scrolls; the tree inside is never a scroller of its own, whose overscroll-contain on a box that could not scroll
// swallowed every scroll over the rows in Chromium.
describe('the page list scrolls as one box', () => {
  const scrollers = (root: HTMLElement) =>
    [root, ...root.querySelectorAll<HTMLElement>('*')].filter((el) =>
      /\boverflow-(y-)?(auto|scroll)\b/.test(el.className),
    );

  it('in the sidebar: the list area alone, holding the tree', () => {
    render(<PageTreeSidebar {...props()} />);
    const aside = screen.getByRole('complementary', { name: 'Pages' });
    const tree = within(aside).getByRole('tree');
    expect(tree.className).not.toMatch(/overflow|overscroll/);
    const found = scrollers(aside);
    expect(found).toHaveLength(1);
    expect(found[0]!.hasAttribute('data-page-tree-scroll')).toBe(true);
    expect(found[0]!.contains(tree)).toBe(true);
    // At either end the scroll stops there, never moving the page behind.
    expect(found[0]!.className).toMatch(/\boverscroll-contain\b/);
  });

  it('in the phone sheet: its own area holding the tree, with no overscroll-contain of its own', () => {
    render(<PageTreeSheet {...props()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }));
    const sheet = screen.getByRole('dialog', { name: 'Pages' });
    const tree = within(sheet).getByRole('tree');
    expect(tree.className).not.toMatch(/overflow|overscroll/);
    const area = sheet.querySelector<HTMLElement>('[data-page-tree-scroll]')!;
    expect(area.contains(tree)).toBe(true);
    expect(area.className).not.toMatch(/overscroll/);
  });
});
