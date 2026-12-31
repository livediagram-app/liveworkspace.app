// What each app makes, as Home's hero pictures it (liveworkspace/docs/specs/004-index/one-explorer.md "What you can make, on Home's
// hero"): up to four kinds of work per app, each its name, the category of the app's start that holds it (the app's New route
// opens its start there before anything is made, `/new?category=<id>`) and its picture, drawn from the shared miniatures every
// help centre draws a product's work with. One table for every app, so every app's set is laid out alike.

import { type App } from '@liveworkspace/index-client';
import { listedAppNames } from '@liveworkspace/sites';
import {
  MiniAllHands,
  MiniArticle,
  MiniBlog,
  MiniBoard,
  MiniCoworking,
  MiniDashboard,
  MiniFlowchart,
  MiniForm,
  MiniInfographic,
  MiniLandingPage,
  MiniLogo,
  MiniMindMap,
  MiniPerson,
  MiniPhoto,
  MiniPortfolio,
  MiniPoster,
  MiniSheet,
  MiniSlide,
  MiniTeamPod,
  MiniVirtualOffice,
  MiniWebsite,
  MiniWhiteboard,
  MiniWireframe,
  MiniWorkshop,
  fitBox,
  type WorkBox,
} from '@liveworkspace/ui/work-art';
import type { ReactNode } from 'react';
import { kindWords } from '../words';

export type WorkKind = {
  id: string;
  /** "Flowchart": the tile's name. */
  label: string;
  /** The category of the app's start that holds it (`/new?category=`): the start opens there before anything is made,
   *  so the person picks a template or a blank (one-explorer.md "What you can make, on Home's hero"). */
  category: string;
  /** The editor mode whose start holds it (`/new?mode=`), where the app has modes and it is not the first. */
  mode?: string;
  /** The card of the start it stands for (`/new?card=`): the start opens on its category with that card pointed out,
   *  so two kinds sharing a category (livedocuments' blanks, livehuddle's offices) each land on their own (Work Tracker
   *  1831). Each app's explorer-work-kinds test finds it in its category. */
  card?: string;
  /** Its picture, drawn into the box a tile hands it. */
  draw: (box: WorkBox) => ReactNode;
  /** The item it makes at once, skipping the start, where something links straight to it (the welcome's Start step,
   *  liveworkspace/docs/specs/003-accounts/onboarding.md): a template of the app's catalogue (`/new?template=`), or
   *  liveknowledge's structure (`/new?structure=`). Each app's explorer-work-kinds test reads it with its own `/new`. */
  makes?: { template: string } | { structure: string };
};

/** How many tiles the hero's set holds, at the least, whichever apps are ticked, so every set has the same layout.
 *  Every app has this many kinds but liveknowledge, whose one other apps make up (workTiles). */
export const WORK_KINDS_PER_APP = 4;

