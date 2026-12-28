// @vitest-environment jsdom

// The phone's Pages sheet in the editor (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "On a phone the tree
// is a sheet", sidebar-views.md "On a phone", Work Tracker 2020): it opens at full height, Filter by Label sits inside
// the Search field at its right-hand end, and it lists Pages alone, whatever view the desktop kept.
import { act, cleanup, fireEvent, renderHook, screen, within } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KnowledgeLabel } from '@liveknowledge/document';
import { EditorChromeContext, createEditorChromeStore } from '@/app/document/[id]/EditorContext';
import { chromeValue, renderInEditor } from '@/components/ask/test-chrome';
import { useSidebarViews } from '@/components/sidebar-views/useSidebarViews';
import { knowledgeSettingsStore } from '@/lib/knowledge-settings/knowledge-settings-store';
import { knowledgeSearch } from '@/lib/knowledge/search-open';
import { sidebarViewStore } from '@/lib/knowledge/sidebar-view-store';
import { labelFilterStore } from '@/lib/page-labels/label-selection-store';
import type { PageTreeActions } from './PageTree';
import { PageTreeSheet } from './PageTreeSheet';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const ENG: KnowledgeLabel = { id: 'lbl_eng', name: 'Engineering', colour: 'blue' };
const KEY = 'liveknowledge:sidebar-views:d1';
// The session's loaded pages, which Describe to Set Up in the sheet's foot reads.
const EDITOR = { loadedTabIds: new Set(['p1', 'p2']) };
const mount = (ui: ReactElement) => renderInEditor(ui, chromeValue('edit', EDITOR));

function actions(): PageTreeActions {
  return new Proxy({}, { get: () => vi.fn() }) as PageTreeActions;
}

function sheetProps(over: Partial<Parameters<typeof PageTreeSheet>[0]> = {}) {
  return {
    name: 'Handbook',
    tabs: [
      { id: 'p1', name: 'Release Process' },
      { id: 'p2', name: 'Hotfixes', parent: 'p1' },
    ],
    activeId: 'p1',
    opened: new Set(['p1']),
    onSetOpen: vi.fn(),
    canEdit: true,
    actions: actions(),
    ...over,
  } as Parameters<typeof PageTreeSheet>[0];
}

const openSheet = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Pages' }));
  return screen.getByRole('dialog', { name: 'Pages' });
};

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      onchange: null,
      dispatchEvent: () => false,
    }),
  });
});
beforeEach(() => {
  knowledgeSettingsStore.setLabels('d1', [ENG]);
  labelFilterStore.reset();
  sidebarViewStore.reset();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the phone’s Pages sheet', () => {
  it('opens at full height on the first tap, no drag needed', () => {
    mount(<PageTreeSheet {...sheetProps()} />);
    const sheet = openSheet();
    expect(sheet.hasAttribute('data-bottom-sheet-full')).toBe(true);
    expect(sheet.style.height).toContain('100dvh');
    expect(sheet.className).not.toContain('max-h-[60dvh]');
  });

  it('puts Filter by Label inside the Search field at its right-hand end, with no row of its own', async () => {
    mount(<PageTreeSheet {...sheetProps()} />);
    const sheet = openSheet();
    const field = sheet.querySelector<HTMLElement>('[data-knowledge-search-field]')!;
    const [door, trailing] = [...field.children] as HTMLElement[];
    expect(door!.getAttribute('aria-label')).toBe('Search');
    const button = within(trailing!).getByRole('button', { name: 'Filter by Label' });
    // A 36 px tile in the 44 px field, its tap area grown to a finger's.
    expect(button.className).toMatch(/\bh-9\b/);
    expect(button.className).toContain('touch-target');
    expect(button.className).toContain('relative');
    // No Pages heading and no heading row for it.
    expect(sheet.querySelector('[data-pages-heading-row]')).toBeNull();
    expect(within(sheet).queryByText('Pages', { selector: 'p' })).toBeNull();
    // It opens the label filter, and a label chosen there shows on the button and in the bar.
    const search = vi.spyOn(knowledgeSearch, 'open');
    fireEvent.click(button);
    expect(search).not.toHaveBeenCalled();
    const menu = await screen.findByRole('menu');
    fireEvent.click(within(menu).getByRole('menuitemcheckbox', { name: /Engineering/ }));
    const on = await within(field).findByRole('button', { name: 'Filter by Label, 1 on' });
    expect(on.className).toContain('bg-brand-50');
    expect(on.className).toContain('dark:bg-brand-500/15');
    // The count is beside the tag, inside the tile, never a badge over the field's border.
    expect(on.textContent).toBe('1');
    expect(on.querySelector('.absolute')).toBeNull();
    expect(within(sheet).getByRole('group', { name: 'Label Filter' })).toBeTruthy();
    // The search door still opens search.
    fireEvent.click(door!);
    expect(search).toHaveBeenCalledOnce();
  });

  it('with no labels, the Search field is the field alone', () => {
    knowledgeSettingsStore.setLabels('d1', []);
    mount(<PageTreeSheet {...sheetProps()} />);
    const sheet = openSheet();
    expect(within(sheet).queryByRole('button', { name: /Filter by Label/ })).toBeNull();
    const trailing = sheet.querySelector<HTMLElement>('[data-knowledge-search-trailing]')!;
    expect(trailing.childElementCount).toBe(0);
    expect(trailing.className).toContain('empty:hidden');
  });

  it('has no Pages / Recent switch and lists Pages, even where the desktop kept Recent', () => {
    localStorage.setItem(KEY, JSON.stringify({ view: 'recent' }));
    mount(<PageTreeSheet {...sheetProps()} />);
    const sheet = openSheet();
    expect(within(sheet).queryByRole('tablist')).toBeNull();
    expect(within(sheet).queryByRole('tab')).toBeNull();
    expect(within(sheet).getByRole('tree', { name: 'Pages' })).toBeTruthy();
    expect(
      within(sheet)
        .getAllByRole('treeitem')
        .map((r) => r.textContent),
    ).toEqual([expect.stringContaining('Release Process'), expect.stringContaining('Hotfixes')]);
    // A page renamed from the sheet leaves the desktop's choice alone.
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ view: 'recent' });
  });

  it('draws the quick filters on a row of their own under Search', () => {
    const quick = { filter: 'all' as const, counts: { due: 2, waiting: 0 }, onFilter: vi.fn() };
    mount(<PageTreeSheet {...sheetProps({ quick })} />);
    const sheet = openSheet();
    const chips = within(sheet).getByRole('group', { name: 'Show pages' });
    expect(chips.closest('[data-knowledge-search-field]')).toBeNull();
    expect(
      within(chips)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Due2']);
  });
});

// The desktop's side (useSidebarViews, which the sidebar reads and the phone's sheet host no longer calls): the view
// it kept is still Recent, with the switch's two views.
describe('a Recent kept on the desktop', () => {
  it('is still the desktop’s view, its switch offering Pages and Recent', () => {
    localStorage.setItem(KEY, JSON.stringify({ view: 'recent' }));
    const store = createEditorChromeStore(chromeValue('edit', EDITOR));
    const wrapper = ({ children }: { children: ReactNode }) => (
      <EditorChromeContext.Provider value={store}>{children}</EditorChromeContext.Provider>
    );
    const { result } = renderHook(() => useSidebarViews(), { wrapper });
    expect(result.current.views).toEqual(['pages', 'recent']);
    expect(result.current.view).toBe('recent');
    act(() => result.current.setView('pages'));
    expect(result.current.view).toBe('pages');
  });
});
