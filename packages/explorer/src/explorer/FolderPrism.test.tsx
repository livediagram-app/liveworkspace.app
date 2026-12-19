import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { APPS, type App, type Folder } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { siteOf } from '../words';
import { Explorer } from './Explorer';
import {
  PRISM_AWAY,
  PRISM_FROST_MARGIN,
  PRISM_GLOW_OPACITY,
  PRISM_MIX,
  PrismFolder,
  mixHex,
  paperStyles,
  prismColour,
  prismPapers,
  prismTint,
} from './FolderPrism';

// The prism folder (one-explorer.md "The folder card: a prism folder", Work Tracker 1829): lit by the apps inside, the
// newest three things as papers, its states, its contrast on every app's light, and the frost's budget.

const folder = (id: string, parentId: string | null = null): Folder => ({
  id,
  name: id,
  parentId,
  teamId: null,
  ownerId: 'user_me',
  createdAt: 1,
  updatedAt: 1,
});

// A DataTransfer as a browser hands one to every event of a drag.
function transfer() {
  const data = new Map<string, string>();
  return {
    get types() {
      return [...data.keys()];
    },
    setData: (type: string, value: string) => void data.set(type, value),
    getData: (type: string) => data.get(type) ?? '',
    effectAllowed: 'all',
    dropEffect: 'none',
  };
}

const vars = (style: ReturnType<typeof prismTint>) => style as Record<string, string>;

describe('the light from the apps inside', () => {
  it('mixes an app’s accent with its deep shade for light, and takes the accent for dark', () => {
    expect(mixHex('#000000', '#ffffff')).toBe('#808080');
    expect(mixHex('#0ea5e9', '#0369a1')).toBe('#0987c5');
    expect(prismColour('livediagram', false)).toBe('#0987c5');
    expect(prismColour('livediagram', true)).toBe(siteOf('livediagram').accent);
  });

  it('is the plain surface for a folder with no app’s items', () => {
    expect(prismTint([])).toBeUndefined();
  });

  it('lights a one-app folder from the top right in its colour, and washes the back and pocket', () => {
    const tint = vars(prismTint([['liveplanner', 4]]));
    const light = prismColour('liveplanner', false);
    const dark = prismColour('liveplanner', true);
    expect(tint['--prism-glow']).toBe(
      `radial-gradient(110% 120% at 100% 0%, color-mix(in oklab, ${light} ${PRISM_MIX.glow.light}%, transparent), transparent 70%)`,
    );
    expect(tint['--prism-glow-dark']).toContain(`${dark} ${PRISM_MIX.glow.dark}%`);
    expect(tint['--prism-back']).toBe(`color-mix(in oklab, ${light} 7%, #ffffff)`);
    expect(tint['--prism-back-dark']).toBe(
      `color-mix(in oklab, ${dark} 14%, var(--color-slate-800))`,
    );
    expect(tint['--prism-wash']).toBe(`color-mix(in oklab, ${light} 5%, transparent)`);
    expect(tint['--prism-wash-dark']).toBe(`color-mix(in oklab, ${dark} 10%, transparent)`);
  });

  it('gives each app of a mixed folder a corner, sized by its share, the leading app washing the folder', () => {
    const tint = vars(
      prismTint([
        ['livedocuments', 3],
        ['livediagram', 2],
        ['liveknowledge', 1],
      ]),
    );
    const lights = tint['--prism-glow']!.split('radial-gradient(').slice(1);
    expect(lights).toHaveLength(3);
    expect(lights[0]).toContain('at 100% 0%');
    expect(lights[1]).toContain('at 0% 0%');
    expect(lights[2]).toContain('at 100% 100%');
    // A larger share, a larger light: 70 + 40 * sqrt(share).
    expect(lights[0]).toMatch(/^98% 108%/);
    expect(lights[2]).toMatch(/^86% 96%/);
    expect(tint['--prism-back']).toContain(prismColour('livedocuments', false));
  });

  it('has a corner for every app at once', () => {
    const all = APPS.map((app, i) => [app, i + 1] as [App, number]);
    expect(vars(prismTint(all))['--prism-glow']!.split('radial-gradient(')).toHaveLength(
      APPS.length + 1,
    );
  });

  it('brightens by its layer alone: 22% (30% dark) at rest, 1.3 times hovered, 1.6 times under a drag', () => {
    expect(PRISM_MIX.glow.light * PRISM_GLOW_OPACITY.rest).toBeCloseTo(22, 0);
    expect(PRISM_MIX.glow.dark * PRISM_GLOW_OPACITY.rest).toBeCloseTo(30, 0);
    expect(PRISM_GLOW_OPACITY.hover / PRISM_GLOW_OPACITY.rest).toBeCloseTo(1.3);
    expect(PRISM_GLOW_OPACITY.drop / PRISM_GLOW_OPACITY.rest).toBeCloseTo(1.6);
  });
});

