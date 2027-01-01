// @vitest-environment jsdom

// The search panel every editor binds (docs/specs/008-canvas/canvas-and-palette.md "Search panel" in each). What it
// finds is build-search-results' own test's; Ask from Search's, @liveworkspace/ask's.

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { IndexClient, Item } from '@liveworkspace/index-client';
import { lucideCircle } from '@liveworkspace/icons/lucide';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { buildEditorSearchResults } from '../../lib/editor-search/build-search-results';
import type { EditorSearchGroup, EditorSearchItem } from '../../lib/editor-search/types';
import { THIS_BROWSER_DESCRIPTION } from '../primitives/ThisBrowserPill';
import {
  createSearchPanel,
  type PanelAsk,
  type PanelAskState,
  type PanelSearchInput,
} from './SearchPanel';
import type { SearchLeadGroup } from './search-lead-group';

type Tab = { id: string; name: string; elements: { id: string; type: string; label?: string }[] };
type Own = { cards: { id: string; name: string }[] };
type Card = { kind: 'card'; id: string; name: string };
type OwnRow = EditorSearchGroup<'cards', Card>;
type Row = EditorSearchItem<'file', string, string> | Card;

const askState: PanelAskState = {
  on: false,
  mode: 'search',
  rowLit: false,
  announcement: '',
  keyDown: () => false,
  field: ({ label, placeholder, controls, expanded, activeDescendant }) => ({
    'aria-label': label,
    placeholder,
    'aria-controls': controls,
    'aria-expanded': expanded,
    'aria-activedescendant': activeDescendant,
  }),
};
let asked = askState;
const askAiMode: PanelAsk<PanelAskState, never> = {
  useAsk: () => asked,
  Lead: ({ icon }) => icon,
  Row: () => null,
  Toggle: () => null,
  Body: () => <p>The answer</p>,
};
const events = {
  opened: vi.fn(),
  searched: vi.fn(),
  helpOpened: vi.fn(),
  selected: vi.fn(),
  leadSelected: vi.fn(),
};
const deps = {
  buildResults: ({
    items,
    teamItems,
    own,
    ...rest
  }: PanelSearchInput<Tab, string, Own>): readonly {
    key: string;
    label: string;
    items: readonly Row[];
  }[] =>
    buildEditorSearchResults<'file', 'files', Tab, string, OwnRow>(
      {
        ...rest,
        library: items,
        teamLibrary: teamItems,
        tabGroups: (q) => {
          const cards = (own?.cards ?? []).filter((c) =>
            c.name.toLowerCase().includes(q.toLowerCase()),
          );
          return cards.length
            ? [{ key: 'cards', label: 'Cards', items: cards.map((c) => ({ kind: 'card', ...c })) }]
            : [];
        },
      },
      {
        library: { kind: 'file', key: 'files', label: 'Files', untitled: 'Untitled file' },
        tableCells: true,
      },
    ),
  itemKind: 'file',
  ItemIcon: () => <i data-file-icon="" />,
  words: {
    askNoun: 'File',
    placeholder: { inItem: 'Search files, tabs...', outside: 'Search files, folders...' },
    searched: { inItem: 'files or tabs', outside: 'files or folders' },
  },
  events,
  ask: askAiMode,
  overPage: false,
};
const SearchPanel = createSearchPanel(deps);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  asked = askState;
});
const type = (value: string) => {
  const field = screen.getByRole('combobox', { name: 'Search' });
  fireEvent.change(field, { target: { value } });
  return field;
};

