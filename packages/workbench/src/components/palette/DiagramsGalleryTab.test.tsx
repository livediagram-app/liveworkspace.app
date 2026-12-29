// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createLazyEngine } from '../../lib/lazy-engine';
import type { CategoryBrowserProps } from './category-browser-types';
import {
  CONCEPTS_GROUP_KEY,
  CONCEPTS_GROUPS,
  createConceptsGalleryTab,
  createDiagramsGalleryTab,
  galleryGroups,
  runsByGroupTiles,
  type DiagramGalleryTile,
} from './DiagramsGalleryTab';
import type { DiagramPreview } from './diagram-previews';

// The Diagrams (Concepts) gallery every editor binds (livediagram's and the other editors'
// docs/specs/010-palette/palette-top-level-categories.md, Work Trackers 1922 and 1955): its groups, cards, press,
// drag, pictures and the group it remembers.

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.dispatchEvent(new StorageEvent('storage', { key: null }));
});

type Tile = DiagramGalleryTile & { hidden?: boolean };
const tile = (id: string, over: Partial<Tile> = {}): Tile => ({
  id,
  label: `Add ${id}`,
  description: `${id} described`,
  icon: <svg data-glyph={id} />,
  ...over,
});
const TILES = [tile('pyramid'), tile('funnel', { blurb: 'Narrowing bands' }), tile('cycle')];
const GROUPS = [
  { id: 'layers', title: 'Layers', glyphTile: 'pyramid', tiles: ['pyramid'] },
  { id: 'process', title: 'Process', glyphTile: 'funnel', tiles: ['funnel', 'gone'] },
  { id: 'empty', title: 'Empty', glyphTile: 'none', tiles: ['missing'] },
];

// A browse that shows what it was handed: its groups (a press opens one), the items it renders, and the sizers.
function FakeBrowser<T>(props: CategoryBrowserProps<T>) {
  const open = props.categories.find((c) => c.id === props.openId) ?? props.categories[0];
  const q = props.query.trim();
  return (
    <div data-open={open?.id} data-root={props.root} data-things={props.things}>
      {props.categories.map((c) => (
        <button key={c.id} type="button" onClick={() => props.onOpen?.(c.id)}>
          {`group ${c.label}`}
        </button>
      ))}
      <input
        aria-label={props.searchInput.ariaLabel}
        data-clear={props.searchInput.clearAriaLabel}
        value={props.query}
        onChange={(e) => props.onQueryChange(e.target.value)}
      />
      <div data-items="">{props.renderItems(q ? props.search(q) : (open?.items ?? []))}</div>
      <div data-sizer="" aria-hidden>
        {props.renderItems(open?.items ?? [], true)}
      </div>
    </div>
  );
}

const PICTURE: DiagramPreview = { src: 'data:image/svg+xml,pic', paper: '#fafafa', wide: true };
const press = vi.fn();
const dragStart = vi.fn();
const dragEnd = vi.fn();

const { PaletteDiagramsTab, diagramsGalleryGroups, groupStore } = createDiagramsGalleryTab<
  Tile,
  { pressed: string[] },
  string
>({
  PaletteCategoryBrowser: FakeBrowser,
  root: 'Concepts',
  things: 'concept graphics',
  thing: 'concept graphic',
  storageKey: 'palette:test-group',
  groups: GROUPS,
  search: (q, items) => items.filter((t) => t.id.includes(q)),
  visible: (tiles) => tiles.filter((t) => !t.hidden),
  name: (t) => t.id,
  active: (t, pending) => pending === t.id,
  press: (t, actions) => () => {
    actions.pressed.push(t.id);
    press(t.id);
  },
  dragStart: (t) => (t.id === 'cycle' ? undefined : dragStart),
  dragEnd,
  usePreview: () => (t) => (t.id === 'cycle' ? null : PICTURE),
});

const show = (tiles: Tile[] = TILES, pending: string | null = null) => {
  const actions = { pressed: [] as string[] };
  render(<PaletteDiagramsTab tiles={tiles} actions={actions} pendingDraw={pending} />);
  return actions;
};