describe('the papers', () => {
  const items = [1, 2, 3, 4].map((i) => makeItem(i));

  it('stand the newest three things inside, items first, then subfolders', () => {
    expect(
      prismPapers({ items: items.slice(0, 1) }, [folder('a'), folder('b')]).map((p) => p.key),
    ).toEqual(['i:item-1', 'f:a', 'f:b']);
    expect(prismPapers({ items }, [folder('a')])).toHaveLength(3);
    expect(prismPapers(undefined, [])).toEqual([]);
  });

  it('stand straight alone, tilt apart in twos and threes, and fan from the middle', () => {
    expect(paperStyles(1)).toEqual([{ '--x': '27%', '--r': '0deg', '--dy': '0px', '--fx': '0%' }]);
    expect(paperStyles(2).map((s) => (s as Record<string, string>)['--r'])).toEqual([
      '-6deg',
      '5deg',
    ]);
    const three = paperStyles(3) as Record<string, string>[];
    expect(three.map((s) => s['--x'])).toEqual(['5%', '27%', '49%']);
    expect(three.map((s) => s['--dy'])).toEqual(['8px', '0px', '8px']);
    expect(three.map((s) => s['--fx'])).toEqual(['-8.7%', '0%', '8.7%']);
    expect(paperStyles(5)).toHaveLength(3);
    expect(paperStyles(0)).toEqual([]);
  });
});

// WCAG contrast over the pocket at its most lit: under a drag, at the corner where the leading app's light is full,
// the pocket's glass over it, then its wash. Text must reach 4.5:1, the ⋯'s glyph 3:1.
describe('contrast on every app’s light', () => {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const over = (top: number[], alpha: number, under: number[]) =>
    top.map((v, i) => v * alpha + under[i]! * (1 - alpha));
  const lum = (c: number[]) => {
    const [r, g, b] = c.map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const ratio = (a: number[], b: number[]) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x! + 0.05) / (y! + 0.05);
  };
  // The card's surface, the glass's colour and opacity, and the text's inks (the widgets' ink, slate-600; slate-100,
  // slate-300), per theme: dark is the Steel palette's slate-800 (tailwind-config's `.dark`).
  const THEMES = {
    light: {
      surface: '#ffffff',
      glass: [255, 255, 255],
      glassAlpha: 0.86,
      ink: '#17153a',
      muted: '#475569',
    },
    dark: {
      surface: '#16202e',
      glass: [22, 32, 46],
      glassAlpha: 0.84,
      ink: '#f1f5f9',
      muted: '#cbd5e1',
    },
  } as const;

  for (const theme of ['light', 'dark'] as const)
    for (const app of APPS)
      it(`keeps the name and count readable on ${app}’s light, ${theme}`, () => {
        const t = THEMES[theme];
        const dark = theme === 'dark';
        const colour = rgb(prismColour(app, dark));
        const back = over(colour, PRISM_MIX.back[theme] / 100, rgb(t.surface));
        const lit = over(colour, PRISM_MIX.glow[theme] / 100, back);
        const pocket = over(
          colour,
          PRISM_MIX.wash[theme] / 100,
          over([...t.glass], t.glassAlpha, lit),
        );
        expect(ratio(rgb(t.ink), pocket)).toBeGreaterThanOrEqual(4.5);
        expect(ratio(rgb(t.muted), pocket)).toBeGreaterThanOrEqual(4.5);
      });
});

