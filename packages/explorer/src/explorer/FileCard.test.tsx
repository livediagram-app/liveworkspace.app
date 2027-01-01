// The file card, a dog-ear sheet (one-explorer.md "The file card: a dog-ear sheet", Work Tracker 1857), and a Files
// tab of folders alone keeping no empty badge row (Work Tracker 1853).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Folder, Item } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem, type FakeIndex } from '../test/fakeClient';
import { ToastProvider } from '../ui/Toasts';
import { CardView } from './CardView';
import { ExplorerProvider } from './context';
import { ListView } from './ListView';
import { SharedList } from './SharedList';
import { TrashPane } from './TrashPane';

const NOW = Date.now();
const HOUR = 3_600_000;

const folder = (id: string, parentId: string | null = null): Folder => ({
  id,
  name: id,
  parentId,
  teamId: null,
  ownerId: 'user_me',
  createdAt: 1,
  updatedAt: 1,
});

function within_(ui: React.ReactNode, index: FakeIndex = createFakeIndex()) {
  render(
    <ToastProvider>
      <ExplorerProvider
        app="liveplanner"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/open/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        renderThumbnail={(item: Item) => <i data-thumb={item.id} />}
      >
        <div data-explorer="">{ui}</div>
      </ExplorerProvider>
    </ToastProvider>,
  );
  return index;
}

function draw(
  items: Item[],
  {
    folders = [],
    index = createFakeIndex({ items, folders }),
    renderThumbnail = (item: Item) => <i data-thumb={item.id} />,
    list = false,
  }: {
    folders?: Folder[];
    index?: FakeIndex;
    renderThumbnail?: (item: Item) => React.ReactNode;
    list?: boolean;
  } = {},
) {
  const props = {
    folders,
    items,
    options: { showFolder: false },
    hasMore: false,
    loadingMore: false,
    onLoadMore: vi.fn(),
  };
  render(
    <ToastProvider>
      <ExplorerProvider
        app="liveplanner"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/open/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        renderThumbnail={renderThumbnail}
      >
        <div data-explorer="">
          {list ? <ListView {...props} /> : <CardView {...props} resetKey="k" />}
        </div>
      </ExplorerProvider>
    </ToastProvider>,
  );
  return index;
}

const card = (id: string) => document.querySelector<HTMLElement>(`[data-item-card="${id}"]`)!;
const markNames = (el: Element, selector = '[data-file-coins] [data-file-mark]') =>
  [...el.querySelectorAll(selector)].map((m) => m.getAttribute('aria-label'));

