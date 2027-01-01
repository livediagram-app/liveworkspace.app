import { render, screen, within } from '@testing-library/react';
import { BRAND_APPS } from '@liveworkspace/brand';
import { type App } from '@liveworkspace/index-client';
import { APP_NAMES } from '@liveworkspace/sites';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { WorkKinds, defaultStartHref, kitsUrl } from './WorkKinds';
import {
  BEST_BLANKS,
  WORK_KINDS,
  WORK_KINDS_PER_APP,
  workKindMakeQuery,
  workKindQuery,
  workTiles,
} from './work-kinds';

// What Home's hero pictures (liveworkspace/docs/specs/004-index/one-explorer.md "What you can make, on Home's hero"): each app's own
// kinds, one per app in no app, every set built the same way, each tile in its own app's colours and opening its app's
// start on its kind's category, before anything is made (Work Tracker 1617).

const APPS = APP_NAMES;

const EXPECTED: Record<App, { labels: string[]; queries: string[] }> = {
  livediagram: {
    labels: ['Flowchart', 'Mind Map', 'Whiteboard', 'Workshop'],
    queries: [
      'category=processes&card=flowchart',
      'category=ideas&card=mindmap',
      'mode=draw&category=recommended&card=whiteboard',
      'mode=workshop&category=recommended&card=blank-session',
    ],
  },
  liveplanner: {
    labels: ['Board', 'Sheet', 'Dashboard', 'Form'],
    queries: ['category=boards', 'category=sheets', 'category=dashboards', 'category=forms'],
  },
  livedocuments: {
    labels: ['Article', 'Slide Deck', 'Infographic', 'Poster'],
    queries: [
      'category=blank-pages&card=blank-article',
      'category=blank-pages&card=blank-slide-deck',
      'category=blank-pages&card=blank-infographic',
      'category=events&card=event-poster',
    ],
  },
  livedesign: {
    labels: ['Logo', 'App Wireframe', 'Web Wireframe', 'Photo'],
    queries: [
      'category=blank-pages&card=blank-logo',
      'category=blank-pages&card=blank-wireframe-phone',
      'category=blank-pages&card=blank-wireframe-browser',
      'category=photos&card=photo-edit',
    ],
  },
  livehuddle: {
    labels: ['Virtual Office', 'Team Pod', 'Coworking Space', 'All-Hands Hall'],
    queries: [
      'category=office&card=virtual-office',
      'category=office&card=team-pod',
      'category=office&card=coworking-space',
      'category=events&card=all-hands-hall',
    ],
  },
  liveknowledge: { labels: ['Company Wiki'], queries: ['category=team'] },
  livesites: {
    labels: ['Website', 'Landing Page', 'Portfolio', 'Blog'],
    queries: [
      'category=blank-pages&card=blank-wireframe-browser',
      'category=landing',
      'category=portfolio',
      'category=blog',
    ],
  },
  livemanage: { labels: ['Person'], queries: ['category=person'] },
};

// Each app ticked alone in Which apps (Work Tracker 1831): its best blank options, best first (BEST_BLANKS). The
// apps with four show them all; liveknowledge and livemanage have one, so three other apps fill the gap.
const BEST: Record<App, string[]> = {
  livediagram: ['Flowchart', 'Whiteboard', 'Mind Map', 'Workshop'],
  liveplanner: ['Board', 'Sheet', 'Form', 'Dashboard'],
  livedocuments: ['Article', 'Slide Deck', 'Infographic', 'Poster'],
  livedesign: ['Logo', 'Web Wireframe', 'App Wireframe', 'Photo'],
  livehuddle: ['Virtual Office', 'All-Hands Hall', 'Team Pod', 'Coworking Space'],
  liveknowledge: ['Knowledgebase'],
  livesites: ['Website', 'Blog', 'Landing Page', 'Portfolio'],
  livemanage: ['Person'],
};
const FOUR = APPS.filter((a) => a !== 'liveknowledge' && a !== 'livemanage');

