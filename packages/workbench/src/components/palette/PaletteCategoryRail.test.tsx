// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PaletteCategoryRail } from './PaletteCategoryRail';

// The rail's pane (docs/specs/007-editor/toolbar-layout.md "The category bar"): the standard fixed height for the
// Icons and Technology catalogues; a preview gallery's (the Diagrams gallery, Work Tracker 1922) hugs its tallest
// group up to the room its flyout has, and a search with no match dims its groups at none.

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const CATEGORIES = [
  { id: 'a', label: 'A', icon: null, items: ['x'] },
  { id: 'b', label: 'B', icon: null, items: ['y', 'z'] },
];

const rail = ({
  gallery,
  matches = null,
  accessory,
  elsewhere,
}: {
  gallery?: boolean;
  matches?: string[] | null;
  accessory?: ReactNode;
  elsewhere?: Parameters<typeof PaletteCategoryRail>[0]['elsewhere'];
} = {}) =>
  render(
    <PaletteCategoryRail<string>
      categories={CATEGORIES}
      openId={null}
      onOpen={() => {}}
      renderItems={(items) => <span data-entries="">{items.join()}</span>}
      query={matches ? 'q' : ''}
      onQueryChange={() => {}}
      matches={matches}
      search={{
        placeholder: 'Search',
        ariaLabel: 'Search',
        clearAriaLabel: 'Clear',
        clearDescription: 'Clear',
      }}
      things="things"
      loading={false}
      loadingMessage=""
      matchGroups={(found) => [{ id: 'a', label: 'A', count: found.length }]}
      searchAccessory={accessory}
      elsewhere={elsewhere}
      {...(gallery === undefined ? {} : { gallery })}
    />,
  );

const pane = () => document.querySelector<HTMLElement>('[data-rail-pane]')!;
const railButtons = () =>
  [...document.querySelectorAll<HTMLElement>('[data-category-rail] button')].map((b) => ({
    text: b.textContent,
    dimmed: b.className.includes('opacity-50'),
  }));