describe('the gallery’s groups', () => {
  it('splits by each group’s own list, a tile none names under the category’s name, an empty group left out', () => {
    const runs = runsByGroupTiles(GROUPS, TILES, 'Concepts');
    expect(runs.map((r) => [r.id, r.title, r.tiles.map((t) => t.id)])).toEqual([
      ['layers', 'Layers', ['pyramid']],
      ['process', 'Process', ['funnel']],
      ['cycle', 'Concepts', ['cycle']],
    ]);
  });

  it('gives each its glyph tile’s icon and remembered id, else its first tile’s', () => {
    const groups = diagramsGalleryGroups(TILES);
    expect(groups.map((g) => [g.id, g.label])).toEqual([
      ['layers', 'Layers'],
      ['process', 'Process'],
      ['cycle', 'Concepts'],
    ]);
    expect(groups[1]!.icon).toBe(TILES[1]!.icon);
    expect(groups[2]!.icon).toBe(TILES[2]!.icon);
    const unnamed = galleryGroups(GROUPS, [{ id: 'x', title: null, tiles: [] }], [], 'Concepts');
    expect(unnamed[0]).toMatchObject({ id: 'x', label: 'Concepts', icon: null });
  });
});

describe('the gallery’s cards', () => {
  it('opens on the first group, then the group last picked, kept on this device', async () => {
    show();
    expect(document.querySelector('[data-open]')?.getAttribute('data-open')).toBe('layers');
    fireEvent.click(screen.getByRole('button', { name: 'group Process' }));
    expect(localStorage.getItem('palette:test-group')).toBe('process');
    expect(await screen.findByRole('button', { name: 'funnel' })).toBeTruthy();
    expect(groupStore.readSide()).toBe('process');
  });

  it('ignores a group it does not remember (a tile none names)', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'group Concepts' }));
    expect(localStorage.getItem('palette:test-group')).toBeNull();
  });

  it('draws a card’s picture on its paper, a strip taking a row except while sizing', () => {
    show();
    const [card, sizer] = screen.getAllByRole('button', { name: 'pyramid', hidden: true });
    expect(card!.querySelector('img')?.getAttribute('src')).toBe(PICTURE.src);
    expect(card!.closest('li')?.getAttribute('data-wide')).toBe('true');
    expect(sizer!.closest('li')?.getAttribute('data-wide')).toBeNull();
    expect((card!.querySelector('[aria-hidden]') as HTMLElement).style.backgroundColor).toBe(
      'rgb(250, 250, 250)',
    );
  });

  it('shows the glyph for a tile with no picture, and has no drag for one without', async () => {
    show();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search concept graphics' }), {
      target: { value: 'cycle' },
    });
    const [card] = await screen.findAllByRole('button', { name: 'cycle' });
    expect(card!.querySelector('img')).toBeNull();
    expect(card!.querySelector('[data-glyph="cycle"]')).not.toBeNull();
    expect(card!.getAttribute('draggable')).toBeNull();
  });

  it('presses, drags and is pressed while armed', () => {
    const actions = show(TILES, 'pyramid');
    const [card] = screen.getAllByRole('button', { name: 'pyramid' });
    expect(card!.getAttribute('aria-pressed')).toBe('true');
    expect(card!.getAttribute('aria-description')).toMatch(/Click/);
    fireEvent.click(card!);
    expect(actions.pressed).toEqual(['pyramid']);
    fireEvent.dragStart(card!);
    expect(dragStart).toHaveBeenCalled();
    fireEvent.dragEnd(card!);
    expect(dragEnd).toHaveBeenCalled();
  });

  it('greys out a refused card, with no press, drag or hint', () => {
    press.mockClear();
    show([tile('pyramid', { disabled: { reason: 'Not here' } })]);
    const [card] = screen.getAllByRole('button', { name: 'pyramid' });
    expect(card!.getAttribute('aria-disabled')).toBe('true');
    expect(card!.getAttribute('title')).toBe('Not here');
    expect(card!.getAttribute('aria-description')).toBeNull();
    expect(card!.getAttribute('draggable')).toBeNull();
    fireEvent.click(card!);
    expect(press).not.toHaveBeenCalled();
  });

  it('leaves out the tiles this palette hides, and names its search and browse for what it holds', () => {
    show([tile('pyramid'), tile('funnel', { hidden: true })]);
    expect(screen.queryByRole('button', { name: 'group Process' })).toBeNull();
    const browse = document.querySelector('[data-root]')!;
    expect(browse.getAttribute('data-root')).toBe('Concepts');
    expect(browse.getAttribute('data-things')).toBe('concept graphics');
    expect(screen.getByRole('textbox').getAttribute('data-clear')).toBe(
      'Clear the concept graphic search',
    );
  });

  it('names the pointed-at card in the footer with its line and what a press does', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'group Process' }));
    const [card] = await screen.findAllByRole('button', { name: 'funnel' });
    fireEvent.pointerEnter(card!);
    expect(await screen.findByText(/Narrowing bands\. Click/)).toBeTruthy();
  });
});