const tilesOf = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[data-work-kind]')];

/** A set's shape, with its words and colours left out: what must match from app to app. */
function shape(root: HTMLElement): string {
  const clone = root.cloneNode(true) as HTMLElement;
  // Start a Project, under every set, is liveworkspace's own bar: the same whatever the app, its marks' ids aside.
  clone.querySelector('[data-work-kits]')?.remove();
  for (const el of clone.querySelectorAll('*')) {
    for (const name of [
      'href',
      'aria-label',
      'title',
      'style',
      'data-work-kind',
      'data-work-app',
      'data-work-extra',
    ])
      el.removeAttribute(name);
    // A picture's own drawing differs by kind; its frame does not.
    if (el.localName === 'svg') while (el.childNodes.length > 1) el.removeChild(el.lastChild!);
    // A name's text differs by kind, a word break in it (`<wbr>`) included; its box does not.
    if (el.localName === 'span' && [...el.children].every((c) => c.localName === 'wbr'))
      el.textContent = '';
  }
  // The note that other apps fill the set sits on the heading's row and moves nothing.
  clone.querySelector('[data-work-extras]')?.remove();
  clone.removeAttribute('data-work-kinds');
  return clone.outerHTML;
}

const href = (app: App, query: string) => `https://${app}.test/new?${query}`;