describe('the rail’s pane', () => {
  // category-flyout-keys.ts finds them by these.
  it('marks its search and its entries for the arrow keys', () => {
    rail();
    expect(document.querySelector('[data-rail-search] input')).toBeTruthy();
    expect(document.querySelector('[data-rail-entries] [data-entries]')).toBeTruthy();
  });

  it('draws its search at the shared 32px control height, with its search mark', () => {
    rail();
    const input = document.querySelector('[data-rail-search] input')!;
    expect(input.className).toContain('h-8');
    expect(input.className).toContain('pl-8');
  });

  it('keeps the catalogues’ fixed height by default', () => {
    rail();
    expect(pane().dataset.railPane).toBe('fixed');
    expect(pane().className).toContain('h-[min(360px,calc(100dvh-20rem))]');
    expect(document.querySelectorAll('[data-gallery-sizer]')).toHaveLength(0);
  });

  it('sizes a gallery from every group drawn plainly, unseen and out of the flow', () => {
    const drawn: [string, boolean][] = [];
    render(
      <PaletteCategoryRail<string>
        categories={CATEGORIES}
        openId={null}
        onOpen={() => {}}
        renderItems={(items, sizing) => {
          drawn.push([items.join(), !!sizing]);
          return items.join();
        }}
        query=""
        onQueryChange={() => {}}
        matches={null}
        search={{ placeholder: 'S', ariaLabel: 'S', clearAriaLabel: 'C', clearDescription: 'C' }}
        things="things"
        loading={false}
        loadingMessage=""
        gallery
      />,
    );
    expect(pane().dataset.railPane).toBe('gallery');
    // No fixed height class: a measured one, under the class's cap until then.
    expect(pane().className).not.toMatch(/(^|\s)h-\[/);
    expect(pane().className).toContain('max-h-[calc(100dvh-26rem)]');
    const layer = document.querySelector<HTMLElement>('[data-gallery-sizers]')!;
    expect(layer.getAttribute('aria-hidden')).toBe('true');
    expect(layer.hasAttribute('inert')).toBe(true);
    expect(layer.className).toContain('invisible');
    expect(layer.className).toContain('absolute');
    // Outside the scrolling entries, so they never add to the scroll.
    expect(layer.closest('.overflow-y-auto')).toBeNull();
    expect([...layer.children].map((g) => g.textContent)).toEqual(['x', 'y,z']);
    expect(drawn).toContainEqual(['x', false]);
    expect(drawn).toContainEqual(['y,z', true]);
  });

  it('keeps the sizers through a search, so the footer never moves', () => {
    rail({ gallery: true, matches: ['y'] });
    expect(document.querySelectorAll('[data-gallery-sizer]')).toHaveLength(2);
  });

  it('is its tallest group’s height, plus its heading, within the room its flyout has (on a phone too)', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    let tallest = 300;
    // The flyout: capped at 600, its content 700 tall of which the pane is 450, so 250 sits around the pane.
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.dataset.flyout !== undefined ? 700 : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      if (this.dataset.railPane !== undefined) return 450;
      if (this.dataset.gallerySizer !== undefined)
        return this.textContent === 'y,z' ? tallest : 100;
      if (this.classList.contains('sticky')) return 40;
      return 0;
    });
    const show = () =>
      render(
        <div data-flyout="" style={{ maxHeight: '600px' }}>
          <PaletteCategoryRail<string>
            categories={CATEGORIES}
            openId="a"
            onOpen={() => {}}
            renderItems={(items) => items.join()}
            query=""
            onQueryChange={() => {}}
            matches={null}
            search={{
              placeholder: 'S',
              ariaLabel: 'S',
              clearAriaLabel: 'C',
              clearDescription: 'C',
            }}
            things="things"
            loading={false}
            loadingMessage=""
            gallery
          />
        </div>,
      );
    // The open group (a) is the shorter: the pane is still the taller group's 300, plus the 40 heading.
    show();
    expect(pane().style.height).toBe('340px');
    cleanup();
    // A taller group than the flyout has room for: the room, 600 less the 250 around the pane.
    tallest = 900;
    show();
    expect(pane().style.height).toBe('350px');
  });
});

describe('the rail during a search', () => {
  it('dims a gallery’s groups at none when nothing matches', () => {
    rail({ gallery: true, matches: [] });
    expect(railButtons()).toEqual([
      { text: 'A0', dimmed: true },
      { text: 'B0', dimmed: true },
    ]);
  });

  it('lists the groups found when something does', () => {
    rail({ gallery: true, matches: ['x'] });
    expect(railButtons()).toEqual([{ text: 'A1', dimmed: false }]);
  });

  it('leaves the catalogues’ rail as it was', () => {
    rail({ matches: [] });
    expect(railButtons()).toEqual([
      { text: 'A1', dimmed: false },
      { text: 'B2', dimmed: false },
    ]);
  });
});

// Work Tracker 1960: a group's name reads in full, however long, wrapping onto a
// second line in the rail, never clamped to one line with an ellipsis; a phone's chip is as wide as its name.
describe('the rail’s names', () => {
  const CLIPPING = /\b(truncate|text-ellipsis|line-clamp-1|overflow-hidden)\b/;
  it('never clips a group’s name to one line, in the rail or the pane’s heading', () => {
    rail();
    const labels = [...document.querySelectorAll<HTMLElement>('[data-rail-label]')];
    expect(labels).toHaveLength(CATEGORIES.length);
    for (const label of labels) {
      expect(label.className).not.toMatch(CLIPPING);
      // Free to wrap in the rail (only a phone's chip keeps one line, at its name's own width).
      expect(label.className.replace(/max-sm:\S+/g, '')).not.toMatch(/whitespace-nowrap/);
      expect(label.className).toMatch(/max-sm:flex-none/);
      // Its row grows with it rather than holding one line's height.
      const row = label.closest('button')!;
      expect(row.className).toMatch(/\bmin-h-9\b/);
      expect(row.className).not.toMatch(/(^|\s)h-9\b/);
    }
    for (const span of document.querySelectorAll<HTMLElement>('[data-rail-pane] span')) {
      if (span.textContent === 'A' || span.textContent === 'B')
        expect(span.className, span.textContent).not.toMatch(CLIPPING);
    }
  });
});

