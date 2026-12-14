import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Folder } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { matchAll, SEARCH_DEBOUNCE_MS, SEARCH_GROUP_MAX } from './match';
import {
  SearchPanel,
  type SearchEntry,
  type SearchPanelAskHook,
  type SearchPanelAskView,
} from './SearchPanel';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';

const folder = (id: string, name: string, teamId: string | null = null): Folder => ({
  id,
  name,
  parentId: null,
  teamId,
  ownerId: 'user_me',
  createdAt: 1,
  updatedAt: 1,
});

const entries: SearchEntry[] = [
  {
    id: 'filters',
    group: 'help',
    label: 'Filters and Search',
    href: 'https://lp/help/f/',
    newTab: true,
  },
  {
    id: 'notifications',
    group: 'settings',
    label: 'Notifications',
    href: '/explorer?settings=notifications',
  },
];

afterEach(() => vi.useRealTimers());

async function typeAndWait(text: string) {
  fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), { target: { value: text } });
  await act(async () => {
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
  });
  await act(async () => {});
}

describe('the Search panel', () => {
  it('finds items, folders, teams and entries, and opens the one picked', async () => {
    vi.useFakeTimers();
    const index = createFakeIndex({
      items: [makeItem(1, { title: 'Roadmap 2026' }), makeItem(2, { title: 'Budget' })],
      folders: [folder('f1', 'Roadmaps'), folder('f2', 'Road trips', 't1'), folder('f3', 'Other')],
    });
    const onOpen = vi.fn();
    const onClose = vi.fn();
    render(
      <SearchPanel
        client={index.client}
        itemHref={(i) => `/open/${i.id}`}
        teams={[{ id: 't1', name: 'Road Crew' }]}
        entries={entries}
        onOpen={onOpen}
        onClose={onClose}
      />,
    );
    await act(async () => {});
    await typeAndWait('road');
    const options = screen.getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['Roadmap 2026', 'Roadmaps', 'Road tripsin Road Crew', 'Road Crew']);
    // The first result is highlighted; Enter opens it.
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Search' }), { key: 'ArrowDown' });
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Search' }), { key: 'Enter' });
    expect(onOpen).toHaveBeenCalledWith('/explorer/folder?id=f1');
    expect(onClose).toHaveBeenCalled();
  });

  // design-principles.md: Enter and the arrows confirm or move through an input method's word first.
  it('leaves Enter and the arrows to an input method composing a word', async () => {
    vi.useFakeTimers();
    const index = createFakeIndex({ items: [makeItem(1, { title: 'Roadmap 2026' })] });
    const onOpen = vi.fn();
    render(
      <SearchPanel
        client={index.client}
        itemHref={(i) => `/open/${i.id}`}
        teams={[]}
        entries={entries}
        onOpen={onOpen}
        onClose={() => {}}
      />,
    );
    await act(async () => {});
    await typeAndWait('road');
    const field = screen.getByRole('combobox', { name: 'Search' });
    fireEvent.keyDown(field, { key: 'ArrowDown', isComposing: true });
    fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(field, { key: 'Enter', keyCode: 229 });
    expect(onOpen).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onOpen).toHaveBeenCalledWith('/open/item-1');
  });

  it('asks the index once the typing pauses, and only for the app given', async () => {
    vi.useFakeTimers();
    const index = createFakeIndex({ items: [makeItem(1, { title: 'Plan' })] });
    render(
      <SearchPanel
        client={index.client}
        app="liveplanner"
        itemHref={(i) => `/open/${i.id}`}
        onOpen={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const field = screen.getByRole('combobox', { name: 'Search' });
    for (const text of ['p', 'pl', 'pla']) fireEvent.change(field, { target: { value: text } });
    await typeAndWait('plan');
    const searches = index.calls.filter((c) => c.method === 'listItems');
    expect(searches).toHaveLength(1);
    expect(searches[0]!.args[0]).toMatchObject({
      view: 'search',
      q: 'plan',
      app: 'liveplanner',
      limit: SEARCH_GROUP_MAX,
    });
    expect(index.count('listFolders')).toBe(1);
  });

  it('keeps the first result highlighted when an arrow is pressed before the results arrive', async () => {
    vi.useFakeTimers();
    const index = createFakeIndex({ items: [makeItem(1, { title: 'Plan' })] });
    const onOpen = vi.fn();
    render(
      <SearchPanel
        client={index.client}
        itemHref={(i) => `/open/${i.id}`}
        onOpen={onOpen}
        onClose={vi.fn()}
      />,
    );
    await act(async () => {});
    const field = screen.getByRole('combobox', { name: 'Search' });
    fireEvent.change(field, { target: { value: 'plan' } });
    // Still waiting for the pause in typing: nothing to move through yet.
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    await typeAndWait('plan');
    expect(screen.getByRole('option', { name: /Plan/ }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onOpen).toHaveBeenCalledWith('/open/item-1');
  });

  it('opens a help article in a new tab', async () => {
    vi.useFakeTimers();
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    render(
      <SearchPanel
        client={createFakeIndex().client}
        itemHref={(i) => `/open/${i.id}`}
        entries={entries}
        onOpen={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    await typeAndWait('filters');
    fireEvent.click(screen.getByRole('option', { name: /Filters and Search/ }));
    expect(open).toHaveBeenCalledWith('https://lp/help/f/', '_blank', 'noopener,noreferrer');
    open.mockRestore();
  });

  it('is a listbox only while it has results: its hints are plain text a screen reader reads', async () => {
    vi.useFakeTimers();
    render(
      <SearchPanel
        client={createFakeIndex().client}
        itemHref={(i) => `/open/${i.id}`}
        entries={entries}
        onOpen={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(screen.getByText('Start typing to search.')).toBeTruthy();
    await typeAndWait('zzzz');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(screen.getByText('Nothing matches “\u2068zzzz\u2069”.')).toBeTruthy();
    await typeAndWait('filters');
    expect(screen.getByRole('listbox', { name: 'Results' })).toBeTruthy();
  });
});

describe('matchAll', () => {
  it('keeps every word, leading matches first, at most the group’s cap', () => {
    const names = ['A road', 'Road one', 'Roads', 'Nothing'];
    expect(matchAll(names, ['road'], (n) => n)).toEqual(['Road one', 'Roads', 'A road']);
    const many = Array.from({ length: 50 }, (_, i) => `Road ${i}`);
    expect(matchAll(many, ['road'], (n) => n)).toHaveLength(SEARCH_GROUP_MAX);
  });

  it('runs over a large list well within a frame', () => {
    const folders = Array.from({ length: 20_000 }, (_, i) => `Folder number ${i} of many`);
    const spent = cpuMsOf(() => matchAll(folders, ['number', 'zzz'], (n) => n));
    expect(spent).toBeLessThan(cpuBudgetMs(50));
  });
});

describe('the Search panel’s Ask AI mode', () => {
  // Ask from Search (liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"): the host's mode gets the panel's keys
  // first, and what the panel's search could show for any words; in Ask AI its answer takes the results' place.
  it('hands a host’s Ask AI mode its keys, its field and what its search could show', async () => {
    vi.useFakeTimers();
    const index = createFakeIndex({
      items: [makeItem(1, { title: 'Roadmap 2026' })],
      folders: [folder('f1', 'Roadmaps'), folder('f2', 'Road trips', 't1')],
    });
    const onOpen = vi.fn();
    const seen = { input: null as null | Parameters<SearchPanelAskHook>[0] };
    const keyDown = vi.fn();
    const useAsk: SearchPanelAskHook = (input) => {
      seen.input = input;
      const [mode, setMode] = useState<'search' | 'ask'>('search');
      const view: SearchPanelAskView = {
        mode,
        rowLit: false,
        announcement: mode === 'ask' ? 'Ask AI.' : '',
        keyDown: (e) => {
          keyDown(e.key);
          if (e.key !== 'Tab') return false;
          e.preventDefault();
          setMode('ask');
          return true;
        },
        field: (base) => ({ 'aria-label': mode === 'ask' ? 'Ask AI' : base.label }),
        lead: (icon) => <span data-testid="lead">{icon}</span>,
        row: (
          <div role="option" aria-selected={false}>
            Ask AI row
          </div>
        ),
        toggle: <button type="button">Ask AI</button>,
        body: <p>The answer</p>,
      };
      return view;
    };
    render(
      <SearchPanel
        client={index.client}
        app="liveplanner"
        itemHref={(i) => `/open/${i.id}`}
        teams={[{ id: 't1', name: 'Road Crew' }]}
        entries={entries}
        onOpen={onOpen}
        onClose={() => {}}
        useAsk={useAsk}
      />,
    );
    await act(async () => {});
    await typeAndWait('road');
    expect(screen.getByTestId('lead')).toBeTruthy();
    expect(screen.getAllByRole('option')[0]!.textContent).toBe('Ask AI row');
    expect(seen.input).toMatchObject({ query: 'road', count: 4 });
    const local = seen.input!.local('road');
    expect(local.map((r) => [r.key, r.kind, r.hint])).toEqual([
      ['folder:f1', 'Folder', undefined],
      ['folder:f2', 'Folder', 'in Road Crew'],
      ['team:t1', 'Team', undefined],
    ]);
    expect(seen.input!.local('filters').map((r) => r.kind)).toEqual(['Help Article']);
    local[0]!.open();
    expect(onOpen).toHaveBeenCalledWith('/explorer/folder?id=f1');
    const items = seen.input!.index('roadmap', new AbortController().signal);
    await act(async () => {});
    expect((await items).map((r) => [r.key, r.kind])).toEqual([['item:item-1', 'Plan']]);
    const field = screen.getByRole('combobox', { name: 'Search' });
    fireEvent.keyDown(field, { key: 'Tab' });
    expect(keyDown).toHaveBeenCalledWith('Tab');
    expect(screen.getByText('The answer')).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Ask AI' })).toBe(field);
    expect(screen.getByText('Ask AI.')).toBeTruthy();
  });
});
