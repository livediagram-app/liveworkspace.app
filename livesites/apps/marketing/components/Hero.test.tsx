// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RECENT_DESIGNS_KEY } from '@livesites/api-schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { seededRandom } from '@livesites/design';
import { HERO_FAN_OPENING, HERO_FAN_SLOTS, shuffleFan } from '@/lib/hero-starts';
import { galleryTemplates } from '@/lib/template-gallery';
import { Hero } from './Hero';
import { HERO_FAN_SWAP_MS } from './HeroFan';

// docs/specs/019-marketing/marketing-site.md "Hero": the badge and the question, the template search
// with Start Blank in its bar, a returning visitor's recent designs, and the dealing fan.

let reduceMotion = false;
// Whether the window is wider than a phone (the fan's outer pair shows).
let wideScreen = true;
let observed: ((entries: { isIntersecting: boolean }[]) => void) | null = null;

beforeEach(() => {
  reduceMotion = false;
  wideScreen = true;
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: query.includes('reduce')
          ? reduceMotion
          : query.includes('640px')
            ? wideScreen
            : true,
        media: query,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
      }) as unknown as MediaQueryList,
  );
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
        observed = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// The fan's middle slot is the Blank Site's (HeroStartCard), so the templates fill the rest.
const START_SLOT = 2;
const TEMPLATES = galleryTemplates();
const nameOf = (id: string) => TEMPLATES.find((t) => t.id === id)!.name;

const fanTitles = () =>
  screen
    .getAllByRole('link')
    .filter((a) => a.getAttribute('href')?.includes('via=Home.HeroFan'))
    .map((a) => TEMPLATES.find((t) => a.textContent?.includes(t.name))?.name);