export const WORK_KINDS: Record<App, readonly WorkKind[]> = {
  livediagram: [
    {
      id: 'flowchart',
      card: 'flowchart',
      label: 'Flowchart',
      category: 'processes',
      makes: { template: 'flowchart' },
      draw: (b) => <MiniFlowchart {...b} />,
    },
    {
      id: 'mind-map',
      card: 'mindmap',
      label: 'Mind Map',
      category: 'ideas',
      draw: (b) => <MiniMindMap {...b} />,
    },
    {
      id: 'whiteboard',
      card: 'whiteboard',
      label: 'Whiteboard',
      mode: 'draw',
      category: 'recommended',
      draw: (b) => <MiniWhiteboard {...b} />,
    },
    {
      id: 'workshop',
      card: 'blank-session',
      label: 'Workshop',
      mode: 'workshop',
      category: 'recommended',
      draw: (b) => <MiniWorkshop {...b} />,
    },
  ],
  liveplanner: [
    {
      id: 'board',
      label: 'Board',
      category: 'boards',
      makes: { template: 'kanban' },
      draw: (b) => <MiniBoard {...b} header={false} />,
    },
    {
      id: 'sheet',
      label: 'Sheet',
      category: 'sheets',
      draw: (b) => <MiniSheet {...b} />,
    },
    {
      id: 'dashboard',
      label: 'Dashboard',
      category: 'dashboards',
      draw: (b) => <MiniDashboard {...b} />,
    },
    {
      id: 'form',
      label: 'Form',
      category: 'forms',
      draw: (b) => <MiniForm {...fitBox(b, 1)} />,
    },
  ],
  livedocuments: [
    {
      id: 'article',
      card: 'blank-article',
      label: 'Article',
      category: 'blank-pages',
      draw: (b) => <MiniArticle {...fitBox(b, 0.78)} />,
    },
    {
      id: 'slide-deck',
      card: 'blank-slide-deck',
      label: 'Slide Deck',
      category: 'blank-pages',
      makes: { template: 'slide-deck' },
      draw: (b) => <MiniSlide {...b} />,
    },
    {
      id: 'infographic',
      card: 'blank-infographic',
      label: 'Infographic',
      category: 'blank-pages',
      draw: (b) => <MiniInfographic {...b} />,
    },
    {
      id: 'poster',
      card: 'event-poster',
      label: 'Poster',
      category: 'events',
      draw: (b) => <MiniPoster {...b} />,
    },
  ],
  livedesign: [
    {
      id: 'logo',
      card: 'blank-logo',
      label: 'Logo',
      category: 'blank-pages',
      makes: { template: 'logo-design' },
      draw: (b) => <MiniLogo {...b} />,
    },
    {
      id: 'app-wireframe',
      card: 'blank-wireframe-phone',
      label: 'App Wireframe',
      category: 'blank-pages',
      draw: (b) => <MiniWireframe {...fitBox(b, 0.5)} />,
    },
    {
      id: 'web-wireframe',
      card: 'blank-wireframe-browser',
      label: 'Web Wireframe',
      category: 'blank-pages',
      draw: (b) => <MiniWebsite {...b} />,
    },
    {
      id: 'photo',
      card: 'photo-edit',
      label: 'Photo',
      category: 'photos',
      draw: (b) => <MiniPhoto {...b} />,
    },
  ],
  // Its Spaces, in Popular's order: with Blank Space (the hero's New Space) they are its whole catalogue
  // (livehuddle/docs/specs/007-editor/templates-by-mode.md).
  livehuddle: [
    {
      id: 'virtual-office',
      card: 'virtual-office',
      label: 'Virtual Office',
      category: 'office',
      makes: { template: 'virtual-office' },
      draw: (b) => <MiniVirtualOffice {...b} />,
    },
    {
      id: 'team-pod',
      card: 'team-pod',
      label: 'Team Pod',
      category: 'office',
      draw: (b) => <MiniTeamPod {...b} />,
    },
    {
      id: 'coworking-space',
      card: 'coworking-space',
      label: 'Coworking Space',
      category: 'office',
      draw: (b) => <MiniCoworking {...b} />,
    },
    {
      id: 'all-hands-hall',
      card: 'all-hands-hall',
      label: 'All-Hands Hall',
      category: 'events',
      draw: (b) => <MiniAllHands {...b} />,
    },
  ],
  // One: every knowledgebase is the same kind of work, its structures differing only in their first pages, so the hero
  // offers the start once, on the group of its best known structure (Work Tracker 1831; liveknowledge's
  // docs/specs/016-platform/platform-registration.md "Explorer").
  liveknowledge: [
    {
      id: 'company-knowledgebase',
      label: 'Company Wiki',
      category: 'team',
      makes: { structure: 'company-knowledgebase' },
      draw: (b) => <MiniArticle {...fitBox(b, 0.78)} />,
    },
  ],
  // A site is a set of routes, each a wireframe page at Desktop, Tablet and Phone (livesites/docs/specs/016-platform/
  // platform-registration.md "Explorer"): a blank website first, then what people most often build.
  livesites: [
    {
      id: 'website',
      card: 'blank-wireframe-browser',
      label: 'Website',
      category: 'blank-pages',
      makes: { template: 'blank-wireframe-browser' },
      draw: (b) => <MiniWebsite {...b} />,
    },
    {
      id: 'landing-page',
      label: 'Landing Page',
      category: 'landing',
      draw: (b) => <MiniLandingPage {...b} />,
    },
    {
      id: 'portfolio',
      label: 'Portfolio',
      category: 'portfolio',
      draw: (b) => <MiniPortfolio {...b} />,
    },
    {
      id: 'blog',
      label: 'Blog',
      category: 'blog',
      draw: (b) => <MiniBlog {...b} />,
    },
  ],
  // One: every file is the same kind of work, about a different person.
  livepeople: [
    {
      id: 'person',
      label: 'Person',
      category: 'person',
      makes: { template: 'blank-person' },
      draw: (b) => <MiniPerson {...b} />,
    },
  ],
};