describe('WorkKinds', () => {
  it.each(FOUR)(
    'shows %s’s best blank options alone, each opening its app’s start on its category',
    (app) => {
      const { container } = render(<WorkKinds app={app} apps={[app]} startHref={href} />);
      const set = screen.getByRole('region', { name: 'What you can make' });
      expect(set.getAttribute('data-work-kinds')).toBe(app);
      const tiles = tilesOf(container);
      expect(tiles.map((t) => t.textContent)).toEqual(BEST[app]);
      expect(tiles.map((t) => t.getAttribute('data-work-app'))).toEqual(Array(4).fill(app));
      const queryOf = (label: string) =>
        EXPECTED[app].queries[EXPECTED[app].labels.indexOf(label)]!;
      expect(tiles.map((t) => t.getAttribute('href'))).toEqual(
        BEST[app].map((label) => href(app, queryOf(label))),
      );
      // One app's set says only what each makes; nothing is marked as from another app.
      for (const [i, label] of BEST[app].entries())
        expect(within(set).getByRole('link', { name: `New ${label}` })).toBe(tiles[i]);
      expect(container.querySelector('[data-work-extra], [data-work-extras]')).toBeNull();
      // Each draws in its own app's colours, set on the tile for the picture's `brand` classes.
      for (const t of tiles) {
        expect(t.style.getPropertyValue('--wk-500')).toBe(BRAND_APPS[app].ramp[500]);
        expect(t.querySelector('svg.lw-work-art')?.getAttribute('aria-hidden')).toBe('true');
      }
    },
  );

  it('ranks only each app’s own kinds, and liveknowledge’s one as a Knowledgebase', () => {
    for (const app of APPS)
      for (const { id } of BEST_BLANKS[app]) expect(WORK_KINDS[app].map((k) => k.id)).toContain(id);
    expect(BEST_BLANKS.liveknowledge).toEqual([
      { id: 'company-knowledgebase', label: 'Knowledgebase' },
    ]);
  });

  it('shares four evenly between two apps, best first', () => {
    const { container } = render(
      <WorkKinds app="liveplanner" apps={['livedocuments', 'livediagram']} startHref={href} />,
    );
    const tiles = tilesOf(container);
    expect(tiles.map((t) => t.textContent)).toEqual([
      'Flowchart',
      'Whiteboard',
      'Article',
      'Slide Deck',
    ]);
    // A set of two apps names the app each tile opens in.
    expect(tiles[2]!.getAttribute('aria-label')).toBe('New Article in livedocuments');
    expect(screen.getByRole('region').getAttribute('data-work-kinds')).toBe(
      'livedocuments,livediagram',
    );
    expect(container.querySelector('[data-work-extras]')).toBeNull();
  });

  it('fills liveknowledge alone with other apps’ best, last and said on the heading’s row', () => {
    const { container } = render(
      <WorkKinds app="liveknowledge" apps={['liveknowledge']} startHref={href} />,
    );
    const tiles = tilesOf(container);
    expect(tiles.map((t) => t.textContent)).toEqual([
      'Knowledgebase',
      'Canvas',
      'Plan',
      'Document',
    ]);
    expect(tiles.map((t) => t.getAttribute('data-work-app'))).toEqual([
      'liveknowledge',
      'livediagram',
      'liveplanner',
      'livedocuments',
    ]);
    expect(tiles.map((t) => t.hasAttribute('data-work-extra'))).toEqual([false, true, true, true]);
    expect(tiles[0]!.getAttribute('href')).toBe(href('liveknowledge', 'category=team'));
    expect(tiles[1]!.getAttribute('aria-label')).toBe('New Canvas in livediagram');
    const note = container.querySelector('[data-work-extras]')!;
    expect(note.textContent).toBe('+3 from other apps');
    // On the heading's own row, so the tiles stand where they would without it.
    expect(note.parentElement).toBe(
      screen.getByRole('heading', { name: 'What you can make' }).parentElement,
    );
    // The same four-tile grid as any one app's.
    expect(container.querySelector('ul')!.className).toContain('grid-cols-4');
    // Too long for a four-across tile on a phone: it may break where its words meet, never mid-word, and its text and
    // name stay whole.
    const name = tiles[0]!.querySelector('span')!;
    expect(name.innerHTML).toBe('Knowledge<wbr>base');
    expect(tiles[0]!.getAttribute('aria-label')).toBe('New Knowledgebase in liveknowledge');
    expect(tiles[1]!.querySelector('wbr')).toBeNull();
  });

  it('gives liveknowledge’s spare turns to the other ticked app, with no extras', () => {
    const tiles = workTiles(['liveknowledge', 'livedesign']);
    expect(tiles.map((t) => t.label)).toEqual([
      'Logo',
      'Web Wireframe',
      'App Wireframe',
      'Knowledgebase',
    ]);
    expect(tiles.some((t) => t.extra)).toBe(false);
  });

  it('gives three apps two of the first’s and one of each other’s, and five apps six tiles, one each', () => {
    expect(workTiles(['livehuddle', 'liveplanner', 'livediagram']).map((t) => t.label)).toEqual([
      'Flowchart',
      'Whiteboard',
      'Board',
      'Virtual Office',
    ]);
    expect(
      workTiles(['livediagram', 'liveplanner', 'livedocuments', 'livedesign']).map((t) => t.app),
    ).toEqual(['livediagram', 'liveplanner', 'livedocuments', 'livedesign']);
    const five = workTiles([
      'livediagram',
      'liveplanner',
      'livedocuments',
      'livedesign',
      'livehuddle',
    ]);
    expect(five.map((t) => t.label)).toEqual([
      'Flowchart',
      'Whiteboard',
      'Board',
      'Article',
      'Logo',
      'Virtual Office',
    ]);
    const { container } = render(
      <WorkKinds
        app="liveplanner"
        apps={['livediagram', 'liveplanner', 'livedocuments', 'livedesign', 'livehuddle']}
        startHref={href}
      />,
    );
    // Six stand in All's grid, three over three: each tile two of a row's six half-columns.
    expect(container.querySelector('ul')!.className).toContain('grid-cols-6');
    const cells = [...container.querySelectorAll('li')].map((li) => li.className);
    expect(cells.every((c) => c.includes('col-span-2'))).toBe(true);
    expect(cells.some((c) => c.includes('col-start-3'))).toBe(false);
  });

  it('keeps All Apps’ set: one per app, whatever the host', () => {
    expect(workTiles(null).map((t) => t.label)).toEqual([
      'Canvas',
      'Plan',
      'Document',
      'Design',
      'Space',
      'Knowledgebase',
      'Site',
      'Person',
    ]);
    // An empty pick is taken as none ticked: every other app's best fills the set.
    expect(workTiles([]).every((t) => t.extra)).toBe(true);
  });

  it('builds every app’s set the same way: one layout, size and spacing', () => {
    const shapes = APPS.map((app) => {
      // liveknowledge's set holds three from other apps, laid as any app's four.
      const { container, unmount } = render(<WorkKinds app={app} apps={[app]} startHref={href} />);
      const s = shape(container.firstElementChild as HTMLElement);
      unmount();
      return s;
    });
    expect(new Set(shapes).size).toBe(1);
    for (const app of FOUR) expect(WORK_KINDS[app]).toHaveLength(WORK_KINDS_PER_APP);
    expect(WORK_KINDS.liveknowledge).toHaveLength(1);
    expect(WORK_KINDS.livemanage).toHaveLength(1);
  });

  it('lays an app’s four two by two once the hero is wide, and All’s eight three to a row, the last two centred', () => {
    const { container: one } = render(
      <WorkKinds app="livehuddle" apps={['livehuddle']} startHref={href} />,
    );
    expect(one.querySelector('ul')!.className).toContain('grid-cols-4 gap-2');
    expect(one.querySelector('ul')!.className).toContain('@4xl:grid-cols-2');
    const { container: all } = render(<WorkKinds app="livehuddle" apps={null} startHref={href} />);
    const grid = all.querySelector('ul')!.className;
    expect(grid).toContain('grid-cols-6');
    expect(grid).not.toContain('@4xl:grid-cols');
    // Eight tiles, three to a row: the last two stand centred, and Start a Project keeps its bar under the grid.
    const cells = [...all.querySelectorAll('ul > li')].map((li) => li.className);
    expect(cells).toHaveLength(8);
    expect(cells.every((c) => c.includes('col-span-2'))).toBe(true);
    expect(cells[6]).toContain('col-start-2');
    expect(all.querySelector('ul [data-work-kits="card"]')).toBeNull();
    expect(all.querySelectorAll('[data-work-kits]')).toHaveLength(1);
    expect(one.querySelector('[data-work-kits=""]')).not.toBeNull();
    // Every tile is the same tile as an app's own; only the grid, and on a phone the name's size, differ.
    const tileClass = (root: HTMLElement) => root.querySelector('[data-work-kind]')!.className;
    expect(tileClass(all)).toBe(tileClass(one));
    // Small names in a narrow hero in either; All's small again beside the hero's words.
    expect(all.querySelector('[data-work-kind] span')!.className).toContain('@4xl:text-[11px]');
    expect(one.querySelector('[data-work-kind] span')!.className).not.toContain('@4xl:text-');
  });

  it('shows one per app in no app, each in that app’s colours and named by its kind', () => {
    const { container } = render(<WorkKinds app="liveplanner" apps={null} startHref={href} />);
    const tiles = tilesOf(container);
    expect(tiles.map((t) => t.getAttribute('data-work-app'))).toEqual([...APPS]);
    expect(tiles).toHaveLength(8);
    expect(tiles.map((t) => t.textContent)).toEqual([
      'Canvas',
      'Plan',
      'Document',
      'Design',
      'Space',
      'Knowledgebase',
      'Site',
      'Person',
    ]);
    expect(tiles.map((t) => t.getAttribute('href'))).toEqual(
      APPS.map((app) => href(app, EXPECTED[app].queries[0]!)),
    );
    expect(tiles[0]!.getAttribute('aria-label')).toBe('New Canvas in livediagram');
    expect(tiles[4]!.getAttribute('aria-label')).toBe('New Space in livehuddle');
    expect(tiles.map((t) => t.style.getPropertyValue('--wk-500'))).toEqual(
      APPS.map((app) => BRAND_APPS[app].ramp[500]),
    );
  });

  it('opens the host app’s start on its own New route by default, and another app’s on its site', () => {
    expect(defaultStartHref('livedesign')('livedesign', 'category=blank-pages')).toBe(
      '/new?category=blank-pages',
    );
    expect(defaultStartHref('livedesign')('liveplanner', 'category=boards')).toBe(
      'https://www.liveplanner.app/new?category=boards',
    );
    const { container } = render(<WorkKinds app="livedesign" apps={null} />);
    expect(tilesOf(container)[3]!.getAttribute('href')).toBe(
      '/new?category=blank-pages&card=blank-logo',
    );
  });

  // Work Tracker 1831: kinds sharing a category (livedocuments' blanks, livehuddle's offices) each name their own card.
  it('lands every tile of an app on a start page of its own', () => {
    for (const app of APPS) {
      const queries = WORK_KINDS[app].map(workKindQuery);
      expect(new Set(queries).size).toBe(queries.length);
    }
  });

  it('names a mode only where the kind’s start is not the app’s first', () => {
    expect(WORK_KINDS.livediagram.map(workKindQuery)).toEqual(EXPECTED.livediagram.queries);
    expect(WORK_KINDS.liveplanner.every((k) => k.mode === undefined)).toBe(true);
  });

  it('draws a kind the host cannot start as a picture, not a link', () => {
    const { container } = render(
      <WorkKinds
        app="livedesign"
        apps={['livedesign']}
        startHref={(app, q) => (q.startsWith('category=photos') ? null : href(app, q))}
      />,
    );
    const tiles = tilesOf(container);
    expect(tiles.map((t) => t.localName)).toEqual(['a', 'a', 'a', 'div']);
    expect(tiles[3]!.getAttribute('role')).toBe('img');
    expect(tiles[3]!.getAttribute('aria-label')).toBe('Photo');
  });

  it('draws each picture without a raw colour, so the app’s ramp and the dark look reach every part', () => {
    for (const app of APPS) {
      const { container, unmount } = render(<WorkKinds app={app} apps={[app]} startHref={href} />);
      for (const el of container.querySelectorAll('ul svg *')) {
        expect(el.getAttribute('fill')).toBeNull();
        expect(el.getAttribute('stroke')).toBeNull();
      }
      unmount();
    }
    expect(workTiles(null)).toHaveLength(APP_NAMES.length);
  });

  it('keeps each set small: a bounded count of SVG elements, drawn quickly', () => {
    const counts: number[] = [];
    const ms = cpuMsOf(() => {
      for (const app of APPS) {
        const { container, unmount } = render(
          <WorkKinds app={app} apps={[app]} startHref={href} />,
        );
        counts.push(container.querySelectorAll('ul svg *').length);
        unmount();
      }
    });
    // The heaviest sets today (livehuddle's floor plans, livediagram's with the whiteboard's dot grid) draw under 200;
    // a picture that grows past this budget is a picture to simplify, as the hero draws on every Home.
    for (const n of counts) expect(n).toBeLessThan(200);
    expect(ms).toBeLessThan(cpuBudgetMs(1000));
  });
});