// Work Tracker 1980: a host's switch (the Icons category's side picker) leads on a row of its own, the search the full
// width under it, never beside it.
describe('the rail’s top', () => {
  it('stacks the switch above the search, each the full width', () => {
    rail({ accessory: <button type="button">Side</button> });
    const side = screen.getByRole('button', { name: 'Side' });
    const search = screen.getByLabelText('Search');
    const top = side.parentElement!;
    expect(top.className).toMatch(/(^|\s)flex-col(\s|$)/);
    expect(top.contains(search)).toBe(true);
    expect(side.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

// palette-category-browse.md "Groups under headings": livesites's Connected kinds under their apps.
describe('the rail’s sections', () => {
  const sectioned = [
    {
      id: 'diagram',
      label: 'Diagrams',
      icon: null,
      items: ['d'],
      section: { id: 'livediagram', label: 'livediagram' },
    },
    {
      id: 'form',
      label: 'Forms',
      icon: null,
      items: ['f'],
      section: { id: 'liveplanner', label: 'liveplanner' },
    },
    {
      id: 'cards',
      label: 'Cards',
      icon: null,
      items: ['c'],
      section: { id: 'liveplanner', label: 'liveplanner' },
    },
  ];
  const draw = (matches: string[] | null, categories = sectioned) =>
    render(
      <PaletteCategoryRail<string>
        categories={categories}
        openId={null}
        onOpen={() => {}}
        renderItems={(items) => <span>{items.join()}</span>}
        query={matches ? 'q' : ''}
        onQueryChange={() => {}}
        matches={matches}
        search={{
          placeholder: 'Search',
          ariaLabel: 'Search',
          clearAriaLabel: 'Clear',
          clearDescription: 'Clear',
        }}
        things="sections"
        loading={false}
        loadingMessage=""
        matchGroups={(found) =>
          sectioned
            .filter((c) => c.items.some((t) => found.includes(t)))
            .map((c) => ({ id: c.id, label: c.label, count: 1 }))
        }
        gallery
      />,
    );
  // The rail's rows in order: a heading as `# name`, a group as its name.
  const rows = () =>
    [...document.querySelector('[data-category-rail]')!.children].map((el) =>
      el.hasAttribute('data-rail-section')
        ? `# ${el.textContent}`
        : el.querySelector('[data-rail-label]')!.textContent,
    );

  it('heads each section’s groups once, above its first', () => {
    draw(null);
    expect(rows()).toEqual(['# livediagram', 'Diagrams', '# liveplanner', 'Forms', 'Cards']);
  });

  it('keeps the headings of a search’s result groups', () => {
    draw(['c']);
    expect(rows()).toEqual(['# liveplanner', 'Cards']);
  });

  it('draws no heading for a browse with no sections', () => {
    draw(null, CATEGORIES.map((c) => ({ ...c, items: [...c.items], section: undefined })) as never);
    expect(document.querySelector('[data-rail-section]')).toBeNull();
  });
});

describe('a search with no match here', () => {
  it('names where the words do find something, and goes there', () => {
    const go = vi.fn();
    const elsewhere = vi.fn((q: string) =>
      q === 'q'
        ? { hint: 'Pricing is in Convert.', go: { label: 'Open Convert', onClick: go } }
        : null,
    );
    rail({ matches: [], elsewhere });
    expect(elsewhere).toHaveBeenCalledWith('q');
    expect(screen.getByText('Pricing is in Convert.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open Convert' }));
    expect(go).toHaveBeenCalledOnce();
  });

  it('is the plain no-match state where nothing else has them', () => {
    rail({ matches: [], elsewhere: () => null });
    expect(screen.getByRole('button', { name: 'Clear Search' })).toBeTruthy();
    expect(screen.getByText('Try another word.')).toBeTruthy();
  });
});