/** An app's best blank options, best first (one-explorer.md "What you can make, on Home's hero", Work Tracker 1831):
 *  what the hero offers once the header's Which apps ticks the app. Each names one of the app's WORK_KINDS, with the
 *  tile's name where it is not the kind's own. What most people start with comes first, then the option least like
 *  it, so an app's two best are two different kinds of work. liveknowledge has one: every knowledgebase is the same
 *  kind of work, its structures only differ in their first pages. */
export const BEST_BLANKS: Record<App, readonly { id: string; label?: string }[]> = {
  livediagram: [{ id: 'flowchart' }, { id: 'whiteboard' }, { id: 'mind-map' }, { id: 'workshop' }],
  liveplanner: [{ id: 'board' }, { id: 'sheet' }, { id: 'form' }, { id: 'dashboard' }],
  livedocuments: [{ id: 'article' }, { id: 'slide-deck' }, { id: 'infographic' }, { id: 'poster' }],
  livedesign: [{ id: 'logo' }, { id: 'web-wireframe' }, { id: 'app-wireframe' }, { id: 'photo' }],
  livehuddle: [
    { id: 'virtual-office' },
    { id: 'all-hands-hall' },
    { id: 'team-pod' },
    { id: 'coworking-space' },
  ],
  liveknowledge: [{ id: 'company-knowledgebase', label: kindWords('liveknowledge').one }],
  livesites: [{ id: 'website' }, { id: 'blog' }, { id: 'landing-page' }, { id: 'portfolio' }],
  livepeople: [{ id: 'person' }],
};

/** One tile of the hero's set: an app's kind of work. `extra` marks one from an app the person did not tick, there
 *  only so the set has its four. */
export type WorkTile = { app: App; kind: WorkKind; label: string; extra?: boolean };

/** The fewest tiles the hero shows, whichever apps are ticked; six once five are, so each has one (All's grid). */
const LEAST_TILES = WORK_KINDS_PER_APP;
const MOST_TILES = 6;

// Every id BEST_BLANKS names is one of the app's kinds, and every app has a first (WorkKinds.test.tsx).
function bestOf(app: App): WorkTile[] {
  return BEST_BLANKS[app].map(({ id, label }) => {
    const kind = WORK_KINDS[app].find((k) => k.id === id)!;
    return { app, kind, label: label ?? kind.label };
  });
}

/** An app's first kind, named by the app's kind (Canvas, Plan, Document, Design, Space, Knowledgebase): All's tile. */
function allTileOf(app: App): WorkTile {
  return { app, kind: WORK_KINDS[app][0]!, label: kindWords(app).one };
}

/** The tiles the hero shows for the header's Which apps (null for All Apps: one per listed app, its first kind named by
 *  the app's kind). With apps ticked: only theirs, the apps taking turns, each its next best blank option, until the set
 *  has its four (six for five apps); an app whose list runs out gives its turns to the others; and only when the ticked
 *  apps together have too few, the other apps' best fill the gap, last and marked `extra`. Grouped by app in the
 *  apps' order, best first. */
