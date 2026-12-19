// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { CategoryBrowserProps } from './category-browser-types';
import { DEFAULT_HINT } from './category-flyout-items';
import { PaletteCategoryRail } from './PaletteCategoryRail';
import {
  createShapesCategoryTab,
  rankShapeTiles,
  shapeTileAt,
  shapesGalleryGroups,
  type ShapeGalleryTile,
} from './ShapesCategoryTab';
import { readShapesSide, SHAPES_SIDE_KEY, setShapesSide } from './shapes-sides';

// docs/specs/008-canvas/canvas-and-palette.md "Shapes category" (Work Trackers 1918 and 1956): Shapes as a gallery on
// the Icons and Diagrams galleries' rail shell: its sides down a left rail with glyph, name and count, never a switch or
// a row of badges across the top; opening on Basic and then on the side last used; one search over every side, the
// rail counting each side's hits; and a footer naming the shape under the pointer.

afterEach(() => {
  cleanup();
  localStorage.clear();
  act(() => setShapesSide('basic'));
  localStorage.clear();
});

const tile = (
  id: string,
  label: string,
  description = '',
  shortcut?: string,
): ShapeGalleryTile => ({
  id,
  label,
  description,
  shortcut,
  icon: <svg data-glyph={id} />,
});
// livediagram's Diagram mode: the four sides. Out of the rail's order on purpose.
const DIAGRAM = [
  tile('shapes:star', 'Star'),
  tile('shapes:square', 'Square', 'A box for a step', 'R'),
  tile('shapes:circle', 'Circle', 'A round node', 'O'),
  tile('shapes:stadium', 'Stadium', 'Start or end of a flow'),
  tile('shapes:document', 'Document'),
  tile('shapes:cloud', 'Cloud'),
  tile('bpmn:start-event', 'Start Event', 'Where a process starts'),
  tile('bpmn:task', 'Task'),
];
// Every other editor: no BPMN.
const NO_BPMN = DIAGRAM.filter((t) => !t.id.startsWith('bpmn:'));
// One side only: the triangle is Basic's alone.
const BASIC_ONLY = [tile('shapes:triangle', 'Triangle')];

// The editors' browse on the category bar: the real rail.
function RailBrowser<T>(props: CategoryBrowserProps<T>) {
  const q = props.query.trim();
  return (
    <div data-root={props.root} data-searched={props.telemetry.searchedType}>
      <PaletteCategoryRail<T>
        categories={props.categories}
        openId={props.openId ?? null}
        onOpen={(id) => props.onOpen?.(id)}
        renderItems={props.renderItems}
        query={props.query}
        onQueryChange={props.onQueryChange}
        matches={q ? props.search(q) : null}
        search={props.searchInput}
        things={props.things}
        loading={false}
        loadingMessage=""
        matchGroups={props.matchGroups}
        gallery={props.gallery}
      />
    </div>
  );
}

const { ShapesCategoryTab } = createShapesCategoryTab({ PaletteCategoryBrowser: RailBrowser });

