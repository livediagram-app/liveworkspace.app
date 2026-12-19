// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { BrandIconDef, StickerDef, TechIconDef } from '@liveworkspace/icons';
import type { IconDef } from '../../lib/icon-types';
import type { CategoryBrowserProps } from './category-browser-types';
import {
  createIconsCategoryTab,
  ICONS_SIDE_KEY,
  iconsSideFor,
  IconsSideOverride,
  openedPaletteCategory,
  paletteCategoryFor,
  readIconsSide,
  setIconsSide,
  type IconsSide,
} from './IconsCategoryTab';
import { ICON_DROP_MODE_KEY, readIconDropMode, setIconDropMode } from './icon-drop-mode';

// docs/specs/008-canvas/canvas-and-palette.md "Icons category": every mark in one category (Work Tracker 1910), a
// side picker across its top (the start panel's mode switch, Work Tracker 1980) picking which of the four catalogues it
// browses, and one search over all four in four
// labelled groups, in the switch's order.

const icon = (id: string): IconDef => ({ id, label: id, keywords: '', prims: [] });
const sticker = (id: string): StickerDef => ({
  id,
  label: id,
  keywords: '',
  kind: 'emoji',
  glyph: '★',
});
const tech = (id: string): TechIconDef => ({
  id,
  label: id,
  keywords: '',
  provider: 'aws',
  color: '#000',
  glyph: '',
});
const brand = (id: string): BrandIconDef => ({
  id,
  label: id,
  keywords: '',
  aliases: '',
  group: 'chat',
  color: '#000',
  glyph: '',
  source: 'drawn',
});

// The marks' catalogues: a query finds one Tech and one Brands mark named for it ("zzz" finds nothing), and the Brands
// chunk reports whatever `brands` holds, with what it was last asked to fetch.
const brands = vi.hoisted(() => ({ loaded: true, asked: [] as boolean[] }));
vi.mock('../../lib/tech-icons', () => ({
  searchTechIcons: (q: string) => (q && q !== 'zzz' ? [tech(`aws-${q}`)] : []),
}));
vi.mock('../../lib/brand-icons', () => ({
  searchBrandIcons: (q: string) => (q && q !== 'zzz' ? [brand(`brand-${q}`)] : []),
}));
vi.mock('../../hooks/ui/useBrandIcons', () => ({
  useBrandIcons: (load: boolean) => {
    brands.asked.push(load);
    return brands.loaded;
  },
}));

