// @vitest-environment jsdom

// docs/specs/007-editor/pages-mode.md "The layout gallery", "An empty page offers its layouts":
// the gallery's categories down the side (chips on a phone), the category it opens on, search,
// the keyboard, Surprise Me and tiles.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, layOutPages, newSlidePage } from '@livedocuments/document';
import { SLIDE_LAYOUTS } from '@livedocuments/templates';
import { EditorContext } from '@/app/document/[id]/EditorContext';
import { LayoutGallery } from './LayoutGallery';

afterEach(() => cleanup());

const [slide] = layOutPages([newSlidePage('s', 'slide')]);
const tiles = () => [...document.querySelectorAll<HTMLElement>('[data-layout-tile]')];
const shownIds = () => tiles().map((t) => t.getAttribute('data-layout-tile'));
const rail = () => screen.getByRole('navigation', { name: 'Layout categories' });
const category = (name: RegExp) => within(rail()).getByRole('button', { name });
const chosen = () =>
  rail().querySelector('[aria-current="true"]')?.getAttribute('data-rail-category');
const inCategory = (id: string): string[] =>
  SLIDE_LAYOUTS.filter((l) => l.category === id).map((l) => l.id);
const search = (value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: 'Search layouts' }), {
    target: { value },
  });

function show(props: Partial<Parameters<typeof LayoutGallery>[0]> = {}) {
  const onApply = vi.fn();
  const onPreview = vi.fn();
  render(<LayoutGallery page={slide!} onApply={onApply} onPreview={onPreview} {...props} />);
  return { onApply, onPreview };
}