describe('a folder card on the Explorer page', () => {
  beforeEach(() => localStorage.removeItem('liveworkspace:explorer-view-mode'));
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  const renderFiles = (index: ReturnType<typeof createFakeIndex>) =>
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
  const card = (id: string) => document.querySelector<HTMLElement>(`[data-folder-card="${id}"]`)!;

  it('lights up from the apps of a file moved in, says where a held file goes, and fans under it', async () => {
    const index = createFakeIndex({
      folders: [folder('plans'), folder('bare')],
      items: [
        makeItem(1, { folderId: 'plans' }),
        makeItem(9, { app: 'livediagram', kind: 'canvas', title: 'Launch Flow' }),
      ],
    });
    renderFiles(index);
    await waitFor(() => expect(card('plans').hasAttribute('data-tinted')).toBe(true));
    expect(card('bare').hasAttribute('data-tinted')).toBe(false);
    expect(card('plans').style.getPropertyValue('--prism-back')).toContain(
      prismColour('liveplanner', false),
    );

    const file = await waitFor(() => {
      const el = document.querySelector('[data-item-card="item-9"]');
      expect(el).toBeTruthy();
      return el!;
    });
    const dt = transfer();
    fireEvent.dragStart(file, { dataTransfer: dt });
    fireEvent.dragEnter(card('bare'), { dataTransfer: dt });
    fireEvent.dragOver(card('bare'), { dataTransfer: dt });
    expect(card('bare').getAttribute('data-drop-over')).toBe('true');
    expect(await screen.findByText('Move into bare')).toBeTruthy();
    fireEvent.drop(card('bare'), { dataTransfer: dt });
    fireEvent.dragEnd(file, { dataTransfer: dt });
    expect(card('bare').hasAttribute('data-drop-over')).toBe(false);

    // The previews are read again: the folder now holds a canvas, and glows in livediagram's colour.
    await waitFor(() => expect(card('bare').hasAttribute('data-tinted')).toBe(true));
    expect(card('bare').style.getPropertyValue('--prism-back')).toContain(
      prismColour('livediagram', false),
    );
    expect(card('bare').querySelector('[data-folder-apps]')!.getAttribute('data-folder-apps')).toBe(
      'livediagram',
    );
  });

  it('is selected while its menu is open, with a tick, and opens on a press anywhere but its menu', async () => {
    const onNavigate = vi.fn();
    const index = createFakeIndex({ folders: [folder('work')], items: [] });
    render(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={onNavigate}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
      />,
    );
    const menu = await screen.findByRole('button', { name: 'Menu for work' });
    expect(card('work').hasAttribute('data-selected')).toBe(false);
    fireEvent.click(menu);
    await screen.findByRole('menu');
    expect(card('work').getAttribute('data-selected')).toBe('true');
    expect(onNavigate).not.toHaveBeenCalled();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await waitFor(() => expect(card('work').hasAttribute('data-selected')).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Open work' }));
    expect(onNavigate).toHaveBeenCalledWith({ kind: 'folder', id: 'work' }, expect.any(String));
    // Its name, on the pocket above the papers, takes the pointer and opens it too; the papers never do.
    onNavigate.mockClear();
    const name = card('work').querySelector<HTMLElement>('[data-prism-name]')!;
    expect(name.className).toContain('pointer-events-auto');
    fireEvent.click(name);
    expect(onNavigate).toHaveBeenCalledWith({ kind: 'folder', id: 'work' }, expect.any(String));
    expect(card('work').querySelector('.lw-prism-papers')).toBeTruthy();
  });

  // Work Tracker 1974: the papers the folder previews bring fade in as they arrive, rather than popping in.
  it('fades in the papers that arrive after the card is drawn', async () => {
    const index = createFakeIndex({
      folders: [folder('plans')],
      items: [makeItem(1, { folderId: 'plans' })],
    });
    renderFiles(index);
    await waitFor(() =>
      expect(card('plans').querySelectorAll('[data-prism-paper]')).toHaveLength(1),
    );
    expect(card('plans').querySelector('.lw-prism-papers')!.hasAttribute('data-prism-arrive')).toBe(
      true,
    );
  });

  it('shows at once the papers known when the card mounts', () => {
    render(
      <PrismFolder
        attrs={{}}
        name="Known"
        tint={undefined}
        selected={false}
        dropOver={false}
        onOpen={vi.fn()}
        papers={[{ key: 'i:1', kind: 'item', style: {}, content: 'paper' }]}
        rename={null}
        menuButton={null}
        count="1 plan"
      />,
    );
    expect(document.querySelector('.lw-prism-papers')!.hasAttribute('data-prism-arrive')).toBe(
      false,
    );
  });

  it('draws sixty folders within budget', async () => {
    const folders = Array.from({ length: 60 }, (_, i) => folder(`f${i}`));
    const items = folders.flatMap((f, i) => [
      makeItem(i * 3 + 1, { folderId: f.id }),
      makeItem(i * 3 + 2, { folderId: f.id, app: 'livediagram', kind: 'canvas' }),
      makeItem(i * 3 + 3, { folderId: f.id, app: 'livedocuments', kind: 'document' }),
    ]);
    const index = createFakeIndex({ folders, items });
    renderFiles(index);
    await waitFor(() => expect(card('f59').querySelectorAll('[data-prism-paper]')).toHaveLength(3));
    expect(index.count('folderPreviews')).toBe(1);
    cleanup();
    const cpu = cpuMsOf(() => {
      renderFiles(index);
    });
    expect(cpu).toBeLessThan(cpuBudgetMs(400));
  });
});

describe('the frost’s budget', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('marks a card a screen off as away, and never changes the frost while the page scrolls', async () => {
    const observed: Element[] = [];
    let margin: string | undefined;
    let report: (entries: { target: Element; isIntersecting: boolean }[]) => void = () => {};
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: typeof report, options?: IntersectionObserverInit) {
          report = cb;
          margin = options?.rootMargin;
        }
        observe(el: Element) {
          observed.push(el);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    // A fresh module: the observer is made once, on the first card.
    vi.resetModules();
    const { Explorer: FreshExplorer } = await import('./Explorer');
    const index = createFakeIndex({ folders: [folder('far')], items: [] });
    render(
      <FreshExplorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
      />,
    );
    const el = await waitFor(() => {
      const found = document.querySelector('[data-folder-card="far"]');
      expect(found).toBeTruthy();
      return found!;
    });
    expect(observed).toContain(el);
    // A screen's height of margin, so a fling never brings in a card before its frost.
    expect(margin).toBe(PRISM_FROST_MARGIN);
    expect(PRISM_FROST_MARGIN).toBe('100% 0px');
    act(() => report([{ target: el, isIntersecting: false }]));
    expect(el.hasAttribute(PRISM_AWAY)).toBe(true);
    act(() => report([{ target: el, isIntersecting: true }]));
    expect(el.hasAttribute(PRISM_AWAY)).toBe(false);

    // A scroll, a pause and a scroll again (a finger on an iPad) leave the page and the card as they were: switching
    // the blur off and on under the finger flashed the papers through the pocket (Work Tracker 1867).
    vi.useFakeTimers();
    const marks = () => [...document.documentElement.attributes].map((a) => a.name).join(' ');
    const before = marks();
    fireEvent.scroll(window);
    expect(marks()).toBe(before);
    vi.advanceTimersByTime(300);
    fireEvent.scroll(window);
    expect(marks()).toBe(before);
    expect(el.hasAttribute(PRISM_AWAY)).toBe(false);
  });
});

// The frost never switches on a scroll mark (Work Tracker 1867): the pocket's look is the card's own, never the page's.
describe('the frost under a scroll', () => {
  it('has no rule that drops the blur while the page scrolls', () => {
    const css = readFileSync(join(__dirname, '../../explorer.css'), 'utf8');
    expect(css).not.toContain('data-prism-scrolling');
    // Off screen is the only state that drops it.
    expect(css).toMatch(
      /\.lw-prism\[data-prism-away\] \.lw-prism-pocket \{\s*-webkit-backdrop-filter: none;/,
    );
  });
});