describe('the hero', () => {
  it('keeps the fan’s foot clip apart from the band’s side clip, so Safari never cuts the tour card’s top', () => {
    // Work Tracker 1875: a fan with both overflow-x and clip-path lost the raised middle card's top on Safari
    // while each swap's motion ran. The fan clips only its foot; the band clips the sides.
    const { container } = render(<Hero />);
    const fan = container.querySelector<HTMLElement>('.hero-fan')!;
    expect(fan.className).toContain('[clip-path:inset(-24rem_0_0_0)]');
    expect(fan.className).not.toMatch(/\boverflow-/);
    expect(fan.closest('section')!.className).toMatch(/\boverflow-x-clip\b/);
  });

  it('holds a Blank Site in the middle of the fan, a link that starts one at every breakpoint', () => {
    render(<Hero />);
    const starts = screen.getAllByRole('link', { name: /^Create a ?Blank Site/ });
    const start = starts.find((a) => a.closest('.hero-fan'))!;
    expect(start.getAttribute('href')).toBe('/new?start=blank&via=Home.HeroBlank');
    const slots = [...start.closest('.hero-fan')!.children];
    // The card, in its motion wrapper, in its slot.
    expect(slots.indexOf(start.parentElement!.parentElement!)).toBe(START_SLOT);
    expect(starts).toHaveLength(1);
  });

  it('asks the question under its two promise badges', () => {
    render(<Hero />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'What are you building today?',
    );
    const promises = within(screen.getByRole('list', { name: 'Our promises' })).getAllByRole(
      'listitem',
    );
    expect(promises.map((p) => p.textContent)).toEqual([
      'Free and open source',
      'No sign-up to start',
    ]);
  });

  it('lists the best matches as links that create them, once something is typed', () => {
    render(<Hero />);
    const box = screen.getByLabelText('Search templates');
    fireEvent.focus(box);
    expect(screen.queryByRole('list', { name: 'Matching templates' })).toBeNull();
    fireEvent.change(box, { target: { value: 'website' } });
    const list = screen.getByRole('list', { name: 'Matching templates' });
    const links = within(list).getAllByRole('link');
    expect(links.length).toBeGreaterThan(0);
    expect(links[0]!.getAttribute('href')).toBe('/new?template=bakery&via=Home.HeroSearch');
    expect(links[0]!.textContent).toContain('Harbour & Hearth');
    expect(screen.getByRole('link', { name: /Browse every template/ }).getAttribute('href')).toBe(
      '#templates',
    );
  });

  it('opens the top match on Enter, walks the list with the arrows, and clears on Escape', () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    render(<Hero />);
    const box = screen.getByLabelText<HTMLInputElement>('Search templates');
    box.focus();
    fireEvent.change(box, { target: { value: 'event' } });
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    const first = within(screen.getByRole('list', { name: 'Matching templates' })).getAllByRole(
      'link',
    )[0]!;
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(box);
    fireEvent.submit(box.form!);
    expect(assign).toHaveBeenCalledWith('/new?template=event&via=Home.HeroSearch');
    // An input method's own Escape drops a word, never the search.
    const typed = box.value;
    fireEvent.keyDown(box, { key: 'Escape', isComposing: true });
    expect(box.value).toBe(typed);
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(box.value).toBe('');
  });

  it('closes the matches when focus moves to Start Blank in the bar', () => {
    render(<Hero />);
    const box = screen.getByLabelText('Search templates');
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: 'website' } });
    expect(screen.getByRole('list', { name: 'Matching templates' })).toBeTruthy();
    const blank = within(screen.getByRole('search')).getByRole('link', { name: 'Start Blank' });
    fireEvent.focus(blank);
    expect(screen.queryByRole('list', { name: 'Matching templates' })).toBeNull();
    fireEvent.focus(box);
    expect(screen.getByRole('list', { name: 'Matching templates' })).toBeTruthy();
  });

  it('scrolls the search up when its matches would open below what a phone shows', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const rect = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockReturnValue({ bottom: window.innerHeight + 100 } as DOMRect);
    render(<Hero />);
    const box = screen.getByLabelText('Search templates');
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: 'website' } });
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
    rect.mockReturnValue({ bottom: 10 } as DOMRect);
    scrollIntoView.mockClear();
    fireEvent.change(box, { target: { value: '' } });
    fireEvent.change(box, { target: { value: 'event' } });
    expect(scrollIntoView).not.toHaveBeenCalled();
    rect.mockRestore();
  });

  it('says so when nothing matches', () => {
    render(<Hero />);
    const box = screen.getByLabelText('Search templates');
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: 'zzqqxx' } });
    expect(screen.getByText(/Nothing matches/)).toBeTruthy();
  });

  it('sends Start Blank to the wizard with no start screen after it, as the hero’s own funnel slot', () => {
    render(<Hero />);
    const link = within(screen.getByRole('search')).getByRole('link', { name: 'Start Blank' });
    expect(link.getAttribute('href')).toBe('/new?start=blank&via=Home.HeroBlank');
    expect(within(screen.getByRole('search')).queryAllByRole('menuitem', { hidden: true })).toEqual(
      [],
    );
  });

  it('deals the template fan for everyone, a returning visitor with recent work included', () => {
    const note = (n: number) =>
      JSON.stringify({
        v: 1,
        designs: Array.from({ length: n }, (_, i) => ({
          id: `d${i + 1}`,
          name: `Design ${i + 1}`,
          savedAt: Date.now() - (i + 1) * 3600e3,
          mode: 'pages',
        })),
      });
    localStorage.setItem(RECENT_DESIGNS_KEY, note(6));
    render(<Hero />);
    expect(fanTitles()).toHaveLength(HERO_FAN_SLOTS - 1);
    expect(screen.queryByRole('link', { name: /Explorer Home/ })).toBeNull();
  });
});