describe('Start a Project', () => {
  it('shows in an app and in no app alike, under the tiles, to liveworkspace’s /kits', () => {
    for (const apps of [null, ['liveplanner' as const]]) {
      const { container, unmount } = render(<WorkKinds app="liveplanner" apps={apps} />);
      const link = screen.getByRole('link', { name: /^Start a Project/ });
      expect(link.getAttribute('href')).toMatch(/\/kits$/);
      expect(link.textContent).toContain('Connected files across many apps');
      // After the tiles, not beside the heading: a bar under them.
      expect(container.querySelector('ul')!.nextElementSibling).toBe(link);
      unmount();
    }
  });

  it('goes to staging’s from a staging address', () => {
    expect(kitsUrl('staging.liveplanner.app')).toBe('https://staging.liveworkspace.app/kits');
  });
});

describe('the item a kind makes at once', () => {
  it('names one kind in each app that makes a template, or liveknowledge’s structure, and nothing for the rest', () => {
    const making = APPS.map((app) => WORK_KINDS[app].filter((k) => k.makes));
    expect(making.map((kinds) => kinds.length)).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    expect(making.map((kinds) => workKindMakeQuery(kinds[0]!))).toEqual([
      'template=flowchart',
      'template=kanban',
      'template=slide-deck',
      'template=logo-design',
      'template=virtual-office',
      'structure=company-knowledgebase',
      'template=blank-wireframe-browser',
      'template=blank-person',
    ]);
    expect(workKindMakeQuery(WORK_KINDS.livediagram[1]!)).toBeNull();
  });
});

