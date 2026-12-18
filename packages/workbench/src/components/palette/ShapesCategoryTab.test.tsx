// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { CategoryBrowserProps } from './category-browser-types';
import {
  createShapesCategoryTab,
  rankShapeTiles,
  type ShapeGalleryTile,
} from './ShapesCategoryTab';
import { readShapesSide, SHAPES_SIDE_KEY, setShapesSide } from './shapes-sides';

// docs/specs/008-canvas/canvas-and-palette.md "Shapes category" (Work Tracker 1918): Shapes as a gallery, a switch of
// sides beside its search, opening on Basic and then on the side last used, and one search over every side in
// labelled groups in the switch's order.

afterEach(() => {
  cleanup();
  localStorage.clear();
  act(() => setShapesSide('basic'));
  localStorage.clear();
});

const tile = (id: string, label: string, description = ''): ShapeGalleryTile => ({
  id,
  label,
  description,
});
// livediagram's Diagram mode: the four sides. Out of the switch's order on purpose.
const DIAGRAM = [
  tile('shapes:star', 'Star'),
  tile('shapes:square', 'Square', 'A box for a step'),
  tile('shapes:circle', 'Circle'),
  tile('shapes:stadium', 'Stadium', 'Start or end of a flow'),
  tile('shapes:cloud', 'Cloud'),
  tile('bpmn:start-event', 'Start Event', 'Where a process starts'),
  tile('bpmn:task', 'Task'),
];
// Every other editor: no BPMN.
const NO_BPMN = DIAGRAM.filter((t) => !t.id.startsWith('bpmn:'));
// One side only.
const BASIC_ONLY = DIAGRAM.filter((t) => t.id === 'shapes:square' || t.id === 'shapes:circle');

// A browse that shows what it was handed: the one group's name, the accessory, and the items it would render (the
// search's hits while searching, else the group's).
function FakeBrowser<T>(props: CategoryBrowserProps<T>) {
  const q = props.query.trim();
  const items = q ? props.search(q) : (props.categories[0]?.items ?? []);
  return (
    <div
      data-root={props.root}
      data-groups={props.categories.map((c) => c.label).join()}
      data-searched={props.telemetry.searchedType}
    >
      <input
        aria-label={props.searchInput.ariaLabel}
        value={props.query}
        onChange={(e) => props.onQueryChange(e.target.value)}
      />
      {props.searchAccessory}
      <div data-items="">{props.renderItems(items)}</div>
    </div>
  );
}

const { ShapesCategoryTab } = createShapesCategoryTab({ PaletteCategoryBrowser: FakeBrowser });

const show = (tiles: ShapeGalleryTile[]) =>
  render(
    <ShapesCategoryTab
      tiles={tiles}
      renderTiles={(shown) => (
        <ul data-grid="">
          {shown.map((t) => (
            <li key={t.id}>{t.label}</li>
          ))}
        </ul>
      )}
    />,
  );
const browse = () => document.querySelector<HTMLElement>('[data-root]')!;
const shownTiles = () =>
  [...document.querySelectorAll('[data-items] li')].map((li) => li.textContent);
const sides = () => {
  const group = screen.queryByRole('group', { name: 'Browse' });
  return group
    ? [...group.querySelectorAll('button')].map(
        (b) => `${b.textContent}${b.getAttribute('aria-pressed') === 'true' ? '*' : ''}`,
      )
    : [];
};
const search = (q: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: 'Search shapes' }), {
    target: { value: q },
  });

describe('the Shapes gallery', () => {
  it('opens on Basic the first time, its switch Basic, Flowchart, BPMN and Other', () => {
    show(DIAGRAM);
    expect(browse().dataset.root).toBe('Shapes');
    expect(sides()).toEqual(['Basic*', 'Flowchart', 'BPMN', 'Other']);
    expect(browse().dataset.groups).toBe('Basic');
    expect(shownTiles()).toEqual(['Square', 'Circle']);
    expect(browse().dataset.searched).toBe('ShapeSearch');
  });

  it('turns to a side and remembers it, so the next opening starts there', async () => {
    show(DIAGRAM);
    fireEvent.click(screen.getByRole('button', { name: /^BPMN/ }));
    expect(await screen.findByRole('button', { name: /^BPMN/, pressed: true })).toBeTruthy();
    expect(shownTiles()).toEqual(['Start Event', 'Task']);
    expect(localStorage.getItem(SHAPES_SIDE_KEY)).toBe('bpmn');
    cleanup();
    // Reopened (another mode, another palette, the page reloaded): the same side.
    show(DIAGRAM);
    expect(sides()).toEqual(['Basic', 'Flowchart', 'BPMN*', 'Other']);
    expect(shownTiles()).toEqual(['Start Event', 'Task']);
  });

  it('offers only the sides a palette has shapes for, and opens on Basic when the remembered one is missing', () => {
    act(() => setShapesSide('bpmn'));
    show(NO_BPMN);
    expect(sides()).toEqual(['Basic*', 'Flowchart', 'Other']);
    expect(shownTiles()).toEqual(['Square', 'Circle']);
    // Not a choice the person made, so what is remembered stays as it was.
    expect(readShapesSide()).toBe('bpmn');
  });

  it('shows no switch for a palette with one side', () => {
    show(BASIC_ONLY);
    expect(sides()).toEqual([]);
    expect(shownTiles()).toEqual(['Square', 'Circle']);
  });

  it('searches every side at once, its hits in labelled groups in the switch’s order', () => {
    show(DIAGRAM);
    // "start" names a Flowchart shape and a BPMN one; the side shown (Basic) has none.
    search('start');
    const groups = [...document.querySelectorAll<HTMLElement>('[data-result-group]')];
    expect(groups.map((g) => g.dataset.resultGroup)).toEqual(['flowchart', 'bpmn']);
    expect(groups.map((g) => g.querySelector('h3, h4, [role="heading"]')?.textContent)).toEqual([
      'Flowchart',
      'BPMN',
    ]);
    expect(shownTiles()).toEqual(['Stadium', 'Start Event']);
    // Clearing it goes back to the side's own shapes.
    search('');
    expect(document.querySelector('[data-result-group]')).toBeNull();
    expect(shownTiles()).toEqual(['Square', 'Circle']);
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
