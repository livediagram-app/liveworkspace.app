// What a folder holds, at a glance (one-explorer.md "What a folder holds, at a glance", Work Tracker 1517): the app
// badges, the stacked and empty glyphs, the words they say, and the same parts on the cards and rows.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { App, Folder } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { Explorer } from './Explorer';
import {
  FolderAppBadges,
  FolderGlyph,
  folderInside,
  insidePhrase,
  type FolderInsideCounts,
} from './FolderInside';

const folder = (id: string, parentId: string | null = null): Folder => ({
  id,
  name: id,
  parentId,
  teamId: null,
  ownerId: 'user_me',
  createdAt: 1,
  updatedAt: 1,
});

const preview = (apps?: Partial<Record<App, number>>, itemCount = 0) => ({
  folderId: 'f',
  itemCount,
  items: [],
  ...(apps ? { apps } : {}),
});

describe('folderInside', () => {
  it('is unknown until the index says, unless the folder holds folders', () => {
    expect(folderInside(undefined, 0, 'liveplanner')).toEqual({
      apps: [],
      elsewhere: [],
      items: 0,
      signs: [],
      folders: 0,
      capped: false,
      empty: null,
    });
    expect(folderInside(undefined, 2, 'liveplanner').empty).toBe(false);
  });

  it("puts the host's app first, then the rest by count, and leaves out an app with none", () => {
    const inside = folderInside(
      preview({ livediagram: 1, livedocuments: 4, liveplanner: 2, livedesign: 4, livehuddle: 0 }),
      1,
      'liveplanner',
    );
    expect(inside.apps).toEqual([
      ['liveplanner', 2],
      ['livedocuments', 4],
      ['livedesign', 4],
      ['livediagram', 1],
    ]);
    expect(inside.items).toBe(11);
    expect(inside.empty).toBe(false);
  });

  it('is empty only with no item of any app and no folder', () => {
    expect(folderInside(preview({}), 0, 'liveplanner').empty).toBe(true);
    expect(folderInside(preview({}), 1, 'liveplanner').empty).toBe(false);
    expect(folderInside(preview({ livediagram: 1 }), 0, 'liveplanner').empty).toBe(false);
  });

  it('falls back to what is directly inside when the index sends no `apps`', () => {
    expect(folderInside(preview(undefined, 3), 0, 'liveplanner')).toMatchObject({
      apps: [],
      items: 3,
      empty: false,
    });
    expect(folderInside(preview(undefined, 0), 0, 'liveplanner').empty).toBe(true);
  });

  it("narrowed to one app, counts and badges only that app's items (Work Tracker 1681)", () => {
    const inside = folderInside(
      preview({ liveplanner: 1, livediagram: 1, livedocuments: 1 }),
      0,
      'liveplanner',
      ['liveplanner'],
    );
    expect(inside.apps).toEqual([['liveplanner', 1]]);
    expect(inside.elsewhere).toEqual([]);
    expect(inside.items).toBe(1);
    expect(inside.empty).toBe(false);
  });

  it("tells a folder of only other apps' items from a truly empty one (Work Tracker 2056)", () => {
    const others = folderInside(preview({ livediagram: 1, livedocuments: 3 }), 0, 'liveplanner', [
      'liveplanner',
    ]);
    expect(others).toMatchObject({ apps: [], items: 0, empty: false });
    expect(others.elsewhere).toEqual([
      ['livedocuments', 3],
      ['livediagram', 1],
    ]);
    expect(insidePhrase(others)).toBe('In other apps: 3 documents and 1 canvas');
    for (const chosen of [null, ['liveplanner'], ['liveplanner', 'livedesign']] as const)
      expect(folderInside(preview({}), 0, 'liveplanner', chosen)).toMatchObject({
        elsewhere: [],
        empty: true,
      });
    // Several chosen: one of theirs inside is enough, and the counts stay every app's.
    const several = folderInside(preview({ livediagram: 1, livedocuments: 3 }), 0, 'liveplanner', [
      'liveplanner',
      'livediagram',
    ]);
    expect(several.elsewhere).toEqual([]);
    expect(several.items).toBe(4);
    expect(
      folderInside(preview({ livedocuments: 1000 }), 0, 'liveplanner', ['liveplanner']).capped,
    ).toBe(true);
  });

  it('marks a count at the cap', () => {
    expect(folderInside(preview({ livediagram: 1000 }), 0, 'liveplanner').capped).toBe(true);
  });
});