describe('the file card', () => {
  it('is a dog-ear sheet lit by its app, built from the folder card’s light and pocket', () => {
    draw([makeItem(1, { app: 'livediagram' })]);
    const el = card('item-1');
    expect(el.hasAttribute('data-dogear')).toBe(true);
    expect(el.classList.contains('lw-prism')).toBe(true);
    expect(el.style.getPropertyValue('--prism-back')).toContain('color-mix');
    expect(el.style.getPropertyValue('--fold-b')).toMatch(/^#/);
    expect(el.querySelector('.lw-prism-glow')).not.toBeNull();
    expect(el.querySelector('.lw-prism-pocket')).not.toBeNull();
    expect(el.querySelector('[data-thumb="item-1"]')).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Open Item 1' }).getAttribute('href')).toBe(
      '/open/item-1',
    );
    // The name is a link of its own, named by its words, as a List row's is.
    expect(screen.getByRole('link', { name: 'Item 1' }).getAttribute('href')).toBe('/open/item-1');
  });

  it('wears its marks as named glyphs: none for a private item, the app’s coin saying "only you"', async () => {
    const items = [
      makeItem(1, { summary: { public: true }, source: 'ai', access: 'view' }),
      makeItem(2),
    ];
    const index = createFakeIndex({ items, pins: ['item-1'] });
    draw(items, { index });
    // The pins are asked once for the page, and fill the Pinned mark.
    await waitFor(() =>
      expect(markNames(card('item-1'))).toEqual([
        'Public: anyone can find it',
        'Made by AI',
        'Pinned to Home',
        'View only: you can read it, not change it',
      ]),
    );
    expect(index.count('listPins')).toBe(1);
    expect(card('item-1').querySelector('[data-file-mark="ai"]')!.className).toContain('violet');
    expect(markNames(card('item-2'))).toEqual([]);
    expect(card('item-2').querySelector('[data-app-mark]')!.getAttribute('aria-label')).toBe(
      'Plan in liveplanner, only you',
    );
  });

  it('shows four marks then +N, and on a phone folds them all into one capsule', () => {
    draw([
      makeItem(1, {
        teamId: 't',
        sharedVia: 'c',
        source: 'ai',
        access: 'view',
        archivedAt: 5,
      }),
    ]);
    const el = card('item-1');
    expect(el.querySelectorAll('[data-file-coins] [data-file-mark]')).toHaveLength(4);
    expect(el.querySelector('[data-file-marks-more]')!.textContent).toBe('+1');
    const capsule = el.querySelector('[data-file-capsule]')!;
    expect(capsule.className).toContain('max-sm:flex');
    expect(capsule.querySelectorAll('[data-file-mark]')).toHaveLength(5);
    // The row's coins step aside on a phone.
    expect(el.querySelector('[data-file-coins] [data-file-mark]')!.className).toContain(
      'max-sm:hidden',
    );
  });

  it('keeps two marks in its row on a phone, with no capsule', () => {
    draw([makeItem(1, { teamId: 't', source: 'ai' })]);
    expect(card('item-1').querySelector('[data-file-capsule]')).toBeNull();
  });

  it('says what it is and when, in sentence case', () => {
    draw([
      makeItem(1, {
        app: 'livedocuments',
        summary: { pageKind: 'slide' },
        updatedAt: NOW - 2 * HOUR,
      }),
    ]);
    expect(card('item-1').querySelector('[data-file-line]')!.textContent).toBe(
      'Slide deck · 2 hours ago',
    );
  });

  it('puts who is here on the preview’s corner, and who changed it since you looked before its name', () => {
    draw([
      makeItem(1, { call: { people: 2, names: ['Priya Shah', 'Sam Roe'], link: 'x' } }),
      makeItem(2, {
        updatedAt: NOW - HOUR,
        lastOpenedAt: NOW - 3 * HOUR,
        lastEdit: { editor: { id: 'user_sam', name: 'Sam Roe' }, at: NOW - HOUR },
      }),
      makeItem(3, {
        updatedAt: NOW - HOUR,
        lastOpenedAt: NOW - 3 * HOUR,
        lastEdit: { editor: { id: 'user_me', name: 'Me' }, at: NOW - HOUR },
      }),
    ]);
    const faces = card('item-1').querySelector('[data-file-faces]')!;
    expect(faces.getAttribute('aria-label')).toBe('Priya and Sam are here');
    expect(faces.textContent).toBe('PSSR');
    expect(card('item-1').querySelector('[data-file-line]')!.textContent).toBe(
      'Priya and Sam are here',
    );
    expect(card('item-2').querySelector('[data-file-changed]')).not.toBeNull();
    expect(card('item-2').querySelector('[data-file-line]')!.textContent).toBe(
      'Sam edited 1 hour ago',
    );
    // Your own edit is no change to you.
    expect(card('item-3').querySelector('[data-file-changed]')).toBeNull();
  });

  it('asks no picture for an item with nothing to draw: its app’s prism says "No preview yet"', () => {
    const renderThumbnail = vi.fn((item: Item) => <i data-thumb={item.id} />);
    draw([makeItem(1, { summary: { empty: true } }), makeItem(2)], { renderThumbnail });
    expect(card('item-1').querySelector('[data-no-preview]')!.textContent).toBe('No preview yet');
    expect(renderThumbnail.mock.calls.map(([item]) => item.id)).not.toContain('item-1');
    expect(card('item-2').querySelector('[data-thumb]')).not.toBeNull();
  });

  it('in the Trash is greyed, counts down and restores', async () => {
    const trashed = makeItem(1, {
      trashedAt: NOW - 18 * 86_400_000,
      purgeAt: NOW + 12 * 86_400_000 + HOUR,
    });
    const index = draw([trashed]);
    const el = card('item-1');
    expect(el.hasAttribute('data-trashed')).toBe(true);
    expect(el.style.getPropertyValue('--prism-back')).toBe('');
    expect(el.querySelector('[data-file-line]')!.textContent).toBe('Deletes in 12 days');
    fireEvent.click(within(el).getByRole('button', { name: 'Restore Item 1' }));
    await waitFor(() => expect(index.count('restoreItem')).toBe(1));
  });

  it('wears the brand ring and tick while its menu is open', async () => {
    draw([makeItem(1)]);
    fireEvent.click(screen.getByRole('button', { name: 'Menu for Item 1' }));
    await screen.findByRole('menu');
    expect(card('item-1').hasAttribute('data-selected')).toBe(true);
  });

  it('holds its place as a dashed slot while it is dragged onto a folder', async () => {
    draw([makeItem(1)]);
    const el = card('item-1');
    fireEvent.dragStart(el, { dataTransfer: { setData: vi.fn(), effectAllowed: '' } });
    await waitFor(() => expect(el.hasAttribute('data-dragging')).toBe(true));
    // The slot is empty but for what was there.
    expect(el.querySelector('.lw-dogear-ghost')!.textContent).toBe('Item 1 was here');
    fireEvent.dragEnd(el);
    expect(el.hasAttribute('data-dragging')).toBe(false);
  });
});

