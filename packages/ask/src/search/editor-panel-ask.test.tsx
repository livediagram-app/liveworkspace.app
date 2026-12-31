// @vitest-environment jsdom

// Ask from Search (liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"; Work Tracker 1646): Tab with words typed
// asks the AI from the same field, what it may look through is what this panel's search could show, and the finds it
// cites open as their results do. Typing still only searches.

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { IndexClient, Item } from '@liveworkspace/index-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AskRequestBody } from '../index';

const route = vi.hoisted(() => ({
  bodies: [] as AskRequestBody[],
  reply: null as null | ((body: AskRequestBody) => unknown),
}));
vi.mock('../ui/ask-client', () => ({
  askSender: () => async (body: AskRequestBody, opts: { onDelta: (t: string) => void }) => {
    route.bodies.push(body);
    opts.onDelta('Looking at ');
    return route.reply!(body);
  },
}));

import {
  createSearchPanel,
  type PanelSearchInput,
} from '@liveworkspace/workbench/components/panels/SearchPanel';
import { buildEditorSearchResults } from '@liveworkspace/workbench/lib/editor-search/build-search-results';
import { editorPanelAsk } from './editor-panel-ask';

type Tab = { id: string; name: string; elements: { id: string; type: string }[] };
const SearchPanel = createSearchPanel({
  buildResults: ({ items, teamItems, ...rest }: PanelSearchInput<Tab, string, never>) =>
    buildEditorSearchResults<'document', 'documents', Tab, string, never>(
      { ...rest, library: items, teamLibrary: teamItems },
      {
        library: { kind: 'document', key: 'documents', label: 'Files', untitled: 'Untitled file' },
        tableCells: true,
      },
    ),
  itemKind: 'document',
  ItemIcon: () => null,
  words: {
    askNoun: 'Canvas',
    placeholder: { inItem: '', outside: '' },
    searched: { inItem: '', outside: '' },
  },
  events: { opened: vi.fn(), searched: vi.fn(), helpOpened: vi.fn(), selected: vi.fn() },
  ask: editorPanelAsk,
  overPage: false,
  heldInList: false,
});

afterEach(() => {
  cleanup();
  route.bodies = [];
  route.reply = null;
});

const docs = [
  { id: 'd1', name: 'Onboarding flow' },
  { id: 'd2', name: 'Payments' },
];

