import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Folder } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { folderCountLabel } from '../words';
import { Explorer } from './Explorer';
import { hintOf } from '../test/hint';

const folder = (id: string, parentId: string | null = null): Folder => ({
  id,
  name: id,
  parentId,
  teamId: null,
  ownerId: 'user_me',
  createdAt: 1,
  updatedAt: 1,
});

describe('folderCountLabel', () => {
  const words = { lowerOne: 'plan', lowerMany: 'plans' };
  it('reads as the panel always did', () => {
    expect(folderCountLabel(2, 5, words)).toBe('2 folders · 5 plans');
    expect(folderCountLabel(1, 1, words)).toBe('1 folder · 1 plan');
    expect(folderCountLabel(0, 0, words)).toBe('0 plans');
    expect(folderCountLabel(0, undefined, words)).toBe('Folder');
    expect(folderCountLabel(0, 1000, words)).toBe('1000+ plans');
  });
});

describe('folder cards on the Explorer page', () => {
  beforeEach(() => localStorage.removeItem('liveworkspace:explorer-view-mode'));

  it('show what is inside every folder from one request, with thumbnails drawn by the host', async () => {
    const folders = [folder('f1'), folder('f2'), folder('f3'), folder('sub', 'f1')];
    const items = [
      ...[1, 2, 3, 4, 5].map((i) => makeItem(i, { folderId: 'f1' })),
      makeItem(6, { folderId: 'f2' }),
    ];
    const index = createFakeIndex({ items, folders });
    const renderThumbnail = vi.fn((item: { id: string }) => <i data-thumb={item.id} />);
    render(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        renderThumbnail={renderThumbnail}
      />,
    );
    await waitFor(() =>
      expect(document.querySelectorAll('[data-prism-paper]').length).toBeGreaterThan(0),
    );
    // One across every app; f3, with none, is not asked again.
    await waitFor(() => expect(index.count('folderPreviews')).toBe(1));
    const asked = index.calls.filter((c) => c.method === 'folderPreviews');
    expect(asked[0]!.args[1]).toEqual({});
    const f1 = document.querySelector('[data-folder-card="f1"]')!;
    // Five items and a subfolder: the newest three stand as papers, and the pocket counts them all.
    await waitFor(() => expect(f1.querySelectorAll('[data-thumb]')).toHaveLength(3));
    expect(f1.querySelector('[data-folder-count]')!.textContent).toBe('1 folder · 5 files');
    expect(document.querySelector('[data-folder-card="f3"] [data-folder-count]')!.textContent).toBe(
      'Empty',
    );
  });
});

describe('rows and cards', () => {
  beforeEach(() => localStorage.setItem('liveworkspace:explorer-view-mode', 'list'));

  it("count a folder row's items as well as its subfolders, from one request for the rows shown", async () => {
    const folders = [folder('f1'), folder('f2'), folder('sub', 'f1')];
    const items = [1, 2, 3, 4, 5].map((i) => makeItem(i, { folderId: 'f1' }));
    const index = createFakeIndex({ items, folders });
    render(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
      />,
    );
    await waitFor(() =>
      expect(
        document.querySelector('[data-folder-row="f1"] [data-folder-count]')?.textContent,
      ).toBe('61 folder · 5 files'),
    );
    expect(
      await hintOf(document.querySelector('[data-folder-row="f1"] [data-folder-count]')!),
    ).toBe('1 folder · 5 files');
    // An empty folder shows no pill and its muted glyph; holding nothing of any app's, it is never asked again.
    expect(document.querySelector('[data-folder-row="f2"] [data-folder-count]')).toBeNull();
    expect(
      document.querySelector('[data-folder-row="f2"] [data-folder-glyph="empty"]'),
    ).toBeTruthy();
    expect(
      document.querySelector('[data-folder-row="f1"] [data-folder-glyph="stack"]'),
    ).toBeTruthy();
    expect(index.count('folderPreviews')).toBe(1);
  });

  it("box the host's snapshot on a row, and fall back to the kind's icon when it draws none", async () => {
    const items = [makeItem(1), makeItem(2, { app: 'livediagram', kind: 'canvas' })];
    const index = createFakeIndex({ items });
    render(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        renderThumbnail={(item, size) =>
          item.app === 'liveplanner' ? <i data-thumb={`${item.id}:${size}`} /> : null
        }
      />,
    );
    await waitFor(() => expect(document.querySelector('[data-thumb="item-1:row"]')).toBeTruthy());
    expect(document.querySelector('[data-item-row="item-2"] [data-thumb]')).toBeNull();
    expect(document.querySelector('[data-item-row="item-2"] svg')).toBeTruthy();
  });
});

describe("a folder with only other apps' items", () => {
  beforeEach(() => localStorage.removeItem('liveworkspace:explorer-view-mode'));

  // Owner, 2026-12-09: no app filter. In an app, a folder of other apps' items shows them as its own.
  it('shows them on its card and lists them inside, in an app', async () => {
    const folders = [folder('f1')];
    const items = [1, 2, 3].map((i) =>
      makeItem(i, { folderId: 'f1', app: 'liveplanner', kind: 'plan' }),
    );
    const index = createFakeIndex({ items, folders });
    render(
      <Explorer
        app="livediagram"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
      />,
    );
    await waitFor(() =>
      expect(document.querySelector('[data-folder-card="f1"] [data-prism-paper]')).toBeTruthy(),
    );
    expect(document.querySelector('[data-folder-card="f1"]')!.hasAttribute('data-tinted')).toBe(
      true,
    );
    // One previews request, across every app.
    expect(index.count('folderPreviews')).toBe(1);
  });
});