describe('the fan', () => {
  // A fixed random source, so this visit's shuffle is known.
  const deck = () =>
    shuffleFan(
      TEMPLATES.map((t) => t.id),
      seededRandom(7),
    );
  const titles = (ids: readonly string[]) => ids.map(nameOf);
  // The fan's template slots: every slot but the Blank Site's.
  const HAND = HERO_FAN_SLOTS - 1;
  beforeEach(() => {
    const random = seededRandom(7);
    vi.spyOn(Math, 'random').mockImplementation(random);
  });

  it("serves a fixed opening hand, then deals this visit's shuffled one over it", () => {
    const html = renderToStaticMarkup(<Hero />);
    for (const t of titles(HERO_FAN_OPENING)) expect(html).toContain(t.replace('&', '&amp;'));
    render(<Hero />);
    expect(fanTitles()).toEqual(titles(deck().slice(0, HAND)));
  });

  it('deals the next of the shuffled pool into one slot every few seconds', () => {
    vi.useFakeTimers();
    render(<Hero />);
    const first = fanTitles();
    act(() => {
      vi.advanceTimersByTime(HERO_FAN_SWAP_MS + 500);
    });
    const after = fanTitles();
    expect(after.filter((t, i) => t !== first[i])).toEqual(titles([deck()[HAND]!]));
  });

  it('holds while the pointer is on it, and off screen', () => {
    vi.useFakeTimers();
    const { unmount } = render(<Hero />);
    const first = fanTitles();
    const card = screen.getAllByRole('link').find((a) => a.textContent?.includes(first[2]!))!;
    fireEvent.pointerEnter(card.closest('div')!.parentElement!);
    act(() => {
      vi.advanceTimersByTime(HERO_FAN_SWAP_MS * 3);
    });
    expect(fanTitles()).toEqual(first);
    unmount();

    render(<Hero />);
    const again = fanTitles();
    act(() => observed?.([{ isIntersecting: false }]));
    act(() => {
      vi.advanceTimersByTime(HERO_FAN_SWAP_MS * 3);
    });
    expect(fanTitles()).toEqual(again);
  });

  it('shows all five only wider than a phone, and never swaps a card out of sight', () => {
    wideScreen = false;
    vi.useFakeTimers();
    render(<Hero />);
    const cards = () =>
      screen
        .getAllByRole('link')
        .filter((a) => a.getAttribute('href')?.includes('via=Home.HeroFan'));
    // The outer pair hides on a phone.
    const hides = cards().map((a) => {
      const words = a.parentElement!.className.split(' ');
      return words.includes('max-sm:hidden') ? 'phone' : 'always';
    });
    expect(hides).toEqual(['phone', 'always', 'always', 'phone']);
    const first = fanTitles();
    act(() => {
      vi.advanceTimersByTime(HERO_FAN_SWAP_MS * 12);
    });
    const after = fanTitles();
    expect([after[0], after[3]]).toEqual([first[0], first[3]]);
    expect(after.slice(1, 3)).not.toEqual(first.slice(1, 3));
  });

  it('never swaps under reduced motion', () => {
    reduceMotion = true;
    vi.useFakeTimers();
    render(<Hero />);
    const first = fanTitles();
    act(() => {
      vi.advanceTimersByTime(HERO_FAN_SWAP_MS * 3);
    });
    expect(fanTitles()).toEqual(first);
  });
});

describe('the site being built', () => {
  it('shows the editor building a real site from `lg`, one named picture, the fan below `lg`', () => {
    const { container } = render(<Hero />);
    const scene = screen.getByRole('img', { name: /building a bakery’s home page/ });
    expect(scene.closest('.lg\\:block')).not.toBeNull();
    expect(scene.querySelector('svg[viewBox="0 0 1200 700"]')).not.toBeNull();
    // It plays on load: the hero is the first screen.
    expect(container.querySelector('[data-scene-state]')?.getAttribute('data-scene-state')).toBe(
      'playing',
    );
    const fan = container.querySelector('.hero-fan')!;
    expect(fan.parentElement?.className).toBe('lg:hidden');
  });
});