describe('insidePhrase', () => {
  const counts = (over: Partial<FolderInsideCounts>): FolderInsideCounts => ({
    apps: [],
    signs: [],
    elsewhere: [],
    items: 0,
    folders: 0,
    capped: false,
    empty: null,
    ...over,
  });
  it('names each app by its kind, then the folders', () => {
    expect(
      insidePhrase(
        counts({
          apps: [
            ['livediagram', 3],
            ['livedocuments', 1],
          ],
          folders: 2,
        }),
      ),
    ).toBe('3 canvases, 1 document and 2 folders');
    expect(insidePhrase(counts({ apps: [['liveplanner', 1]] }))).toBe('1 plan');
    expect(insidePhrase(counts({ folders: 1 }))).toBe('1 folder');
    expect(insidePhrase(counts({}))).toBe('Empty');
    expect(insidePhrase(counts({ apps: [['liveplanner', 1000]], capped: true }))).toBe(
      'At least 1000 plans',
    );
  });
});

describe('FolderAppBadges', () => {
  const inside = (apps: [App, number][], folders = 0): FolderInsideCounts => ({
    apps,
    signs: [],
    elsewhere: [],
    items: apps.reduce((s, [, n]) => s + n, 0),
    folders,
    capped: false,
    empty: false,
  });

  it('draws nothing for a folder with no items', () => {
    const { container } = render(<FolderAppBadges inside={inside([], 2)} size="card" />);
    expect(container.innerHTML).toBe('');
  });

  it('shows up to three logos, then +N, named for a screen reader', () => {
    render(
      <FolderAppBadges
        size="row"
        inside={inside([
          ['liveplanner', 1],
          ['livediagram', 2],
          ['livedocuments', 1],
          ['livedesign', 1],
          ['liveknowledge', 1],
        ])}
      />,
    );
    const badges = screen.getByRole('img', {
      name: '1 plan, 2 canvases, 1 document, 1 design and 1 knowledgebase',
    });
    expect(
      [...badges.querySelectorAll('[data-folder-app]')].map((el) =>
        el.getAttribute('data-folder-app'),
      ),
    ).toEqual(['liveplanner', 'livediagram', 'livedocuments']);
    expect(badges.querySelector('[data-folder-apps-more="2"]')!.textContent).toBe('+2');
  });

  it('shows three logos and no +N for exactly three apps', () => {
    render(
      <FolderAppBadges
        size="pane"
        inside={inside([
          ['liveplanner', 1],
          ['livediagram', 1],
          ['livedocuments', 1],
        ])}
      />,
    );
    expect(document.querySelectorAll('[data-folder-app]')).toHaveLength(3);
    expect(document.querySelector('[data-folder-apps-more]')).toBeNull();
  });

  it('names what is inside in a hover card, counted through the folders inside', async () => {
    render(<FolderAppBadges size="card" inside={inside([['livediagram', 3]], 2)} />);
    fireEvent.pointerEnter(screen.getByRole('img').parentElement!, { pointerType: 'mouse' });
    expect((await screen.findByRole('tooltip')).textContent).toBe(
      '3 canvases and 2 folders, counted through every folder inside',
    );
    expect(screen.getAllByText('Counted through every folder inside.').length).toBeGreaterThan(0);
  });
});