describe('the Concepts gallery', () => {
  type ConceptTile = DiagramGalleryTile & { action: string };
  const concept = (id: string): ConceptTile => ({
    ...tile(id),
    action: id === 'tools:sticky' ? 'text' : 'shape',
  });
  const drawn = vi.fn();
  const load = vi.fn(() =>
    Promise.resolve({
      hasDiagramPreview: (action: string) => action === 'shape',
      diagramPreview: (
        id: string,
        _action: string,
        look: { theme?: string },
        appearance: string,
      ) => {
        drawn(id, look, appearance);
        return PICTURE;
      },
    }),
  );
  const previews = createLazyEngine(load);
  const { PaletteDiagramsTab: ConceptsTab, diagramsGalleryGroups: conceptGroups } =
    createConceptsGalleryTab<
      ConceptTile,
      { pressed: string[] },
      string,
      { theme?: string },
      string
    >({
      PaletteCategoryBrowser: FakeBrowser,
      search: (q, items) => items.filter((t) => t.id.includes(q)),
      name: (t) => t.id,
      active: () => false,
      press: () => () => {},
      dragStart: () => undefined,
      dragEnd: () => {},
      previews,
      usePreviewLook: () => ({ theme: 'forest' }),
      useAppearance: () => ({ appearance: 'dark' }),
    });
  const TILES_C = [...CONCEPTS_GROUPS.flatMap((g) => g.tiles), 'tools:sticky'].map(concept);

  it('groups Layers, Process and Relationships, a tile none names under Concepts', () => {
    expect(conceptGroups(TILES_C).map((g) => [g.id, g.label, g.items.length])).toEqual([
      ['layers', 'Layers', 3],
      ['process', 'Process', 4],
      ['relationships', 'Relationships', 2],
      ['tools:sticky', 'Concepts', 1],
    ]);
  });

  it('shows glyphs until its pictures load, then each in the tab’s look and the viewer’s half', async () => {
    render(<ConceptsTab tiles={TILES_C} actions={{ pressed: [] }} pendingDraw={null} />);
    expect(document.querySelector('[data-root]')?.getAttribute('data-root')).toBe('Concepts');
    const [card] = screen.getAllByRole('button', { name: 'concepts:pyramid' });
    await waitFor(() => expect(card!.querySelector('img')).not.toBeNull());
    expect(load).toHaveBeenCalledTimes(1);
    expect(drawn).toHaveBeenCalledWith('concepts:pyramid', { theme: 'forest' }, 'dark');
    fireEvent.click(screen.getByRole('button', { name: 'group Process' }));
    expect(localStorage.getItem(CONCEPTS_GROUP_KEY)).toBe('process');
  });

  it('draws at once once its pictures are in, and no picture for a tile it cannot draw', async () => {
    await previews.load();
    render(
      <ConceptsTab
        tiles={[concept('tools:sticky')]}
        actions={{ pressed: [] }}
        pendingDraw={null}
      />,
    );
    const [card] = screen.getAllByRole('button', { name: 'tools:sticky' });
    expect(card!.querySelector('img')).toBeNull();
    expect(previews.current()).not.toBeNull();
  });
});
