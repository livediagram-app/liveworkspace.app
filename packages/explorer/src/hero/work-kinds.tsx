// What each app makes, as Home's hero pictures it (liveworkspace/docs/specs/004-index/one-explorer.md "What you can make, on Home's
// hero"): four kinds of work per app, each its name, the category of the app's start that holds it (the app's New route
// opens its start there before anything is made, `/new?category=<id>`) and its picture, drawn from the shared miniatures every
// help centre draws a product's work with. One table for every app, so every app's set is laid out alike.

import { type App } from '@liveworkspace/index-client';
import { APP_NAMES } from '@liveworkspace/sites';
import {
  MiniAllHands,
  MiniArticle,
  MiniBoard,
  MiniCoworking,
  MiniDashboard,
  MiniFlowchart,
  MiniForm,
  MiniInfographic,
  MiniLogo,
  MiniMindMap,
  MiniPhoto,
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
  /** Its picture, drawn into the box a tile hands it. */
  draw: (box: WorkBox) => ReactNode;
  /** The item it makes at once, skipping the start, where something links straight to it (the welcome's Start step,
   *  liveworkspace/docs/specs/003-accounts/onboarding.md): a template of the app's catalogue (`/new?template=`), or
   *  liveknowledge's structure (`/new?structure=`). Each app's explorer-work-kinds test reads it with its own `/new`. */
  makes?: { template: string } | { structure: string };
};

/** How many kinds every app shows, so each app's set has the same layout. */
export const WORK_KINDS_PER_APP = 4;

export const WORK_KINDS: Record<App, readonly WorkKind[]> = {
  livediagram: [
    {
      id: 'flowchart',
      label: 'Flowchart',
      category: 'processes',
      makes: { template: 'flowchart' },
      draw: (b) => <MiniFlowchart {...b} />,
    },
    { id: 'mind-map', label: 'Mind Map', category: 'ideas', draw: (b) => <MiniMindMap {...b} /> },
    {
      id: 'whiteboard',
      label: 'Whiteboard',
      mode: 'draw',
      category: 'recommended',
      draw: (b) => <MiniWhiteboard {...b} />,
    },
    {
      id: 'workshop',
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
      label: 'Article',
      category: 'blank-pages',
      draw: (b) => <MiniArticle {...fitBox(b, 0.78)} />,
    },
    {
      id: 'slide-deck',
      label: 'Slide Deck',
      category: 'blank-pages',
      makes: { template: 'slide-deck' },
      draw: (b) => <MiniSlide {...b} />,
    },
    {
      id: 'infographic',
      label: 'Infographic',
      category: 'blank-pages',
      draw: (b) => <MiniInfographic {...b} />,
    },
    { id: 'poster', label: 'Poster', category: 'events', draw: (b) => <MiniPoster {...b} /> },
  ],
  livedesign: [
    {
      id: 'logo',
      label: 'Logo',
      category: 'blank-pages',
      makes: { template: 'logo-design' },
      draw: (b) => <MiniLogo {...b} />,
    },
    {
      id: 'app-wireframe',
      label: 'App Wireframe',
      category: 'blank-pages',
      draw: (b) => <MiniWireframe {...fitBox(b, 0.5)} />,
    },
    {
      id: 'web-wireframe',
      label: 'Web Wireframe',
      category: 'blank-pages',
      draw: (b) => <MiniWebsite {...b} />,
    },
    { id: 'photo', label: 'Photo', category: 'photos', draw: (b) => <MiniPhoto {...b} /> },
  ],
  // Its Spaces, in Popular's order: with Blank Space (the hero's New Space) they are its whole catalogue
  // (livehuddle/docs/specs/007-editor/templates-by-mode.md).
  livehuddle: [
    {
      id: 'virtual-office',
      label: 'Virtual Office',
      category: 'office',
      makes: { template: 'virtual-office' },
      draw: (b) => <MiniVirtualOffice {...b} />,
    },
    {
      id: 'team-pod',
      label: 'Team Pod',
      category: 'office',
      draw: (b) => <MiniTeamPod {...b} />,
    },
    {
      id: 'coworking-space',
      label: 'Coworking Space',
      category: 'office',
      draw: (b) => <MiniCoworking {...b} />,
    },
    {
      id: 'all-hands-hall',
      label: 'All-Hands Hall',
      category: 'events',
      draw: (b) => <MiniAllHands {...b} />,
    },
  ],
  // Knowledgebases, each a structure its start builds whole (liveknowledge's
  // docs/specs/016-platform/platform-registration.md "Explorer").
  liveknowledge: [
    {
      id: 'company-knowledgebase',
      label: 'Company Wiki',
      category: 'team',
      makes: { structure: 'company-knowledgebase' },
      draw: (b) => <MiniArticle {...fitBox(b, 0.78)} />,
    },
    {
      id: 'team-handbook',
      label: 'Team Handbook',
      category: 'team',
      draw: (b) => <MiniArticle {...fitBox(b, 0.78)} />,
    },
    {
      id: 'engineering-handbook',
      label: 'Engineering Handbook',
      category: 'engineering',
      draw: (b) => <MiniArticle {...fitBox(b, 0.78)} />,
    },
    {
      id: 'runbooks',
      label: 'Runbooks',
      category: 'engineering',
      draw: (b) => <MiniArticle {...fitBox(b, 0.78)} />,
    },
  ],
};

/** One tile of the hero's set: an app's kind of work. */
export type WorkTile = { app: App; kind: WorkKind; label: string };

/** The tiles the hero shows: the app's kinds, or in no app one per listed app (its first kind, named by the app's kind:
 *  Canvas, Plan, Document, Design, Space). */
export function workTiles(app: App, all: boolean): WorkTile[] {
  if (!all) return WORK_KINDS[app].map((kind) => ({ app, kind, label: kind.label }));
  return APP_NAMES.flatMap((a) => {
    const kind = WORK_KINDS[a][0];
    return kind ? [{ app: a, kind, label: kindWords(a).one }] : [];
  });
}

/** A kind's New route query: its start's category, after its mode where it names one. */
export function workKindQuery(kind: WorkKind): string {
  const params = new URLSearchParams();
  if (kind.mode) params.set('mode', kind.mode);
  params.set('category', kind.category);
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