describe('Ask from Search in an editor’s panel', () => {
  it('Tab asks the words; the AI looks only at what search shows; Enter opens the find it cites', async () => {
    const onSelectDocument = vi.fn();
    const onClose = vi.fn();
    const listItems = vi.fn(async () => ({
      items: [
        {
          id: 'p1',
          title: 'Onboarding plan',
          app: 'liveplanner',
          trashedAt: null,
          sharedVia: null,
        } as Item,
      ],
      nextCursor: null,
    }));
    route.reply = (body) => ({
      type: 'done',
      text: 'The onboarding flow [1].',
      sources: [{ ...body.passages.find((p) => p.id === 'item:d1')!, number: 1 }],
      provider: 'built-in',
      model: 'm',
    });
    render(
      <SearchPanel
        items={docs}
        folders={[]}
        onSelectItem={onSelectDocument}
        workspace={{ client: { listItems } as unknown as IndexClient }}
        askAi={{ accountId: 'user_1' }}
        onClose={onClose}
      />,
    );
    const field = screen.getByRole('combobox', { name: 'Search' });
    fireEvent.change(field, { target: { value: 'onboarding flow' } });
    // The row names Tab; the highlight stays on the first result, so Enter still opens it.
    const row = screen.getByRole('option', { name: /Ask AI: “onboarding flow”/ });
    expect(row.getAttribute('aria-selected')).toBe('false');
    expect(row.textContent).toContain('Tab');
    expect(route.bodies).toHaveLength(0);

    await act(async () => void fireEvent.keyDown(field, { key: 'Tab' }));
    const ask = await screen.findByRole('combobox', { name: 'Ask AI' });
    expect(ask).toBe(field);
    expect(document.activeElement).toBe(field);
    const finds = await screen.findByRole('listbox', { name: 'Found' });
    expect(screen.getByText('Answer ready, 1 find.')).toBeTruthy();
    expect(finds.textContent).toContain('Onboarding flow');
    expect(finds.textContent).toContain('Canvas');
    // Only what the panel's search could show: this app's canvas for the word, and the index's find.
    expect(route.bodies[0]).toMatchObject({ question: 'onboarding flow', purpose: 'find' });
    expect(route.bodies[0]!.passages.map((p) => p.id)).toEqual(['item:d1', 'item:p1']);
    expect(listItems).toHaveBeenCalledWith(
      { view: 'search', q: 'onboarding', limit: 8 },
      expect.objectContaining({ signal: expect.anything() }),
    );

    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onSelectDocument).toHaveBeenCalledWith('d1');
    expect(onClose).toHaveBeenCalled();
  });

  it('Shift Tab goes back to search with the words kept', async () => {
    route.reply = () => ({
      type: 'done',
      text: 'None.',
      sources: [],
      provider: 'built-in',
      model: 'm',
    });
    render(
      <SearchPanel
        items={docs}
        folders={[]}
        onSelectItem={vi.fn()}
        askAi={{ accountId: 'user_1' }}
        onClose={vi.fn()}
      />,
    );
    const field = screen.getByRole('combobox', { name: 'Search' });
    fireEvent.change(field, { target: { value: 'payments' } });
    await act(async () => void fireEvent.keyDown(field, { key: 'Tab' }));
    await screen.findByRole('combobox', { name: 'Ask AI' });
    fireEvent.keyDown(field, { key: 'Tab', shiftKey: true });
    expect(await screen.findByRole('combobox', { name: 'Search' })).toBe(field);
    expect((field as HTMLInputElement).value).toBe('payments');
    expect(screen.getByRole('option', { name: /Payments/ })).toBeTruthy();
  });

  it('for a guest the row says to sign in, and Tab moves the focus as it always did', () => {
    render(
      <SearchPanel
        items={docs}
        folders={[]}
        onSelectItem={vi.fn()}
        askAi={{ accountId: null }}
        onClose={vi.fn()}
      />,
    );
    const field = screen.getByRole('combobox', { name: 'Search' });
    fireEvent.change(field, { target: { value: 'payments' } });
    const row = screen.getByRole('option', { name: /Sign in to ask AI/ });
    expect(row.getAttribute('aria-disabled')).toBe('true');
    fireEvent.keyDown(field, { key: 'Tab' });
    expect(screen.getByRole('combobox', { name: 'Search' })).toBe(field);
    expect(screen.queryByRole('listbox', { name: 'Found' })).toBeNull();
    expect(route.bodies).toHaveLength(0);
  });

  it('has no Ask AI without a door', () => {
    render(<SearchPanel items={docs} folders={[]} onSelectItem={vi.fn()} onClose={vi.fn()} />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), {
      target: { value: 'pay' },
    });
    expect(screen.queryByRole('option', { name: /Ask AI/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ask AI' })).toBeNull();
  });

  it('asks at a door of the host’s own', async () => {
    const ask = vi.fn(async () => ({ type: 'done' as const, text: 'Here.', found: [], by: null }));
    render(
      <SearchPanel
        items={docs}
        folders={[]}
        onSelectItem={vi.fn()}
        askAi={{ door: { unavailable: null, ask } }}
        onClose={vi.fn()}
      />,
    );
    const field = screen.getByRole('combobox', { name: 'Search' });
    fireEvent.change(field, { target: { value: 'payments' } });
    await act(async () => void fireEvent.keyDown(field, { key: 'Tab' }));
    expect(ask).toHaveBeenCalledWith('payments', expect.anything());
    expect(route.bodies).toHaveLength(0);
  });

  it('names an untitled find, and opens it as a pick of the workspace', async () => {
    const onSelectWorkspaceItem = vi.fn();
    route.reply = (body) => ({
      type: 'done',
      text: 'That one [1].',
      sources: [{ ...body.passages.find((p) => p.id === 'item:p1')!, number: 1 }],
      provider: 'built-in',
      model: 'm',
    });
    const item = { id: 'p1', title: '', app: 'liveplanner', trashedAt: null, sharedVia: 'code' };
    render(
      <SearchPanel
        items={docs}
        folders={[]}
        onSelectItem={vi.fn()}
        workspace={{
          client: {
            listItems: async () => ({ items: [item as Item], nextCursor: null }),
          } as unknown as IndexClient,
        }}
        onSelectWorkspaceItem={onSelectWorkspaceItem}
        askAi={{ accountId: 'user_1' }}
        onClose={vi.fn()}
      />,
    );
    const field = screen.getByRole('combobox', { name: 'Search' });
    fireEvent.change(field, { target: { value: 'payments' } });
    await act(async () => void fireEvent.keyDown(field, { key: 'Tab' }));
    await screen.findByRole('listbox', { name: 'Found' });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onSelectWorkspaceItem).toHaveBeenCalledWith({
      kind: 'workspace',
      id: 'p1',
      name: 'Untitled',
      app: 'liveplanner',
      sharedVia: 'code',
    });
  });
});
