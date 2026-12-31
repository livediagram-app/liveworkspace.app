// @vitest-environment jsdom

// A search result for a knowledgebase saved only in this browser carries the Offline pill as a
// plain label (docs/specs/006-document/offline-mode.md#offline-pill).

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { IndexClient, Item } from '@liveworkspace/index-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THIS_BROWSER_DESCRIPTION } from '@liveworkspace/workbench/components/primitives/ThisBrowserPill';
import { SearchPanel } from './SearchPanel';

afterEach(cleanup);

describe('SearchPanel', () => {
  it('labels a knowledgebase kept Offline result, with what it means', () => {
    render(
      <SearchPanel
        documents={[
          { id: 'l1', name: 'Workshop notes', localOnly: true },
          { id: 'c1', name: 'Cloud plan' },
        ]}
        folders={[]}
        onSelectDocument={vi.fn()}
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
    render(
      <SearchPanel documents={[]} folders={[]} onSelectDocument={vi.fn()} onClose={onClose} />,
    );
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
      <SearchPanel documents={[]} folders={[]} onSelectDocument={vi.fn()} onClose={vi.fn()} />,
    );
    expect(screen.getByRole('dialog', { name: 'Search' }).getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(screen.getByPlaceholderText(/Search knowledgebases/));
    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  // The arrow keys move a highlight; a screen reader follows it as the combobox's active option.
  it('is a combobox whose active option follows the arrow keys, and says how many it found', () => {
    render(
      <SearchPanel
        documents={[
          { id: 'a', name: 'Alpha plan' },
          { id: 'b', name: 'Alpha notes' },
        ]}
        folders={[]}
        onSelectDocument={vi.fn()}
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
        found('own', 'Road trip', 'liveknowledge'),
        found('x1', 'Roadmap', 'livedesign'),
        found('x2', 'Road show', 'liveknowledge', 'code-1'),
      ],
      nextCursor: null,
    }));
    const onSelectWorkspaceItem = vi.fn();
    render(
      <SearchPanel
        documents={[{ id: 'own', name: 'Road trip' }]}
        folders={[]}
        onSelectDocument={vi.fn()}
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
    // The document this panel lists itself is not listed again.
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining('Roadmap'),
      expect.stringContaining('Road show'),
    ]);
    expect(rows[0]!.textContent).toContain('livedesign');
    expect(rows[0]!.querySelector('[data-app-mark="livedesign"]')).not.toBeNull();
    fireEvent.click(rows[1]!);
    expect(onSelectWorkspaceItem).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'x2', app: 'liveknowledge', sharedVia: 'code-1' }),
    );
  });

  it('asks the index nothing without a client, and shows nothing when it fails', async () => {
    const listItems = vi.fn(async () => {
      throw new Error('offline');
    });
    render(
      <SearchPanel
        documents={[]}
        folders={[]}
        onSelectDocument={vi.fn()}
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
          documents={[{ id: 'mine', name: 'Retro notes' }]}
          folders={[]}
          onSelectDocument={vi.fn()}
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
    beforeEach(() => vi.stubGlobal('location', { host: 'www.liveknowledge.app' }));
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
