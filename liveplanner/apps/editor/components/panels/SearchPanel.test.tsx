// @vitest-environment jsdom

// A search result for a project saved only in this browser carries the Offline pill as a
// plain label (docs/specs/006-project/offline-mode.md#offline-pill).

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { IndexClient, Item } from '@liveworkspace/index-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { THIS_BROWSER_DESCRIPTION } from '@liveworkspace/workbench/components/primitives/ThisBrowserPill';
import { SearchPanel } from './SearchPanel';

afterEach(cleanup);

describe('SearchPanel', () => {
  it('labels a project kept Offline result, with what it means', () => {
    render(
      <SearchPanel
        projects={[
          { id: 'l1', name: 'Workshop notes', localOnly: true },
          { id: 'c1', name: 'Cloud plan' },
        ]}
        folders={[]}
        onSelectProject={vi.fn()}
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
    render(<SearchPanel projects={[]} folders={[]} onSelectProject={vi.fn()} onClose={onClose} />);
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
      <SearchPanel projects={[]} folders={[]} onSelectProject={vi.fn()} onClose={vi.fn()} />,
    );
    expect(screen.getByRole('dialog', { name: 'Search' }).getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(screen.getByPlaceholderText(/Search plans/));
    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  // The arrow keys move a highlight; a screen reader follows it as the combobox's active option.
  it('is a combobox whose active option follows the arrow keys, and says how many it found', () => {
    render(
      <SearchPanel
        projects={[
          { id: 'a', name: 'Alpha plan' },
          { id: 'b', name: 'Alpha notes' },
        ]}
        folders={[]}
        onSelectProject={vi.fn()}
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

  // docs/specs/026-plan/items.md "Archive": an archived card is found, marked, and opens in its panel to restore.
  it('marks an archived card Archived and opens it when picked', () => {
    const card = (id: string, key: number, title: string, archived = false) =>
      ({
        id,
        type: 'task',
        key,
        rank: 'a',
        fields: { title, status: 'todo', ...(archived ? { archived: true } : {}) },
        rev: 1,
        createdAt: 0,
        updatedAt: key,
        createdBy: { id: 'p', name: 'P', color: '#000' },
        updatedBy: { id: 'p', name: 'P', color: '#000' },
      }) as never;
    const onSelectCard = vi.fn();
    render(
      <SearchPanel
        projects={[]}
        folders={[]}
        tabs={[{ id: 't1', name: 'Board', elements: [] }]}
        cards={{
          items: new Map([
            ['i1', card('i1', 1, 'Launch notes', true)],
            ['i2', card('i2', 2, 'Launch day')],
          ]),
        }}
        onSelectProject={vi.fn()}
        onSelectCard={onSelectCard}
        onClose={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), {
      target: { value: 'launch' },
    });
    const live = screen.getByRole('option', { name: /Launch day/ });
    const archived = screen.getByRole('option', { name: /Launch notes/ });
    expect(live.textContent).not.toContain('Archived');
    expect(archived.textContent).toContain('Archived');
    // After the live card.
    expect(live.compareDocumentPosition(archived) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(archived);
    expect(onSelectCard).toHaveBeenCalledWith('i1', null);
  });

  // Work Tracker #63: the index's finds in every app, each with its app's mark and name, never twice.
  it('lists what the index finds in every app under Every App, and opens the one picked', async () => {
    const found = (id: string, title: string, app: Item['app'], sharedVia: string | null = null) =>
      ({ id, title, app, sharedVia, trashedAt: null }) as Item;
    const listItems = vi.fn(async () => ({
      items: [
        found('own', 'Road trip', 'liveplanner'),
        found('x1', 'Roadmap', 'livedocuments'),
        found('x2', 'Road show', 'liveplanner', 'code-1'),
      ],
      nextCursor: null,
    }));
    const onSelectWorkspaceItem = vi.fn();
    render(
      <SearchPanel
        projects={[{ id: 'own', name: 'Road trip' }]}
        folders={[]}
        onSelectProject={vi.fn()}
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
    // The project this panel lists itself is not listed again.
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining('Roadmap'),
      expect.stringContaining('Road show'),
    ]);
    expect(rows[0]!.textContent).toContain('livedocuments');
    expect(rows[0]!.querySelector('[data-app-mark="livedocuments"]')).not.toBeNull();
    fireEvent.click(rows[1]!);
    expect(onSelectWorkspaceItem).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'x2', app: 'liveplanner', sharedVia: 'code-1' }),
    );
  });

  it('asks the index nothing without a client, and shows nothing when it fails', async () => {
    const listItems = vi.fn(async () => {
      throw new Error('offline');
    });
    render(
      <SearchPanel
        projects={[]}
        folders={[]}
        onSelectProject={vi.fn()}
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
});