// A browse that shows what it was handed: its root and rail name, its accessory, and the items it would render (the
// search's hits while searching, else the first group's).
function FakeBrowser<T>(props: CategoryBrowserProps<T>) {
  const q = props.query.trim();
  const items = q ? props.search(q) : (props.categories[0]?.items ?? []);
  return (
    <div
      data-root={props.root}
      data-things={props.things}
      data-telemetry={props.telemetry.openedType}
    >
      <input
        placeholder={props.searchInput.placeholder}
        aria-label={props.searchInput.ariaLabel}
        value={props.query}
        onChange={(e) => props.onQueryChange(e.target.value)}
      />
      {props.searchAccessory}
      <div data-items="">{props.renderItems(items)}</div>
      {props.itemsFooter}
      {q && props.matchGroups ? (
        <ol data-match-groups="">
          {props.matchGroups(items).map((g) => (
            <li key={g.id}>{`${g.label} ${g.count}`}</li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

const deps = {
  PaletteCategoryBrowser: FakeBrowser,
  IconGrid: ({ icons, bounded = true }) => (
    <ul data-grid="icons" data-bounded={String(bounded)}>
      {icons.map((i) => (
        <li key={i.id}>{i.id}</li>
      ))}
    </ul>
  ),
  TechGrid: ({ icons, bounded = true }) => (
    <ul data-grid="tech" data-bounded={String(bounded)}>
      {icons.map((i) => (
        <li key={i.id}>{i.id}</li>
      ))}
    </ul>
  ),
  BrandGrid: ({ icons, bounded = true }) => (
    <ul data-grid="brands" data-bounded={String(bounded)}>
      {icons.map((i) => (
        <li key={i.id}>{i.id}</li>
      ))}
    </ul>
  ),
  StickerGrid: ({ stickers, bounded = true }) => (
    <ul data-grid="stickers" data-bounded={String(bounded)}>
      {stickers.map((s) => (
        <li key={s.id}>{s.id}</li>
      ))}
    </ul>
  ),
  iconBrowseGroups: () => [
    { id: 'ui', label: 'UI', icon: null, items: [icon('gear')] },
    { id: 'animated', label: 'Animated', icon: null, items: [icon('spinner')] },
  ],
  techBrowseGroups: () => [{ id: 'aws', label: 'AWS', icon: null, items: [tech('aws-s3')] }],
  brandBrowseGroups: () => [
    { id: 'chat', label: 'Chat', icon: null, items: [brand('brand-slack')] },
  ],
  stickerBrowseGroups: () => [
    { id: 'reactions', label: 'Reactions', icon: null, items: [sticker('thumbs')] },
  ],
} satisfies Parameters<typeof createIconsCategoryTab>[0];
const { IconsCategoryTab } = createIconsCategoryTab(deps);
const { IconsCategoryTab: DroppingTab } = createIconsCategoryTab({ ...deps, dropAsShape: true });

function show(
  over: {
    query?: string;
    sides?: IconsSide[];
    icons?: IconDef[];
    found?: StickerDef[];
    leaveOut?: string[];
    loading?: boolean;
  } = {},
) {
  const setQuery = vi.fn();
  const view = render(
    <IconsCategoryTab
      addIcon={vi.fn()}
      addTechIcon={vi.fn()}
      addSticker={vi.fn()}
      query={over.query ?? ''}
      setQuery={setQuery}
      iconResults={over.icons ?? []}
      stickerResults={over.found ?? []}
      sides={over.sides}
      leaveOut={over.leaveOut}
      loading={over.loading}
    />,
  );
  const root = () => view.container.firstElementChild as HTMLElement;
  return { setQuery, root };
}

afterEach(() => {
  cleanup();
  act(() => setIconsSide('icons'));
  act(() => setIconDropMode('icon'));
  window.localStorage.clear();
  brands.loaded = true;
  brands.asked = [];
});

// The side picker across the top (Work Tracker 1980), and picking a side from its menu.
const browseButton = () => screen.getByRole('button', { name: /^Browse: / });
const row = (side: string) => screen.getByRole('menuitemradio', { name: new RegExp(`^${side}`) });
const pick = (side: string) => {
  fireEvent.click(browseButton());
  fireEvent.click(row(side));
};

describe('the Icons category', () => {
  it('opens on Icons, with a side picker offering Icons, Tech, Brands and Stickers, remembering the side', () => {
    const { root } = show();
    expect(browseButton().textContent).toBe('Icons');
    expect(browseButton().getAttribute('aria-label')).toBe('Browse: Icons');
    fireEvent.click(browseButton());
    expect(screen.getByRole('menu', { name: 'Icons side' })).toBeTruthy();
    expect(
      screen.getAllByRole('menuitemradio').map((o) => o.getAttribute('data-switch-row')),
    ).toEqual(['icons', 'tech', 'brands', 'stickers']);
    // Each row says what its side holds, read as its description.
    const tech = row('Tech');
    expect(document.getElementById(tech.getAttribute('aria-describedby')!)?.textContent).toBe(
      'Cloud and infrastructure marks',
    );
    expect(row('Icons').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(row('Icons'));
    expect(root().dataset.root).toBe('Icons');
    expect(root().dataset.things).toBe('icons');
    expect(screen.getByText('gear')).toBeTruthy();
    pick('Stickers');
    expect(root().dataset.root).toBe('Stickers');
    // The rail is named for the side, as the tours find it ("stickers groups").
    expect(root().dataset.things).toBe('stickers');
    expect(root().dataset.telemetry).toBe('StickerGroup');
    expect(screen.getByText('thumbs')).toBeTruthy();
    expect(window.localStorage.getItem(ICONS_SIDE_KEY)).toBe('stickers');
    expect(browseButton().getAttribute('aria-label')).toBe('Browse: Stickers');
  });

  it('turns the side from the keyboard: Down Arrow opens it, the arrows move, Enter picks (Work Tracker 1980)', async () => {
    const { root } = show();
    fireEvent.keyDown(browseButton(), { key: 'ArrowDown' });
    const menu = await screen.findByRole('menu', { name: 'Icons side' });
    expect(document.activeElement).toBe(row('Icons'));
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(row('Brands'));
    fireEvent.keyDown(menu, { key: 'Enter' });
    expect(root().dataset.root).toBe('Brands');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(browseButton());
  });

  it('spans its row above the search, its menu portalled at its width (Work Tracker 1980)', () => {
    show();
    const chip = browseButton();
    expect(chip.closest('[data-icons-side-switch]')?.className).toContain('w-full');
    expect(chip.className).toContain('w-full');
    expect(chip.className).toContain('rounded-xl');
    fireEvent.click(chip);
    const menu = document.querySelector<HTMLElement>('[data-switch-menu]')!;
    expect(menu.className).toContain('fixed');
    expect(chip.closest('[data-icons-side-switch]')?.contains(menu)).toBe(false);
  });

  it('browses the Tech and Brands marks on their own sides, under their own names', () => {
    const { root } = show();
    pick('Tech');
    expect(root().dataset.root).toBe('Tech');
    expect(root().dataset.telemetry).toBe('TechGroup');
    expect(screen.getByText('aws-s3')).toBeTruthy();
    expect(window.localStorage.getItem(ICONS_SIDE_KEY)).toBe('tech');
    pick('Brands');
    expect(root().dataset.root).toBe('Brands');
    expect(root().dataset.things).toBe('brands');
    expect(root().dataset.telemetry).toBe('BrandGroup');
    expect(screen.getByText('brand-slack')).toBeTruthy();
  });

  it('fetches the Brands marks only for the Brands side or a search', () => {
    show();
    expect(brands.asked.at(-1)).toBe(false);
    cleanup();
    act(() => setIconsSide('brands'));
    show();
    expect(brands.asked.at(-1)).toBe(true);
    cleanup();
    act(() => setIconsSide('icons'));
    show({ query: 'jira' });
    expect(brands.asked.at(-1)).toBe(true);
  });

  it('shows the Tech side empty while the catalogues load, and the Brands side while its chunk does', () => {
    act(() => setIconsSide('tech'));
    show({ loading: true });
    expect(screen.queryByText('aws-s3')).toBeNull();
    cleanup();
    brands.loaded = false;
    act(() => setIconsSide('brands'));
    show();
    expect(screen.queryByText('brand-slack')).toBeNull();
  });

  it('searches only the sides a surface offers, and opens on its first when the remembered one is not', () => {
    show({
      query: 'heart',
      sides: ['tech', 'stickers'],
      icons: [icon('heart')],
      found: [sticker('red-heart')],
    });
    expect(screen.getAllByRole('region').map((g) => g.getAttribute('aria-label'))).toEqual([
      'Tech',
      'Stickers',
    ]);
    expect(screen.queryByText('heart')).toBeNull();
    cleanup();
    show({ sides: [] });
    expect(screen.queryByRole('button', { name: /^Browse/ })).toBeNull();
    expect(screen.getByText('gear')).toBeTruthy();
  });

  it("lists the search's groups with their counts for the rail, in the switch order", () => {
    show({ query: 'heart', icons: [icon('heart')], found: [sticker('red-heart')] });
    const groups = document.querySelector('[data-match-groups]')!;
    expect(Array.from(groups.children).map((li) => li.textContent)).toEqual([
      'Icons 1',
      'Tech 1',
      'Brands 1',
      'Stickers 1',
    ]);
    expect(screen.getAllByRole('region').map((g) => g.dataset.resultGroup)).toEqual([
      'icons',
      'tech',
      'brands',
      'stickers',
    ]);
    cleanup();
    show({ query: 'heart', sides: ['icons'], icons: [icon('heart')] });
    expect(document.querySelector('[data-match-groups]')).toBeNull();
  });

  it('searches all four, in labelled groups in the switch order, leaving out a group with no match', () => {
    show({ query: 'heart', icons: [icon('heart')], found: [sticker('red-heart')] });
    expect(screen.getByLabelText('Search icons, tech, brands and stickers')).toBeTruthy();
    const groups = screen.getAllByRole('region');
    expect(groups.map((g) => g.getAttribute('aria-label'))).toEqual([
      'Icons',
      'Tech',
      'Brands',
      'Stickers',
    ]);
    // The pane scrolls the results, so no group holds a scroller of its own.
    for (const g of groups) expect(within(g).getByRole('list').dataset.bounded).toBe('false');
    expect(within(groups[1]!).getByText('aws-heart')).toBeTruthy();
    expect(within(groups[2]!).getByText('brand-heart')).toBeTruthy();
    expect(within(groups[3]!).getByText('red-heart')).toBeTruthy();
    cleanup();
    brands.loaded = false;
    show({ query: 'heart', found: [sticker('red-heart')] });
    expect(screen.getAllByRole('region').map((g) => g.getAttribute('aria-label'))).toEqual([
      'Tech',
      'Stickers',
    ]);
  });

  it('searches from any side, the Brands side not waiting for its chunk', () => {
    brands.loaded = false;
    act(() => setIconsSide('brands'));
    show({ query: 'heart', icons: [icon('heart')] });
    expect(screen.getAllByRole('region').map((g) => g.getAttribute('aria-label'))).toEqual([
      'Icons',
      'Tech',
    ]);
  });

  it('says a miss covers all four catalogues', () => {
    const { root } = show({ query: 'zzz' });
    expect(root().dataset.things).toBe('icons, tech, brands or stickers');
  });

  it('shows the icons alone, with no switch, where a surface offers only line art', () => {
    act(() => setIconsSide('stickers'));
    const { root } = show({
      sides: ['icons'],
      query: 'heart',
      icons: [icon('heart')],
      found: [sticker('x')],
    });
    expect(screen.queryByRole('button', { name: /^Browse/ })).toBeNull();
    expect(root().dataset.root).toBe('Icons');
    expect(screen.getByLabelText('Search icons')).toBeTruthy();
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.getByText('heart')).toBeTruthy();
    expect(screen.queryByText('x')).toBeNull();
    expect(screen.queryByText('aws-heart')).toBeNull();
  });

  it('shows the side a host pins without moving the remembered one', () => {
    render(
      <IconsSideOverride.Provider value="tech">
        <IconsCategoryTab
          addIcon={vi.fn()}
          addTechIcon={vi.fn()}
          addSticker={vi.fn()}
          query=""
          setQuery={vi.fn()}
          iconResults={[]}
          stickerResults={[]}
        />
      </IconsSideOverride.Provider>,
    );
    expect(screen.getByText('aws-s3')).toBeTruthy();
    expect(window.localStorage.getItem(ICONS_SIDE_KEY)).toBeNull();
  });

  it('reads the remembered side outside render, Icons when none or an unknown one is stored', () => {
    expect(readIconsSide()).toBe('icons');
    setIconsSide('brands');
    expect(readIconsSide()).toBe('brands');
    setIconsSide('logos' as IconsSide);
    expect(readIconsSide()).toBe('icons');
  });
});

describe('the Icons category, leaving groups out', () => {
  it('leaves out the groups a palette has no use for', () => {
    show({ sides: ['icons'], leaveOut: ['ui'] });
    expect(screen.queryByText('gear')).toBeNull();
    expect(screen.getByText('spinner')).toBeTruthy();
  });
});

describe('openedPaletteCategory', () => {
  it('opens Icons on the side a retired category stands for, and passes any other id through', () => {
    expect(openedPaletteCategory('shapes')).toBe('shapes');
    expect(openedPaletteCategory('icons')).toBe('icons');
    expect(window.localStorage.getItem(ICONS_SIDE_KEY)).toBeNull();
    for (const [id, side] of [
      ['stickers', 'stickers'],
      ['technology', 'tech'],
      ['tech', 'tech'],
      ['brands', 'brands'],
    ] as const) {
      act(() => {
        expect(openedPaletteCategory(id)).toBe('icons');
      });
      expect(window.localStorage.getItem(ICONS_SIDE_KEY)).toBe(side);
    }
  });

  it('maps a retired id without side effects', () => {
    expect(iconsSideFor('technology')).toBe('tech');
    expect(iconsSideFor('icons')).toBeNull();
    expect(paletteCategoryFor('brands')).toBe('icons');
    expect(paletteCategoryFor('shapes')).toBe('shapes');
    expect(window.localStorage.getItem(ICONS_SIDE_KEY)).toBeNull();
  });

  it('reads a stored side it no longer knows as Icons', () => {
    window.localStorage.setItem(ICONS_SIDE_KEY, 'emoji');
    const { root } = show();
    expect(root().dataset.root).toBe('Icons');
  });
});

describe('the Icons category, search box', () => {
  it('says just Search…, its name still saying what it searches', () => {
    show();
    expect(
      screen.getByLabelText('Search icons, tech, brands and stickers').getAttribute('placeholder'),
    ).toBe('Search…');
    cleanup();
    show({ sides: ['icons'] });
    expect(screen.getByLabelText('Search icons').getAttribute('placeholder')).toBe('Search…');
  });
});

describe('the Icons category, Drop as Shape', () => {
  const drop = () =>
    render(
      <DroppingTab
        addIcon={vi.fn()}
        addTechIcon={vi.fn()}
        addSticker={vi.fn()}
        query=""
        setQuery={vi.fn()}
        iconResults={[]}
        stickerResults={[]}
      />,
    );

  it('offers the switch on the Icons side, off by default, remembered per browser', async () => {
    drop();
    const sw = screen.getByRole('switch', { name: 'Drop as Shape' });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(sw);
    expect(
      (await screen.findByRole('switch', { name: 'Drop as Shape' })).getAttribute('aria-checked'),
    ).toBe('true');
    expect(window.localStorage.getItem(ICON_DROP_MODE_KEY)).toBe('shape');
    expect(readIconDropMode()).toBe('shape');
    fireEvent.click(await screen.findByRole('switch', { name: 'Drop as Shape' }));
    expect(readIconDropMode()).toBe('icon');
  });

  it('hides it on the Tech, Brands and Stickers sides and in an editor that has not wired the drop', () => {
    for (const side of ['tech', 'brands', 'stickers'] as const) {
      act(() => setIconsSide(side));
      drop();
      expect(screen.queryByRole('switch', { name: 'Drop as Shape' })).toBeNull();
      cleanup();
    }
    act(() => setIconsSide('icons'));
    show();
    expect(screen.queryByRole('switch', { name: 'Drop as Shape' })).toBeNull();
  });
});