describe('a List row', () => {
  it('draws the same marks, bare, and the same line', () => {
    draw(
      [
        makeItem(1, {
          teamId: 't',
          source: 'ai',
          app: 'livediagram',
          updatedAt: NOW - 2 * HOUR,
        }),
      ],
      { list: true },
    );
    const row = document.querySelector('[data-item-row="item-1"]')!;
    expect(markNames(row, '[data-file-marks] [data-file-mark]')).toEqual([
      'Team: everyone in its space can open it',
      'Made by AI',
    ]);
    expect(row.querySelector('[data-file-line]')!.textContent).toBe('Canvas · 2 hours ago');
    expect(row.querySelector('[data-row-thumb]')!.className).toContain('lw-dogear-thumb');
    expect(screen.queryByText('Visibility')).toBeNull();
  });
});

// Work Tracker 1853: a Files tab of folders alone kept the row a file's badges sat on.
describe('a view of folders alone', () => {
  it('keeps no empty badge row: a folder with no app’s items fits its pocket to its words', () => {
    const all = [folder('f1'), folder('f2'), folder('sub', 'f1')];
    draw([], { folders: all.slice(0, 2), index: createFakeIndex({ folders: all }) });
    const cards = document.querySelectorAll('[data-folder-card]');
    expect(cards).toHaveLength(2);
    for (const el of cards) {
      expect(el.querySelector('[data-prism-badges]')).toBeNull();
      expect(el.querySelector('.lw-prism-pocket')!.hasAttribute('data-prism-fit')).toBe(true);
    }
    expect(document.querySelector('[data-file-coins]')).toBeNull();
  });

  it('still shows the badges of a folder with files, and each file its marks, in a mix', async () => {
    const items = [makeItem(1, { folderId: 'f1', source: 'ai' }), makeItem(2, { source: 'ai' })];
    draw([items[1]!], {
      folders: [folder('f1')],
      index: createFakeIndex({ items, folders: [folder('f1')] }),
    });
    await waitFor(() =>
      expect(document.querySelector('[data-folder-card="f1"] [data-prism-badges]')).not.toBeNull(),
    );
    expect(
      document
        .querySelector('[data-folder-card="f1"] .lw-prism-pocket')!
        .hasAttribute('data-prism-fit'),
    ).toBe(false);
    expect(markNames(card('item-2'))).toEqual(['Made by AI']);
  });
});

describe('a folder row in List view', () => {
  it('says when it changed in the file rows’ sentence case, not uppercase', () => {
    draw([makeItem(1)], { folders: [folder('f1')], list: true });
    const time = document.querySelector('[data-folder-row="f1"] [data-relative-time]')!;
    expect(time.className).not.toContain('uppercase');
    expect(time.className).toContain('text-[13px]');
  });
});

describe('Shared With Me', () => {
  it('draws the dog-ear thumbnail, the bare marks and the sentence-case line', () => {
    const items = [
      makeItem(1, {
        sharedVia: 'c',
        source: 'ai',
        access: 'view',
        app: 'livediagram',
        updatedAt: NOW - 8 * HOUR,
      }),
    ];
    within_(<SharedList items={items} hasMore={false} loadingMore={false} onLoadMore={vi.fn()} />);
    const row = document.querySelector('[data-shared-row]')!;
    expect(row.querySelector('[data-row-thumb]')!.className).toContain('lw-dogear-thumb');
    // Shared and View only are what the list and its Role chip already say.
    expect(markNames(row, '[data-file-marks] [data-file-mark]')).toEqual(['Made by AI']);
    expect(row.querySelector('[data-file-line]')!.textContent).toBe('Canvas · 8 hours ago');
  });
});