export function workTiles(apps: readonly App[] | null): WorkTile[] {
  const listed = listedAppNames('elsewhere');
  if (apps === null) return listed.map(allTileOf);
  const picked = listed.filter((a) => apps.includes(a));
  const want = picked.length > LEAST_TILES ? MOST_TILES : LEAST_TILES;
  const lists = picked.map(bestOf);
  const taken = picked.map(() => 0);
  let count = 0;
  for (let rank = 0; count < want && lists.some((l) => l.length > rank); rank++)
    for (const [i, list] of lists.entries())
      if (count < want && list[rank]) {
        taken[i] = rank + 1;
        count++;
      }
  const tiles = lists.flatMap((list, i) => list.slice(0, taken[i]));
  const extras = listed
    .filter((a) => !picked.includes(a))
    .map(allTileOf)
    .slice(0, Math.max(0, want - tiles.length))
    .map((tile) => ({ ...tile, extra: true }));
  return [...tiles, ...extras];
}

/** A kind's New route query: its start's category, after its mode where it names one, then the card it stands for. */
export function workKindQuery(kind: WorkKind): string {
  const params = new URLSearchParams();
  if (kind.mode) params.set('mode', kind.mode);
  params.set('category', kind.category);
  if (kind.card) params.set('card', kind.card);
  return params.toString();
}

/** The New route query that makes the kind's item at once (`template=<kind>` or `structure=<id>`), or null for a kind
 *  that only opens its start. */
export function workKindMakeQuery(kind: WorkKind): string | null {
  if (!kind.makes) return null;
  const params = new URLSearchParams(
    'template' in kind.makes
      ? { template: kind.makes.template }
      : { structure: kind.makes.structure },
  );
  return params.toString();
}

// How a tile, and the Start a Project bar under the tiles, look and answer the pointer (one-explorer.md "What you can
// make, on Home's hero", Work Tracker 1755): here once, so every app's Home (WorkKinds) and the browser extension's new
// tab draw the same. Calm: on hover the border darkens one neutral step and a soft neutral shadow settles under it,
// with no jump and none of the app's colour; pressed, the shadow goes and the surface dims a step (a touch screen,
// which has no hover, gets the press alone); keyboard focus is the Explorer's one brand ring. Hover sets no background,
// so the press's never ties with it (the site's hover-tie-guard.test.ts).
// Each tile's own layout (padding, rounding) stays with its host.

/** A tile's resting surface: a hairline border, the hero's white and the faintest shadow. */
export const WORK_SURFACE =
  'border border-slate-200 bg-white/90 shadow-[0_1px_2px_rgba(15,23,42,0.05)] dark:border-slate-700 dark:bg-slate-800/80';

/** A tile or bar that is a link: hover, press and focus. Names the group its picture (WORK_ART_LINK) and chevron answer. */
export const WORK_LINK =
  'group/work cursor-pointer transition-[border-color,background-color,box-shadow] duration-micro ease-out [-webkit-tap-highlight-color:transparent] hover:border-slate-300 hover:shadow-[0_1px_2px_rgba(15,23,42,0.06),0_8px_20px_-12px_rgba(15,23,42,0.22)] active:border-slate-300 active:bg-slate-50 active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 motion-reduce:transition-none dark:hover:border-slate-600 dark:hover:shadow-[0_1px_2px_rgba(0,0,0,0.3),0_8px_20px_-12px_rgba(0,0,0,0.6)] dark:active:border-slate-600 dark:active:bg-slate-800/60 dark:active:shadow-none';

/** A linked tile's picture: brightens a touch while its tile is hovered. */
export const WORK_ART_LINK =
  'transition-[filter] duration-micro ease-out group-hover/work:brightness-[1.03] group-hover/work:saturate-[1.1] motion-reduce:transition-none dark:group-hover/work:brightness-110';

/** The bar's chevron: darkens with the hover, never moves. */
export const WORK_CHEVRON =
  'text-slate-400 transition-colors duration-micro group-hover/work:text-slate-600 motion-reduce:transition-none dark:text-slate-500 dark:group-hover/work:text-slate-300';