// The editor's tiles: buttons named by their label, as its IconButton is.
const show = (tiles: ShapeGalleryTile[]) =>
  render(
    <ShapesCategoryTab
      tiles={tiles}
      renderTiles={(shown) => (
        <ul data-grid="">
          {shown.map((t) => (
            <li key={t.id}>
              <button type="button" aria-label={t.label}>
                <span>{t.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    />,
  );
const rail = () => screen.queryByRole('navigation', { name: 'shapes groups' });
// Each side on the rail: its name, its count, and a * on the open one.
const sides = () =>
  rail()
    ? within(rail()!)
        .getAllByRole('button')
        .map((b) => `${b.textContent}${b.getAttribute('aria-current') === 'true' ? '*' : ''}`)
    : [];
// The pane's tiles, not the unseen copies the rail draws to size its pane.
const shownTiles = () =>
  [...document.querySelectorAll('[data-grid] button')]
    .filter((b) => !b.closest('[data-gallery-sizers]'))
    .map((b) => b.getAttribute('aria-label'));
const footer = () => document.querySelector('[data-flyout-footer]')!.textContent;
const search = (q: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: 'Search shapes' }), {
    target: { value: q },
  });

describe('the Shapes gallery', () => {
  it('lists Basic, Flowchart, BPMN and Other down the rail with their counts, opening on Basic', () => {
    show(DIAGRAM);
    expect(document.querySelector<HTMLElement>('[data-root]')!.dataset.root).toBe('Shapes');
    // The Flowchart shows Basic's square and circle too, as its process and connector (Work Tracker 1965).
    expect(sides()).toEqual(['Basic2*', 'Flowchart4', 'BPMN2', 'Other2']);
    expect(shownTiles()).toEqual(['Square', 'Circle']);
    expect(document.querySelector<HTMLElement>('[data-searched]')!.dataset.searched).toBe(
      'ShapeSearch',
    );
  });

  it('has no switch or row of badges across the top: the search alone sits above the panes', () => {
    show(DIAGRAM);
    expect(screen.queryByRole('group', { name: 'Browse' })).toBeNull();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    // The search's row holds the search box alone.
    const row = screen.getByRole('textbox', { name: 'Search shapes' }).closest('.border-b')!;
    expect(row.querySelectorAll('button:not([aria-label^="Clear"])')).toHaveLength(0);
  });

  it('draws each side’s glyph from its own tile on the rail', () => {
    show(DIAGRAM);
    const glyphs = [...rail()!.querySelectorAll('[data-glyph]')].map((g) =>
      g.getAttribute('data-glyph'),
    );
    // Basic's square, Flowchart's document, BPMN's first tile (no gateway on this palette), Other's star.
    expect(glyphs).toEqual(['shapes:square', 'shapes:document', 'bpmn:start-event', 'shapes:star']);
  });

  it('opens a side from the rail and remembers it, so the next opening starts there', async () => {
    show(DIAGRAM);
    fireEvent.click(within(rail()!).getByRole('button', { name: /^BPMN/ }));
    expect(await screen.findByRole('button', { name: 'Start Event' })).toBeTruthy();
    expect(shownTiles()).toEqual(['Start Event', 'Task']);
    expect(localStorage.getItem(SHAPES_SIDE_KEY)).toBe('bpmn');
    cleanup();
    // Reopened (another mode, another palette, the page reloaded): the same side.
    show(DIAGRAM);
    expect(sides()).toEqual(['Basic2', 'Flowchart4', 'BPMN2*', 'Other2']);
  });

  it('offers only the sides a palette has shapes for, and opens on Basic when the remembered one is missing', () => {
    act(() => setShapesSide('bpmn'));
    show(NO_BPMN);
    expect(sides()).toEqual(['Basic2*', 'Flowchart4', 'Other2']);
    expect(shownTiles()).toEqual(['Square', 'Circle']);
    // Not a choice the person made, so what is remembered stays as it was.
    expect(readShapesSide()).toBe('bpmn');
  });

  it('shows no rail for a palette with one side', () => {
    show(BASIC_ONLY);
    expect(rail()).toBeNull();
    expect(shownTiles()).toEqual(['Triangle']);
  });

  it('searches every side at once, the rail counting each side’s hits, in the rail’s order', () => {
    show(DIAGRAM);
    // "start" names a Flowchart shape and a BPMN one; the side shown (Basic) has none.
    search('start');
    const groups = [...document.querySelectorAll<HTMLElement>('[data-result-group]')];
    expect(groups.map((g) => g.dataset.resultGroup)).toEqual(['flowchart', 'bpmn']);
    // The rail's own rows (Work Tracker 1956): glyph, name and hits, the first group in view marked as the open side is.
    expect(sides()).toEqual(['Flowchart1*', 'BPMN1']);
    expect(
      [...rail()!.querySelectorAll('[data-glyph]')].map((g) => g.getAttribute('data-glyph')),
    ).toEqual(['shapes:document', 'bpmn:start-event']);
    expect(shownTiles()).toEqual(['Stadium', 'Start Event']);
    // A press jumps to its group and marks it; the search stays.
    fireEvent.click(within(rail()!).getByRole('button', { name: /^BPMN/ }));
    expect(sides()).toEqual(['Flowchart1', 'BPMN1*']);
    expect(shownTiles()).toEqual(['Stadium', 'Start Event']);
    // A new search marks its first group again; scrolling the results moves the mark to the group in view (jsdom lays
    // nothing out: every group is at the top and the pane at its foot, so the last one).
    search('sta');
    expect(sides()).toEqual(['Flowchart1*', 'BPMN1', 'Other1']);
    fireEvent.scroll(document.querySelector('[data-result-group]')!.closest('.overflow-y-auto')!);
    expect(sides()).toEqual(['Flowchart1', 'BPMN1', 'Other1*']);
    // Clearing it goes back to the side's own shapes and the whole rail.
    search('');
    expect(document.querySelector('[data-result-group]')).toBeNull();
    expect(shownTiles()).toEqual(['Square', 'Circle']);
    expect(sides()).toHaveLength(4);
  });

  it('shows a shape two notations use in each of their groups, and lists it once in a search', async () => {
    show(DIAGRAM);
    fireEvent.click(within(rail()!).getByRole('button', { name: /^Flowchart/ }));
    expect(await screen.findByRole('button', { name: 'Stadium' })).toBeTruthy();
    expect(shownTiles()).toEqual(['Stadium', 'Square', 'Document', 'Circle']);
    // Pointing at the shared square names it here as on Basic.
    fireEvent.focus(screen.getByRole('button', { name: 'Square' }));
    expect(footer()).toContain('A box for a step');
    search('square');
    expect(shownTiles()).toEqual(['Square']);
    expect(sides()).toEqual(['Basic1*']);
  });

  it('offers a notation only beside a shape of its own, never for the basics it borrows', () => {
    show([...NO_BPMN, tile('shapes:cylinder', 'Cylinder')]);
    // Network and Architecture list the cylinder and the cloud, but this palette has none of their own shapes.
    expect(sides()).toEqual(['Basic2*', 'Flowchart5', 'Other2']);
    cleanup();
    show([...NO_BPMN, tile('network:router', 'Router')]);
    expect(sides()).toEqual(['Basic2*', 'Flowchart4', 'Network2', 'Other2']);
  });

  it('names the shape under the pointer or the focus in the footer, with its key, and its hint otherwise', () => {
    show(DIAGRAM);
    expect(footer()).toContain(DEFAULT_HINT);
    fireEvent.pointerOver(
      within(screen.getByRole('button', { name: 'Circle' })).getByText('Circle'),
    );
    expect(footer()).toContain('Circle');
    expect(footer()).toContain('A round node');
    expect(footer()).toContain('Press');
    expect(footer()).toContain('O');
    fireEvent.focus(screen.getByRole('button', { name: 'Square' }));
    expect(footer()).toContain('A box for a step');
    // Pointing between tiles clears it.
    fireEvent.pointerOver(screen.getByRole('button', { name: 'Circle' }).closest('[data-grid]')!);
    expect(footer()).toContain(DEFAULT_HINT);
  });
});

describe('shapesGalleryGroups', () => {
  it('falls back to a side’s first tile for its glyph and leaves out empty sides', () => {
    const groups = shapesGalleryGroups([tile('shapes:triangle', 'Triangle')]);
    expect(groups.map((g) => g.id)).toEqual(['basic']);
    expect(groups[0]!.items.map((t) => t.label)).toEqual(['Triangle']);
  });
});

describe('shapeTileAt', () => {
  it('finds nothing off a tile, or for a target that is no element', () => {
    expect(shapeTileAt(null, DIAGRAM)).toBeNull();
    const plain = document.createElement('div');
    expect(shapeTileAt(plain, DIAGRAM)).toBeNull();
    const other = document.createElement('button');
    other.setAttribute('aria-label', 'Nothing here');
    expect(shapeTileAt(other, DIAGRAM)).toBeNull();
  });
});

describe('the default search', () => {
  it('puts a name match before a description match, and finds nothing for nothing that matches', () => {
    const hits = rankShapeTiles('start', DIAGRAM).map((t) => t.label);
    expect(hits[0]).toBe('Start Event');
    expect(hits).toContain('Stadium');
    expect(rankShapeTiles('zzz', DIAGRAM)).toEqual([]);
    expect(rankShapeTiles('  ', DIAGRAM)).toHaveLength(DIAGRAM.length);
  });
});