describe('LayoutGallery', () => {
  it('lists the categories down the side, with counts and no All, the chosen one’s layouts beside them', () => {
    show();
    const names = within(rail())
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(names[0]).toBe(`Intro${inCategory('intro').length}`);
    expect(names.some((n) => /^All/.test(n ?? ''))).toBe(false);
    expect(chosen()).toBe('intro');
    expect(shownIds()).toEqual(inCategory('intro'));
    fireEvent.click(category(/^Media/));
    expect(chosen()).toBe('media');
    expect(shownIds()).toEqual(inCategory('media'));
  });

  it.each([
    [0, 1, 'intro'],
    [1, 2, 'closing'],
    [1, 3, 'agenda'],
    [2, 3, 'closing'],
    [3, 6, 'content'],
  ])('opens page %i of %i on its likely category (%s)', (pageAt, pageCount, want) => {
    show({ pageAt, pageCount });
    expect(chosen()).toBe(want);
    expect(shownIds()).toEqual(inCategory(want));
  });

  it('opens a phone’s gallery on the same category, as a row of chips with no All', () => {
    show({ rail: false, pageAt: 1, pageCount: 4 });
    expect(screen.queryByRole('navigation', { name: 'Layout categories' })).toBeNull();
    const chips = screen.getByRole('group', { name: 'Layout categories' });
    expect(
      within(chips)
        .getByRole('button', { name: /^Agenda/ })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    expect(within(chips).queryByRole('button', { name: /^All/ })).toBeNull();
    fireEvent.click(within(chips).getByRole('button', { name: /^Data/ }));
    expect(shownIds()).toEqual(inCategory('data'));
    // A search hides the chips: it looks in every category.
    search('screenshot');
    expect(screen.queryByRole('group', { name: 'Layout categories' })).toBeNull();
  });

  it('searches across every category, grouped by category, the side list stepping back until it clears', () => {
    show();
    search('picture');
    const regions = screen.getAllByRole('region');
    expect(regions.length).toBeGreaterThan(1);
    const found = shownIds();
    expect(new Set(found.map((id) => SLIDE_LAYOUTS.find((l) => l.id === id)!.category)).size).toBe(
      regions.length,
    );
    expect(found.some((id) => !inCategory('intro').includes(id!))).toBe(true);
    expect(category(/^Intro/)).toHaveProperty('disabled', true);
    expect(chosen()).toBeUndefined();
    search('screenshot');
    expect(shownIds()).toEqual(['slide-screenshot']);
    search('');
    expect(chosen()).toBe('intro');
    expect(shownIds()).toEqual(inCategory('intro'));
  });

  it('says so when nothing matches, and clears back to the chosen category', () => {
    show();
    search('zzzz');
    expect(tiles()).toHaveLength(0);
    expect(screen.getByRole('button', { name: /Surprise Me/ })).toHaveProperty('disabled', true);
    // The empty state's own Clear Search (the search box carries one too).
    fireEvent.click(screen.getAllByRole('button', { name: 'Clear Search' }).at(-1)!);
    expect(shownIds()).toEqual(inCategory('intro'));
  });

  it('places a pressed tile, and previews one under the pointer', () => {
    const { onApply, onPreview } = show();
    fireEvent.click(category(/^Media/));
    const tile = document.querySelector('[data-layout-tile="slide-photo-words"]')!;
    fireEvent.pointerEnter(tile);
    expect(onPreview).toHaveBeenLastCalledWith('slide-photo-words', 'pointer');
    fireEvent.click(tile);
    expect(onApply).toHaveBeenCalledWith('slide-photo-words');
  });

  it('walks the categories and tiles by keyboard', () => {
    const { onPreview } = show();
    const intro = category(/^Intro/);
    intro.focus();
    fireEvent.keyDown(intro, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(category(/^Agenda/));
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(document.activeElement).toBe(category(/^Closing/));
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(document.activeElement).toBe(intro);
    fireEvent.keyDown(intro, { key: 'ArrowRight' });
    const first = tiles()[0]!;
    expect(document.activeElement).toBe(first);
    expect(onPreview).toHaveBeenLastCalledWith(first.getAttribute('data-layout-tile'), 'focus');
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(tiles()[1]);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(first);
    // Left from a row's first tile goes back to the chosen category; Up from the top row to the search.
    fireEvent.keyDown(first, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(intro);
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Search layouts' }));
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    expect(document.activeElement).not.toBe(first);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: 'Tab' });
    expect(document.activeElement).toBe(first);
  });

  it('lands Surprise Me on a layout of the chosen category, through its own handler where given', () => {
    const onApply = vi.fn();
    const onSurprise = vi.fn();
    render(
      <LayoutGallery page={slide!} onApply={onApply} onSurprise={onSurprise} onPreview={vi.fn()} />,
    );
    fireEvent.click(category(/^Media/));
    fireEvent.click(screen.getByRole('button', { name: /Surprise Me/ }));
    expect(onApply).not.toHaveBeenCalled();
    const picked = onSurprise.mock.calls[0]![0];
    expect(SLIDE_LAYOUTS.find((l) => l.id === picked)!.category).toBe('media');
  });

  it('marks the layout it last placed as Placed, and moves the mark with the next one', () => {
    const onApply = vi.fn();
    render(<LayoutGallery page={slide!} onApply={onApply} onPreview={vi.fn()} />);
    const placed = () => [...document.querySelectorAll('[data-layout-tile][aria-current="true"]')];
    expect(placed()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: /Surprise Me/ }));
    const first = onApply.mock.calls[0]![0];
    expect(placed().map((t) => t.getAttribute('data-layout-tile'))).toEqual([first]);
    expect(within(placed()[0] as HTMLElement).getByText('Placed')).not.toBeNull();
    const other = tiles().find((t) => t.getAttribute('data-layout-tile') !== first)!;
    fireEvent.click(other);
    expect(placed()).toEqual([other]);
  });

  it('takes the Placed mark away with the layout on an undo', () => {
    const page = { ...newSlidePage('s', 'slide'), x: 0, y: 0 };
    const [laid] = layOutPages([page]);
    const show = (ids: string[]) => {
      const elements = ids.map((id) => ({ ...createShape('square', 40, 40), id }));
      const activeTab = { id: 't', name: 'T', pages: [page], elements };
      return (
        <EditorContext.Provider value={{ tabs: [], activeTab } as never}>
          <LayoutGallery page={laid!} onApply={vi.fn()} onPreview={vi.fn()} />
        </EditorContext.Provider>
      );
    };
    const { rerender } = render(show(['mine']));
    const marked = () =>
      document.querySelectorAll('[data-layout-tile][aria-current="true"]').length;
    fireEvent.click(screen.getByRole('button', { name: /Surprise Me/ }));
    rerender(show(['laid-1', 'laid-2']));
    expect(marked()).toBe(1);
    rerender(show(['mine']));
    expect(marked()).toBe(0);
  });
});

describe('LayoutTile', () => {
  it('draws its preview only once it comes near view', async () => {
    const { act } = await import('@testing-library/react');
    const seen: ((hit: boolean) => void)[] = [];
    const IO = class {
      constructor(cb: (e: { isIntersecting: boolean }[]) => void) {
        seen.push((hit) => cb([{ isIntersecting: hit }]));
      }
      observe() {}
      disconnect() {}
    };
    const prior = globalThis.IntersectionObserver;
    globalThis.IntersectionObserver = IO as unknown as typeof IntersectionObserver;
    const { LayoutTile } = await import('./LayoutTile');
    const layout = SLIDE_LAYOUTS[0]!;
    const onPreview = vi.fn();
    const { container } = render(
      <LayoutTile
        layout={layout}
        page={slide!}
        width={160}
        described
        scrollRoot={{ current: null }}
        onPick={vi.fn()}
        onPreview={onPreview}
      />,
    );
    expect(container.querySelector('svg')).toBeNull();
    act(() => seen[0]!(false));
    expect(container.querySelector('svg')).toBeNull();
    act(() => seen[0]!(true));
    expect(container.querySelector('svg')).not.toBeNull();
    fireEvent.focus(container.querySelector('[data-layout-tile]')!);
    expect(onPreview).toHaveBeenCalledWith(layout.id, 'focus');
    expect(screen.getByText(layout.description)).not.toBeNull();
    globalThis.IntersectionObserver = prior;
  });
});