// The hover is calm (Work Tracker 1755): no jump, no ring or shadow in the app's colour; a neutral border, a solid
// surface and a soft neutral shadow; a press that dims; the Explorer's one focus ring; dark steps of its own.
describe('the tiles’ hover, press and focus', () => {
  const classesOf = (el: Element) => el.className.split(/\s+/);
  it('never moves or takes the app’s colour, on a tile or on Start a Project', () => {
    const { container } = render(<WorkKinds app="liveplanner" apps={null} />);
    const links = [
      ...container.querySelectorAll<HTMLElement>('a[data-work-kind]'),
      screen.getByRole('link', { name: /^Start a Project/ }),
    ];
    expect(links).toHaveLength(9);
    for (const link of links) {
      const c = link.className;
      expect(c).not.toMatch(/translate/);
      expect(c).not.toMatch(/--wk-|brand-[34]00|0_0_0_3px/);
      expect(classesOf(link)).toEqual(
        expect.arrayContaining([
          'hover:border-slate-300',
          'active:bg-slate-50',
          'active:shadow-none',
          'dark:hover:border-slate-600',
          'dark:active:bg-slate-800/60',
          'focus-visible:outline-brand-500',
          'motion-reduce:transition-none',
        ]),
      );
    }
    // A tile's picture brightens with the hover; the bar's chevron darkens, and neither moves.
    for (const art of container.querySelectorAll('a[data-work-kind] svg'))
      expect(art.getAttribute('class')).toContain('group-hover/work:brightness-[1.03]');
    // The card's chevron sits beside its marks, at the top right.
    const chevron = screen
      .getByRole('link', { name: /^Start a Project/ })
      .querySelector('[data-work-chevron]')!;
    expect(chevron.className).toContain('group-hover/work:text-slate-600');
    expect(chevron.className).not.toMatch(/translate/);
  });

  it('keeps an unlinked tile still: no hover at all', () => {
    const { container } = render(
      <WorkKinds app="liveplanner" apps={null} startHref={() => null} />,
    );
    const tile = container.querySelector<HTMLElement>('[data-work-kind]')!;
    expect(tile.getAttribute('role')).toBe('img');
    expect(tile.className).not.toMatch(/hover:/);
    expect(tile.querySelector('svg')!.getAttribute('class')).not.toMatch(/group-hover/);
  });
});

describe('All apps never leaves one tile alone on a row', () => {
  it('fills a lone last tile’s row with Start a Project, and centres a last row of two', async () => {
    const { allLayout } = await import('./WorkKinds');
    expect(allLayout(7).kitsInRow).toBe(true);
    expect([0, 1, 2, 3, 4, 5, 6].map(allLayout(7).startOf).every((c) => c === '')).toBe(true);
    expect(allLayout(6).kitsInRow).toBe(false);
    expect(allLayout(5).kitsInRow).toBe(false);
    expect(allLayout(5).startOf(3)).toBe('col-start-2');
  });
});