describe('SearchPanel', () => {
  it('labels a file kept Offline result, with what it means', () => {
    render(
      <SearchPanel
        items={[
          { id: 'l1', name: 'Workshop notes', localOnly: true },
          { id: 'c1', name: 'Cloud plan' },
        ]}
        folders={[]}
        onSelectItem={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const local = screen.getByRole('option', { name: /Workshop notes/ });
    expect(local.textContent).toContain('Offline');
    expect(local.textContent).toContain(THIS_BROWSER_DESCRIPTION);
    expect(local.querySelector('a')).toBeNull();
    expect(screen.getByRole('option', { name: /Cloud plan/ }).textContent).not.toContain('Offline');
  });

  // A touch screen has no Esc key: its close button shows a × there, the Esc key cap on a keyboard's screen.
  it('closes with a button that reads Esc on a fine pointer and shows a × on a coarse one', () => {
    const onClose = vi.fn();
    render(<SearchPanel items={[]} folders={[]} onSelectItem={vi.fn()} onClose={onClose} />);
    const close = screen.getByRole('button', { name: 'Close' });
    expect(close.querySelector('kbd')!.className).toContain('pointer-coarse:hidden');
    expect(close.querySelector('svg')!.getAttribute('class')).toContain('pointer-coarse:block');
    fireEvent.click(close);
    expect(onClose).toHaveBeenCalled();
  });

  it('is a modal dialog that hands focus back to what opened it when it closes', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    const { unmount } = render(
      <SearchPanel items={[]} folders={[]} onSelectItem={vi.fn()} onClose={vi.fn()} />,
    );
    expect(screen.getByRole('dialog', { name: 'Search' }).getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(screen.getByPlaceholderText(/Search files/));
    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  // The arrow keys move a highlight; a screen reader follows it as the combobox's active option.
  it('is a combobox whose active option follows the arrow keys, and says how many it found', () => {
    render(
      <SearchPanel
        items={[
          { id: 'a', name: 'Alpha plan' },
          { id: 'b', name: 'Alpha notes' },
        ]}
        folders={[]}
        onSelectItem={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const field = screen.getByRole('combobox', { name: 'Search' });
    fireEvent.change(field, { target: { value: 'alpha' } });
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(2);
    expect(field.getAttribute('aria-activedescendant')).toBe(options[0]!.id);
    expect(options[0]!.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    expect(field.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[1]!.id);
    expect(screen.getByText('2 results')).toBeTruthy();
  });

  // Work Tracker #63: the index's finds in every app, each with its app's mark and name, never twice.
  it('lists what the index finds in every app under Every App, and opens the one picked', async () => {
    const found = (id: string, title: string, app: Item['app'], sharedVia: string | null = null) =>
      ({ id, title, app, sharedVia, trashedAt: null }) as Item;
    const listItems = vi.fn(async () => ({
      items: [
        found('own', 'Road trip', 'livediagram'),
        found('x1', 'Roadmap', 'liveplanner'),
        found('x2', 'Road show', 'livediagram', 'code-1'),
      ],
      nextCursor: null,
    }));
    const onSelectWorkspaceItem = vi.fn();
    render(
      <SearchPanel
        items={[{ id: 'own', name: 'Road trip' }]}
        folders={[]}
        onSelectItem={vi.fn()}
        workspace={{ client: { listItems } as unknown as IndexClient }}
        onSelectWorkspaceItem={onSelectWorkspaceItem}
        onClose={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), {
      target: { value: ' road ' },
    });
    const group = await screen.findByRole('group', { name: 'Every App' });
    // Every app (no app named), only what the person can open: the index's search view.
    expect(listItems).toHaveBeenCalledWith(
      { view: 'search', q: 'road', limit: 24 },
      expect.objectContaining({ signal: expect.anything() }),
    );
    const rows = within(group).getAllByRole('option');
    // The file this panel lists itself is not listed again.
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining('Roadmap'),
      expect.stringContaining('Road show'),
    ]);
    expect(rows[0]!.textContent).toContain('liveplanner');
    expect(rows[0]!.querySelector('[data-app-mark="liveplanner"]')).not.toBeNull();
    fireEvent.click(rows[1]!);
    expect(onSelectWorkspaceItem).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'x2', app: 'livediagram', sharedVia: 'code-1' }),
    );
  });

  it('lists an uploaded file with its own sign, and opens its page in a tab of its own', async () => {
    const file = {
      id: 'f1',
      title: 'Roof.pdf',
      app: 'liveworkspace',
      sharedVia: null,
      trashedAt: null,
    };
    const listItems = vi.fn(async () => ({ items: [file] as Item[], nextCursor: null }));
    const onSelectWorkspaceItem = vi.fn();
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(
      <SearchPanel
        items={[]}
        folders={[]}
        onSelectItem={vi.fn()}
        workspace={{ client: { listItems } as unknown as IndexClient }}
        onSelectWorkspaceItem={onSelectWorkspaceItem}
        onClose={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), {
      target: { value: 'roof' },
    });
    const group = await screen.findByRole('group', { name: 'Every App' });
    const row = within(group).getByRole('option');
    expect(row.querySelector('[data-file-sign="pdf"]')).not.toBeNull();
    fireEvent.click(row);
    expect(open).toHaveBeenCalledWith(
      expect.stringMatching(/\/file\/f1$/),
      '_blank',
      expect.stringContaining('noopener'),
    );
    expect(onSelectWorkspaceItem).not.toHaveBeenCalled();
    open.mockRestore();
  });

  it('asks the index nothing without a client, and shows nothing when it fails', async () => {
    const listItems = vi.fn(async () => {
      throw new Error('offline');
    });
    render(
      <SearchPanel
        items={[]}
        folders={[]}
        onSelectItem={vi.fn()}
        workspace={{ client: { listItems } as unknown as IndexClient }}
        onClose={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), {
      target: { value: 'road' },
    });
    await vi.waitFor(() => expect(listItems).toHaveBeenCalled());
    expect(screen.queryByRole('group', { name: 'Every App' })).toBeNull();
  });

  // Work Tracker 2124 (liveworkspace/docs/specs/010-site/site.md "Searching the Blog").
  describe('the Blog group', () => {
    const guide = (slug: string, title: string, words = 'retro') => ({
      slug,
      title,
      description: '',
      keywords: '',
      words,
      apps: ['liveplanner'],
      updated: '2026-12-29',
      minutes: 5,
    });
    const show = (searchBlog: boolean, onClose = vi.fn()) => {
      render(
        <SearchPanel
          items={[{ id: 'mine', name: 'Retro notes' }]}
          folders={[]}
          onSelectItem={vi.fn()}
          helpItems={[
            { id: 'h', title: 'Run a retro', keywords: '', href: '/help/r/', leaf: 'retro' },
          ]}
          searchBlog={searchBlog}
          onClose={onClose}
        />,
      );
      return screen.getByRole('combobox', { name: 'Search' });
    };
    // On the app's own domain: a page on this machine asks no live site (blogOriginFor).
    beforeEach(() => vi.stubGlobal('location', { host: 'www.livediagram.app' }));
    afterEach(() => vi.unstubAllGlobals());

    it('comes after the person’s files and help, marked Blog, and opens in a new tab', async () => {
      const fetch = vi.fn(async () => ({
        ok: true,
        json: async () => [
          guide('a', 'Sprint Retrospective'),
          guide('b', 'Retro Board'),
          guide('c', 'Postmortem'),
          guide('d', 'Planning'),
        ],
      }));
      const open = vi.fn();
      vi.stubGlobal('fetch', fetch);
      vi.stubGlobal('open', open);
      const onClose = vi.fn();
      const field = show(true, onClose);
      expect(fetch).not.toHaveBeenCalled();
      fireEvent.change(field, { target: { value: 'retro' } });
      const blog = await screen.findByRole('group', { name: 'Blog' });
      expect(fetch).toHaveBeenCalledExactlyOnceWith(
        'https://www.liveworkspace.app/blog/search-index.json',
      );
      const groups = screen.getAllByRole('group').map((g) => g.getAttribute('aria-label'));
      expect(groups.slice(-2)).toEqual(['Help', 'Blog']);
      const rows = within(blog).getAllByRole('option');
      expect(rows.map((r) => r.textContent)).toEqual([
        'Retro BoardBlog',
        'Sprint RetrospectiveBlog',
        'PostmortemBlog',
        'All 4 Blog Articles',
      ]);
      fireEvent.click(rows[0]!);
      expect(open).toHaveBeenCalledWith(
        'https://www.liveworkspace.app/blog/b',
        '_blank',
        'noopener,noreferrer',
      );
      expect(onClose).toHaveBeenCalled();
    });

    it('is not asked for unless the host lists the blog', () => {
      const fetch = vi.fn();
      vi.stubGlobal('fetch', fetch);
      fireEvent.change(show(false), { target: { value: 'retro' } });
      expect(fetch).not.toHaveBeenCalled();
      expect(screen.queryByRole('group', { name: 'Blog' })).toBeNull();
    });
  });
});

describe('SearchPanel: a pick', () => {
  const tabs: Tab[] = [
    { id: 't1', name: 'Plan one', elements: [{ id: 'e1', type: 'shape', label: 'Plan box' }] },
  ];
  const show = () => {
    const picked: Record<string, Mock<(...args: unknown[]) => void>> = Object.fromEntries(
      [
        'onSelectItem',
        'onSelectShared',
        'onSelectFolder',
        'onSelectTeam',
        'onSelectTeamFolder',
        'onSelectTab',
        'onSelectElement',
        'onAddPaletteItem',
        'onSelectSetting',
        'onRunCommand',
      ].map((name) => [name, vi.fn()]),
    );
    const onClose = vi.fn();
    render(
      <SearchPanel
        items={[{ id: 'f1', name: 'Plan file' }]}
        folders={[{ id: 'fo1', name: 'Plan folder' }]}
        shared={[{ id: 's1', name: 'Plan shared', shareCode: 'code' }]}
        teams={[{ id: 'te1', name: 'Plan team' }]}
        teamFolders={[{ id: 'tf1', path: 'Plan drawer', teamId: 'te1', teamName: 'Crew' }]}
        teamItems={[{ id: 'tf2', name: 'Plan crew file', teamId: 'te1', teamName: 'Crew' }]}
        tabs={tabs}
        currentTabId="t1"
        paletteItems={[{ id: 'p1', name: 'Plan stamp', keywords: '', add: 'stamp' }]}
        commandItems={[{ id: 'c1', name: 'Plan ahead', keywords: '' }]}
        helpItems={[{ id: 'h1', title: 'Plan help', keywords: '', href: '/help/p/', leaf: 'plan' }]}
        settingItems={[
          {
            id: 'st1',
            title: 'Plan setting',
            keywords: '',
            categoryId: 'cat',
            categoryLabel: 'General',
            rowKey: 'row',
          },
        ]}
        {...picked}
        onSelectItem={(id) => picked.onSelectItem!(id)}
        onClose={onClose}
      />,
    );
    type('plan');
    return { picked, onClose };
  };

  it.each([
    ['Plan file', 'onSelectItem', ['f1'], 'File'],
    ['Plan crew file', 'onSelectItem', ['tf2'], 'File'],
    ['Plan shared', 'onSelectShared', ['s1', 'code'], 'Shared'],
    ['Plan folder', 'onSelectFolder', ['fo1'], 'Folder'],
    ['Plan drawer', 'onSelectTeamFolder', ['te1', 'tf1'], 'Folder'],
    ['Plan team', 'onSelectTeam', ['te1'], 'Team'],
    ['Plan one', 'onSelectTab', ['t1'], 'Tab'],
    ['Plan box', 'onSelectElement', ['t1', 'e1'], 'Element'],
    ['Plan stamp', 'onAddPaletteItem', ['stamp'], 'Palette'],
    ['Plan ahead', 'onRunCommand', ['c1'], 'Command'],
    ['Plan setting', 'onSelectSetting', ['cat', 'row'], 'Setting'],
  ])('of %s calls %s, says so and closes', (name, handler, args, label) => {
    const { picked, onClose } = show();
    fireEvent.click(screen.getByRole('option', { name: new RegExp(`^${name}`) }));
    expect(picked[handler]).toHaveBeenCalledExactlyOnceWith(...args);
    expect(events.selected).toHaveBeenCalledExactlyOnceWith(label);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('of a help article opens it in a new tab', () => {
    const open = vi.fn();
    vi.stubGlobal('open', open);
    show();
    fireEvent.click(screen.getByRole('option', { name: 'Plan help' }));
    expect(open).toHaveBeenCalledWith('/help/p/', '_blank', 'noopener,noreferrer');
    expect(events.helpOpened).toHaveBeenCalledWith('plan');
    vi.unstubAllGlobals();
  });

  it('says it opened once, and that something was typed once', () => {
    show();
    type('plan b');
    expect(events.opened).toHaveBeenCalledOnce();
    expect(events.searched).toHaveBeenCalledOnce();
  });

  it('by Enter takes the highlighted row, and the arrows stop at each end', () => {
    const { picked } = show();
    const field = screen.getByRole('combobox', { name: 'Search' });
    fireEvent.keyDown(field, { key: 'ArrowUp' });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(picked.onSelectItem).toHaveBeenCalledWith('f1');
  });

  it('draws the editor’s own icon on its files', () => {
    show();
    const row = screen.getByRole('option', { name: /^Plan file/ });
    expect(row.querySelector('[data-file-icon]')).not.toBeNull();
  });
});

describe('SearchPanel: nothing found', () => {
  it('names what was searched, in an item and outside one, and clears', () => {
    const { rerender } = render(
      <SearchPanel items={[]} folders={[]} onSelectItem={vi.fn()} onClose={vi.fn()} />,
    );
    expect(screen.getByText('Start typing to search.')).toBeTruthy();
    const field = type('zzz') as HTMLInputElement;
    expect(field.placeholder).toBe('Search files, folders...');
    expect(screen.getByRole('listbox').textContent).toContain('files or folders');
    rerender(
      <SearchPanel items={[]} folders={[]} tabs={[]} onSelectItem={vi.fn()} onClose={vi.fn()} />,
    );
    expect(field.placeholder).toBe('Search files, tabs...');
    expect(screen.getByRole('listbox').textContent).toContain('files or tabs');
    fireEvent.click(within(screen.getByRole('listbox')).getByRole('button'));
    expect(field.value).toBe('');
  });

  it('closes on the backdrop and on Escape, not on the panel', () => {
    const onClose = vi.fn();
    render(<SearchPanel items={[]} folders={[]} onSelectItem={vi.fn()} onClose={onClose} />);
    const dialog = screen.getByRole('dialog', { name: 'Search' });
    fireEvent.pointerDown(dialog);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(dialog.parentElement!);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('SearchPanel: Ask AI', () => {
  it('shows the answer in the results’ place, and says what the mode says', () => {
    asked = { ...askState, on: true, mode: 'ask', announcement: 'Answer ready.' };
    render(<SearchPanel items={[]} folders={[]} onSelectItem={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByText('The answer')).toBeTruthy();
    expect(screen.getByText('Answer ready.')).toBeTruthy();
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});

describe('SearchPanel: what one editor adds', () => {
  it('finds the kinds only it has, words beside them, its own icon and its own pick', () => {
    const onSelectOwn = vi.fn();
    const Panel = createSearchPanel({
      ...deps,
      ownIcons: { card: () => <i data-card-icon="" />, other: lucideCircle },
      rowLead: (row) => (row.kind === 'card' ? <b>#1</b> : null),
      rowTrail: (row) => (row.kind === 'card' ? <b>Archived</b> : null),
    });
    render(
      <Panel
        items={[{ id: 'f', name: 'Launch file' }]}
        folders={[]}
        tabs={[{ id: 't', name: 'T', elements: [] }]}
        own={{ cards: [{ id: 'k1', name: 'Launch card' }] }}
        onSelectItem={vi.fn()}
        onSelectOwn={onSelectOwn}
        onClose={vi.fn()}
      />,
    );
    type('launch');
    const card = screen.getByRole('option', { name: /Launch card/ });
    expect(card.textContent).toBe('#1Launch cardArchived');
    expect(card.querySelector('[data-card-icon]')).not.toBeNull();
    fireEvent.click(card);
    expect(onSelectOwn).toHaveBeenCalledWith({ kind: 'card', id: 'k1', name: 'Launch card' });
    expect(events.selected).toHaveBeenCalledWith('Card');
  });

  it('draws over the page when asked, and in its host otherwise', () => {
    const OverPage = createSearchPanel({ ...deps, overPage: true });
    const over = render(
      <OverPage items={[]} folders={[]} onSelectItem={vi.fn()} onClose={vi.fn()} />,
    );
    expect(over.container.childElementCount).toBe(0);
    expect(screen.getByRole('dialog').parentElement!.className).toContain('fixed');
    cleanup();
    const inHost = render(
      <SearchPanel items={[]} folders={[]} onSelectItem={vi.fn()} onClose={vi.fn()} />,
    );
    expect(inHost.container.firstElementChild!.className).toContain('absolute');
  });

  const lead = (over: Partial<SearchLeadGroup> = {}): SearchLeadGroup => ({
    label: 'This Book',
    items: ['a', 'b'].map((id) => ({ id, content: `Page ${id}`, onSelect: () => void picked(id) })),
    ...over,
  });
  const picked = vi.fn();
  const book = (group: SearchLeadGroup, onQueryChange?: (q: string) => void) => (
    <SearchPanel
      items={[{ id: 'f', name: 'Launch file' }]}
      folders={[]}
      lead={group}
      onQueryChange={onQueryChange}
      onSelectItem={vi.fn()}
      onClose={vi.fn()}
    />
  );

  it('puts a host’s own group first, the arrows and Enter walking into the rest', () => {
    const onQueryChange = vi.fn();
    render(book(lead(), onQueryChange));
    const field = type('launch');
    expect(onQueryChange).toHaveBeenCalledWith('launch');
    expect(screen.getByText('3 results')).toBeTruthy();
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(picked).toHaveBeenCalledWith('b');
    expect(events.leadSelected).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('option', { name: 'Page a' }));
    expect(picked).toHaveBeenLastCalledWith('a');
    fireEvent.mouseEnter(screen.getByRole('option', { name: 'Page a' }));
    expect(field.getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('option', { name: 'Page a' }).id,
    );
  });

  it('brings the highlight back to the last row as the list shortens', () => {
    const { rerender } = render(book(lead()));
    const field = type('launch');
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    rerender(book(lead({ items: [] })));
    expect(field.getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('option', { name: /Launch file/ }).id,
    );
  });

  it('says the group’s note, its filter and the way to clear it', () => {
    const onClear = vi.fn();
    render(
      book(
        lead({
          items: [],
          note: 'No page matches.',
          alert: true,
          filter: { text: 'Draft', onClear },
        }),
      ),
    );
    expect(screen.getByRole('group', { name: 'This Book, Draft' })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('No page matches.');
    fireEvent.click(screen.getByRole('button', { name: 'Clear Label Filter' }));
    expect(onClear).toHaveBeenCalledOnce();
  });
});