describe('FolderGlyph', () => {
  it('stacks for a folder of folders, mutes an empty one, else the solid folder', () => {
    const { rerender } = render(<FolderGlyph inside={{ folders: 1, empty: false }} />);
    expect(document.querySelector('[data-folder-glyph="stack"]')).toBeTruthy();
    rerender(<FolderGlyph inside={{ folders: 0, empty: true }} />);
    expect(document.querySelector('[data-folder-glyph="empty"]')).toBeTruthy();
    rerender(<FolderGlyph inside={{ folders: 0, empty: null }} tone="text-brand-700" />);
    expect(document.querySelector('[data-folder-glyph="folder"]')!.className).toContain(
      'text-brand-700',
    );
  });
});

describe('on the Explorer', () => {
  beforeEach(() => localStorage.removeItem('liveworkspace:explorer-view-mode'));

  // A folder of a plan, with a subfolder holding a canvas and a document; an empty folder beside it.
  const data = () => {
    const folders = [folder('f1'), folder('sub', 'f1'), folder('bare')];
    const items = [
      makeItem(1, { folderId: 'f1' }),
      makeItem(2, { folderId: 'sub', app: 'livediagram', kind: 'canvas' }),
      makeItem(3, { folderId: 'sub', app: 'livedocuments', kind: 'document' }),
    ];
    return createFakeIndex({ items, folders });
  };

  it("badges a card with every app inside, the host's first", async () => {
    const index = data();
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
    const badges = await waitFor(() => {
      const el = document.querySelector('[data-folder-card="f1"] [data-folder-apps]');
      expect(el).toBeTruthy();
      return el!;
    });
    expect(badges.getAttribute('data-folder-apps')).toBe('livediagram liveplanner livedocuments');
    expect(badges.getAttribute('aria-label')).toBe('1 canvas, 1 plan, 1 document and 1 folder');
    // Its subfolder stands as a paper, in the stacked glyph's place when it holds folders itself.
    expect(
      document.querySelector('[data-folder-card="f1"] [data-prism-paper="folder"]'),
    ).toBeTruthy();
    // The empty one is the plain folder, its pocket saying so.
    const bare = document.querySelector('[data-folder-card="bare"]')!;
    expect(bare.querySelector('[data-folder-count]')!.textContent).toBe('Empty');
    expect(bare.hasAttribute('data-tinted')).toBe(false);
    expect(bare.querySelector('[data-prism-paper]')).toBeNull();
    expect(document.querySelector('[data-folder-card="bare"] [data-folder-apps]')).toBeNull();
  });

  // A folder holding 1 plan and 2 other files read 3 on This App (Work Tracker 1681).
  it("narrows a folder's count, papers and badges with the header's switch, and back", async () => {
    const index = createFakeIndex({
      folders: [folder('mix')],
      items: [
        makeItem(1, { folderId: 'mix' }),
        makeItem(2, { folderId: 'mix', app: 'livediagram', kind: 'canvas' }),
        makeItem(3, { folderId: 'mix', app: 'livedocuments', kind: 'document' }),
      ],
    });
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
    const card = () => document.querySelector('[data-folder-card="mix"]')!;
    const count = () => card().querySelector('[data-folder-count]')?.textContent;
    const badges = () =>
      card().querySelector('[data-folder-apps]')?.getAttribute('data-folder-apps');
    const tiles = () => card().querySelectorAll('[data-prism-paper]').length;
    const lastPreviews = () =>
      index.calls.filter((c) => c.method === 'folderPreviews').at(-1)!.args[1];
    await waitFor(() => expect(count()).toBe('3 files'));
    expect(badges()).toBe('liveplanner livediagram livedocuments');
    expect(tiles()).toBe(3);
    expect(lastPreviews()).toEqual({});

    // The header's Which apps picker (owner, 2026-12-12): one app ticked narrows the counts.
    fireEvent.click(screen.getByRole('button', { name: /^Which apps:/ }));
    fireEvent.click(await screen.findByRole('checkbox', { name: 'liveplanner' }));
    await waitFor(() => expect(count()).toBe('1 plan'));
    expect(badges()).toBe('liveplanner');
    expect(tiles()).toBe(1);
    // The same one request for the cards shown, asking for the app's.
    expect(lastPreviews()).toEqual({ app: 'liveplanner' });

    fireEvent.click(screen.getByRole('checkbox', { name: /^All Apps/ }));
    await waitFor(() => expect(count()).toBe('3 files'));
    expect(badges()).toBe('liveplanner livediagram livedocuments');
    expect(index.calls.filter((c) => c.method === 'folderPreviews')).toHaveLength(3);
  });

  // Narrowed to an app, a folder of other apps' files said Empty (Work Tracker 2056, a regression of 1517 by 1681).
  const othersOnly = () =>
    createFakeIndex({
      folders: [folder('others'), folder('deep'), folder('in', 'deep'), folder('bare')],
      items: [
        makeItem(1, { folderId: 'others', app: 'livediagram', kind: 'canvas' }),
        makeItem(2, { folderId: 'others', app: 'livedocuments', kind: 'document' }),
        makeItem(3, { folderId: 'others', app: 'livedocuments', kind: 'document' }),
        makeItem(4, { folderId: 'in', app: 'livedesign', kind: 'design' }),
        makeItem(5),
      ],
    });
  const narrowTo = async (...names: string[]) => {
    fireEvent.click(screen.getByRole('button', { name: /^Which apps:/ }));
    for (const name of names) fireEvent.click(await screen.findByRole('checkbox', { name }));
  };

  it("shows the other apps' logos on a folder with none of the chosen app's files, never the files", async () => {
    render(
      <Explorer
        app="liveplanner"
        client={othersOnly().client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        renderThumbnail={(item) => <i data-thumb={item.id} />}
      />,
    );
    const card = (id: string) => document.querySelector(`[data-folder-card="${id}"]`)!;
    await waitFor(() => expect(card('others').querySelector('[data-thumb]')).toBeTruthy());
    expect(document.querySelector('[data-folder-elsewhere]')).toBeNull();
    await narrowTo('liveplanner');
    const logos = await waitFor(() =>
      within(card('others') as HTMLElement).getByRole('img', {
        name: 'In other apps: 2 documents and 1 canvas',
      }),
    );
    expect(logos.getAttribute('data-folder-elsewhere')).toBe('livedocuments livediagram');
    expect(card('others').querySelector('[data-folder-count]')!.textContent).toBe('No plans');
    expect(card('others').querySelector('[data-prism-paper], [data-thumb]')).toBeNull();
    // Counted through its subfolder, whose paper steps aside.
    expect(
      card('deep').querySelector('[data-folder-elsewhere]')!.getAttribute('data-folder-elsewhere'),
    ).toBe('livedesign');
    expect(card('deep').querySelector('[data-folder-count]')!.textContent).toBe('1 folder');
    expect(card('deep').querySelector('[data-prism-paper]')).toBeNull();
    // Nothing at all inside is still Empty.
    expect(card('bare').querySelector('[data-folder-count]')!.textContent).toBe('Empty');
    expect(card('bare').querySelector('[data-folder-elsewhere]')).toBeNull();
  });

  it('never previews an unchosen app’s files with several apps chosen', async () => {
    render(
      <Explorer
        app="liveplanner"
        client={othersOnly().client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        renderThumbnail={(item) => <i data-thumb={item.id} />}
      />,
    );
    const thumbs = () =>
      [...document.querySelectorAll('[data-folder-card="others"] [data-thumb]')].map((el) =>
        el.getAttribute('data-thumb'),
      );
    await waitFor(() => expect(thumbs()).toHaveLength(3));
    await narrowTo('liveplanner', 'livediagram');
    await waitFor(() => expect(thumbs()).toEqual(['item-1']));
    expect(
      document.querySelector('[data-folder-card="deep"] [data-folder-elsewhere]'),
    ).toBeTruthy();
  });

  it('says what an opened folder holds from other apps, and Show All Apps lists it', async () => {
    const index = othersOnly();
    render(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'folder', id: 'others' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
      />,
    );
    await waitFor(() => expect(document.querySelector('[data-item-card]')).toBeTruthy());
    expect(index.count('folderPreviews')).toBe(0);
    await narrowTo('liveplanner');
    expect(await screen.findByText('No plans in this folder')).toBeTruthy();
    expect(screen.getByText('It holds 2 documents and 1 canvas from other apps.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show All Apps' }));
    await waitFor(() => expect(document.querySelector('[data-item-card]')).toBeTruthy());
    expect(index.count('folderPreviews')).toBe(1);
  });

  it('keeps a row’s glyph filled and badges it with the other apps', async () => {
    localStorage.setItem('liveworkspace:explorer-view-mode', 'details');
    render(
      <Explorer
        app="liveplanner"
        client={othersOnly().client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
      />,
    );
    await waitFor(() => expect(document.querySelector('[data-folder-row="others"]')).toBeTruthy());
    await narrowTo('liveplanner');
    await waitFor(() =>
      expect(
        document
          .querySelector('[data-folder-row="others"] [data-folder-apps]')
          ?.getAttribute('aria-label'),
      ).toBe('In other apps: 2 documents and 1 canvas'),
    );
    expect(
      document.querySelector('[data-folder-row="others"] [data-folder-glyph="folder"]'),
    ).toBeTruthy();
    expect(
      document.querySelector('[data-folder-row="bare"] [data-folder-glyph="empty"]'),
    ).toBeTruthy();
  });

  it('narrows the Details Size cell too', async () => {
    localStorage.setItem('liveworkspace:explorer-view-mode', 'details');
    const index = createFakeIndex({
      folders: [folder('mix')],
      items: [
        makeItem(1, { folderId: 'mix' }),
        makeItem(2, { folderId: 'mix', app: 'livediagram', kind: 'canvas' }),
      ],
    });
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
    const held = () =>
      document.querySelector('[data-folder-row="mix"] [data-folder-held]')?.textContent;
    await waitFor(() => expect(held()).toMatch(/^2 /));
    fireEvent.click(screen.getByRole('button', { name: /^Which apps:/ }));
    fireEvent.click(await screen.findByRole('checkbox', { name: 'liveplanner' }));
    await waitFor(() => expect(held()).toBe('1 plan'));
    expect(
      document
        .querySelector('[data-folder-row="mix"] [data-folder-apps]')!
        .getAttribute('data-folder-apps'),
    ).toBe('liveplanner');
  });

  it('shows the same on the Details rows', async () => {
    localStorage.setItem('liveworkspace:explorer-view-mode', 'details');
    const index = data();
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
      expect(document.querySelector('[data-folder-row="f1"] [data-folder-apps]')).toBeTruthy(),
    );
    expect(
      document.querySelector('[data-folder-row="f1"] [data-folder-glyph="stack"]'),
    ).toBeTruthy();
    expect(
      document.querySelector('[data-folder-row="bare"] [data-folder-glyph="empty"]'),
    ).toBeTruthy();
  });

  // The badges follow the folder's name in its own cell, never pushed to the cell's far edge, where they read as the
  // next column's (the List view's Visibility).
  for (const mode of ['list', 'details'] as const)
    it(`sits the badges just after the name on a ${mode} row`, async () => {
      localStorage.setItem('liveworkspace:explorer-view-mode', mode);
      const index = data();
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
      const badges = await waitFor(() => {
        const el = document.querySelector('[data-folder-row="f1"] [data-folder-apps]');
        expect(el).toBeTruthy();
        return el!;
      });
      const wrapper = badges.parentElement!;
      expect(wrapper.className).not.toContain('ml-auto');
      // In the same cell as the name, after it.
      const cell = wrapper.parentElement!;
      const name = within(cell).getByText('f1');
      expect(name.compareDocumentPosition(wrapper) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
});