describe('the Trash', () => {
  // Fresh each time: the fake index's Restore changes the item it was given.
  const deleted = () => [
    makeItem(1, {
      trashedAt: NOW - 18 * 86_400_000,
      trashReason: 'deleted',
      purgeAt: NOW + 12 * 86_400_000 + HOUR,
    }),
  ];
  const pane = (mode: 'card' | 'list', trashed = deleted()) => (
    <TrashPane
      team={null}
      mode={mode}
      items={trashed}
      hasMore={false}
      loadingMore={false}
      onLoadMore={vi.fn()}
    />
  );

  it('in Card view draws each as a greyed dog-ear card saying when it goes, with Restore', async () => {
    const index = within_(pane('card'), createFakeIndex({ items: deleted() }));
    const el = await waitFor(() => card('item-1'));
    expect(el.hasAttribute('data-trashed')).toBe(true);
    expect(el.closest('[data-trash-row="item-1"]')).not.toBeNull();
    expect(el.querySelector('[data-file-line]')!.textContent).toBe('Deletes in 12 days');
    fireEvent.click(within(el).getByRole('button', { name: 'Restore Item 1' }));
    await waitFor(() => expect(index.count('restoreItem')).toBe(1));
  });

  it('in List view gives each row the dog-ear thumbnail and the same words', async () => {
    within_(pane('list'), createFakeIndex({ items: deleted() }));
    const row = await waitFor(() => document.querySelector('li[data-trash-row="item-1"]')!);
    expect(row.querySelector('[data-row-thumb]')!.className).toContain('grayscale');
    expect(row.querySelector('[data-days-left]')!.textContent).toBe('Deletes in 12 days');
    expect(document.querySelector('[data-item-card]')).toBeNull();
  });
});

// The fold's curl on hover (Work Tracker 1871): the sheet's cut grows with the fold, so the corner the fold leaves bare
// shows what is behind the card, never the sheet or its preview's square corner. jsdom draws nothing, so the rules
// that tie the two together are read from explorer.css.
describe('the dog-ear curl', () => {
  const css = readFileSync(join(__dirname, '../../explorer.css'), 'utf8');
  const rule = (selector: string) => {
    const at = css.indexOf(`${selector} {`);
    expect(at, selector).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf('}', at));
  };

  it('cuts the sheet by the curl, registered so it eases', () => {
    expect(css).toMatch(
      /@property --curl \{\s*syntax: '<number>';\s*inherits: false;\s*initial-value: 1;/,
    );
    const sheet = rule('.lw-dogear-sheet');
    for (const mask of ['-webkit-mask-image', 'mask-image'])
      expect(sheet).toMatch(
        new RegExp(
          `${mask}: linear-gradient\\(\\s*225deg,\\s*transparent calc\\(var\\(--fold\\) \\* 0\\.7071 \\* var\\(--curl\\)\\)`,
        ),
      );
    // The cut eases as the fold's transform does: same time, same curve.
    expect(sheet).toContain('transition: --curl 250ms cubic-bezier(0.2, 0.8, 0.2, 1)');
    expect(rule('.lw-dogear-fold')).toContain(
      'transition: transform 250ms cubic-bezier(0.2, 0.8, 0.2, 1)',
    );
  });

  it('grows the cut on hover exactly as far as the fold scales', () => {
    const curl = /--curl: ([\d.]+);/.exec(rule('  .lw-dogear:hover .lw-dogear-sheet'))![1];
    const scale = /transform: scale\(([\d.]+)\);/.exec(
      rule('  .lw-dogear:hover .lw-dogear-fold'),
    )![1];
    expect(curl).toBe('1.2');
    expect(curl).toBe(scale);
  });

  it('keeps the corner still under reduced motion, the cut with the fold', () => {
    expect(rule('  .lw-dogear.lw-dogear:hover .lw-dogear-sheet')).toContain('--curl: 1;');
    expect(rule(':root.reduce-motion .lw-dogear:hover .lw-dogear-sheet')).toContain('--curl: 1;');
  });
});
