// A file made beside an item (liveworkspace/docs/specs/004-index/connected-tabs.md "A file made beside it", Work
// Tracker 1281; "The Connect File wizard", Work Tracker 1814): the offers a template may make and the kinds the wizard
// may make, read by the editors (to show them) and by the index (to make the file), so both always agree; and the
// request's reader. The index makes only these.
import { cutText } from '@liveworkspace/model-core/text-cut';
import { isLevel, TITLE_MAX, type App, type Level } from './constants';

export const BESIDE_OFFER_IDS = ['plan'] as const;
export type BesideOfferId = (typeof BESIDE_OFFER_IDS)[number];

export type BesideOffer = {
  id: BesideOfferId;
  // The app the file is made in, and its template (the kind its `/new?template=` takes).
  app: App;
  template: string;
  // The new file's name follows the host's: "<host> Plan".
  name: string;
  // In words: "Make a plan beside it", "New liveplanner Project Planner".
  noun: string;
  templateTitle: string;
};

export const BESIDE_OFFERS: Readonly<Record<BesideOfferId, BesideOffer>> = {
  plan: {
    id: 'plan',
    app: 'liveplanner',
    template: 'project-planner',
    name: 'Plan',
    noun: 'plan',
    templateTitle: 'Project Planner',
  },
};

export const isBesideOfferId = (value: unknown): value is BesideOfferId =>
  typeof value === 'string' && (BESIDE_OFFER_IDS as readonly string[]).includes(value);

/** The new file's name: "<host> <offer name>", the host's part cut so the whole stays within a title's length. */
export function besideTitle(host: string, offer: BesideOffer): string {
  return besideName(host, offer.name);
}

// What Connect File's wizard can make beside an item (connected-tabs.md "The Connect File wizard", Work Tracker 1814):
// every app's kinds of work but livehuddle's Spaces (livehuddle has no Connect File yet). Read by the editors (the
// gallery) and by the index (the only kinds and templates it makes), so both always agree. In the gallery's order.
export const BESIDE_KIND_IDS = [
  'slide-deck',
  'article',
  'infographic',
  'diagram',
  'plan',
  'design',
  'knowledgebase',
  'site',
] as const;
export type BesideKindId = (typeof BESIDE_KIND_IDS)[number];

// One of a kind's templates: the kind its app's `/new?template=` and template door take, and its name.
export type BesideTemplate = { id: string; title: string };

export type BesideKind = {
  id: BesideKindId;
  app: App;
  // "Slide Deck": the tile's name and the step's title ("New Slide Deck").
  label: string;
  // "Deck": the new file's name follows the host's, "<host> Deck".
  noun: string;
  // The tile's one line.
  hint: string;
  // Its templates, the first its plainest start, chosen until the person picks another. Each app's template door
  // test checks every one exists.
  templates: readonly BesideTemplate[];
};

export const BESIDE_KINDS: Readonly<Record<BesideKindId, BesideKind>> = {
  'slide-deck': {
    id: 'slide-deck',
    app: 'livedocuments',
    label: 'Slide Deck',
    noun: 'Deck',
    hint: 'Present it, slide by slide',
    templates: [
      { id: 'blank-slide-deck', title: 'Blank' },
      { id: 'launch-keynote', title: 'Launch Keynote' },
      { id: 'quarterly-review', title: 'Quarterly Review' },
      { id: 'slide-deck', title: 'Product Pitch' },
      { id: 'workshop-kickoff', title: 'Workshop Kickoff' },
    ],
  },
  article: {
    id: 'article',
    app: 'livedocuments',
    label: 'Article',
    noun: 'Article',
    hint: 'A brief, notes or a report',
    templates: [
      { id: 'blank-article', title: 'Blank' },
      { id: 'article', title: 'Project Brief' },
      { id: 'design-doc', title: 'Design Doc' },
      { id: 'status-report', title: 'Status Report' },
      { id: 'meeting-notes', title: 'Meeting Notes' },
    ],
  },
  infographic: {
    id: 'infographic',
    app: 'livedocuments',
    label: 'Infographic',
    noun: 'Infographic',
    hint: 'One page that shows numbers',
    templates: [
      { id: 'blank-infographic', title: 'Blank' },
      { id: 'data-story', title: 'Data Story' },
      { id: 'how-it-works', title: 'How It Works' },
      { id: 'versus', title: 'Versus' },
      { id: 'year-in-review', title: 'Year in Review' },
    ],
  },
  diagram: {
    id: 'diagram',
    app: 'livediagram',
    label: 'Diagram',
    noun: 'Diagram',
    hint: 'A flow, a system, ideas',
    templates: [
      { id: 'blank', title: 'Blank' },
      { id: 'flowchart', title: 'Flowchart' },
      { id: 'mindmap', title: 'Mind Map' },
      { id: 'roadmap', title: 'Roadmap' },
      { id: 'system-architecture', title: 'System Architecture' },
    ],
  },
  plan: {
    id: 'plan',
    app: 'liveplanner',
    label: 'Plan',
    noun: 'Plan',
    hint: 'A board, sheet or form',
    templates: [
      { id: 'blank-plan', title: 'Blank' },
      { id: 'kanban', title: 'Kanban Board' },
      { id: 'project-planner', title: 'Project Planner' },
      { id: 'product-launch', title: 'Product Launch' },
      { id: 'sprint-board', title: 'Sprint Board' },
    ],
  },
  design: {
    id: 'design',
    app: 'livedesign',
    label: 'Design',
    noun: 'Design',
    hint: 'Logos, wireframes, brands',
    templates: [
      { id: 'blank', title: 'Blank' },
      { id: 'logo-design', title: 'Logo' },
      { id: 'wireframe-website', title: 'Website Wireframes' },
      { id: 'wireframe-mobile-app', title: 'App Wireframes' },
      { id: 'logo-brand-board', title: 'Brand Board' },
    ],
  },
  knowledgebase: {
    id: 'knowledgebase',
    app: 'liveknowledge',
    label: 'Knowledgebase',
    noun: 'Knowledgebase',
    hint: 'Pages your team looks up',
    templates: [
      { id: 'blank-article', title: 'Blank' },
      { id: 'onboarding-handbook', title: 'Onboarding Handbook' },
      { id: 'meeting-notes', title: 'Meeting Notes' },
      { id: 'design-doc', title: 'Design Doc' },
      { id: 'research-report', title: 'Research Report' },
    ],
  },
  site: {
    id: 'site',
    app: 'livesites',
    label: 'Site',
    noun: 'Site',
    hint: 'Publish it as a website',
    templates: [
      // livesites's own site templates (its docs/specs/030-site/section-library.md "Site templates"); `blank` makes the
      // Blank Site.
      { id: 'blank', title: 'Blank' },
      { id: 'saas', title: 'Software Product' },
      { id: 'architect', title: 'Studio Portfolio' },
      { id: 'journal', title: 'Blog or Newsletter' },
      { id: 'bakery', title: 'Bakery or Cafe' },
    ],
  },
};

/** The kind most likely wanted beside a host of each app, shown first in the gallery: a plan most often becomes a deck,
 *  a diagram and a document a plan, a design a deck, a knowledgebase a diagram, a site an article (its next post).
 *  livehuddle has no Connect File. */
export const BESIDE_SUGGESTED: Readonly<Record<App, BesideKindId>> = {
  liveplanner: 'slide-deck',
  livediagram: 'plan',
  livedocuments: 'plan',
  livedesign: 'slide-deck',
  liveknowledge: 'diagram',
  livehuddle: 'plan',
  livesites: 'article',
  livemanage: 'article',
};

export const isBesideKindId = (value: unknown): value is BesideKindId =>
  typeof value === 'string' && (BESIDE_KIND_IDS as readonly string[]).includes(value);

/** A new file's name: "<host> <noun>", the host's part cut so the whole stays within a title's length. */
export function besideName(host: string, noun: string): string {
  const tail = ` ${noun}`;
  const head = cutText(host.trim(), TITLE_MAX - tail.length).trimEnd();
  return head ? `${head}${tail}` : noun;
}

// `POST /items/:id/beside` (the host's id), with the person's token and the host's grant: a template's offer, or one of
// the wizard's kinds.
type BesideCommon = {
  // The host tab that will hold the new file's connected tab: a new tab's id.
  tabId: string;
  // The pass's role; the made file's app's default when left out.
  level?: Level;
  // Add a connected tab back to the host in the new file too.
  both?: boolean;
};
export type BesideOfferInput = BesideCommon & { offer: BesideOfferId };
export type BesideKindInput = BesideCommon & {
  kind: BesideKindId;
  // One of the kind's templates; its first when left out.
  template?: string;
  // The new file's name; "<host> <noun>" when left out.
  name?: string;
};
export type BesideInput = BesideOfferInput | BesideKindInput;

export const isBesideKindInput = (input: BesideInput): input is BesideKindInput => 'kind' in input;

// An item or tab id as the index takes them (connections.ts's reader).
const TAB_ID = /^[A-Za-z0-9_-]{1,200}$/;

export function readBesideInput(value: unknown): BesideInput | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.tabId !== 'string' || !TAB_ID.test(v.tabId)) return null;
  if (v.level !== undefined && !isLevel(v.level)) return null;
  if (v.both !== undefined && typeof v.both !== 'boolean') return null;
  const common: BesideCommon = {
    tabId: v.tabId,
    ...(v.level === undefined ? {} : { level: v.level }),
    ...(v.both === undefined ? {} : { both: v.both }),
  };
  // One or the other, never both.
  if (v.offer !== undefined && v.kind !== undefined) return null;
  if (isBesideOfferId(v.offer)) return { offer: v.offer, ...common };
  if (!isBesideKindId(v.kind)) return null;
  const kind = BESIDE_KINDS[v.kind];
  if (v.template !== undefined && !kind.templates.some((t) => t.id === v.template)) return null;
  let name: string | undefined;
  if (v.name !== undefined) {
    if (typeof v.name !== 'string') return null;
    name = v.name.trim();
    if (!name || name.length > TITLE_MAX) return null;
  }
  return {
    kind: kind.id,
    ...(v.template === undefined ? {} : { template: v.template as string }),
    ...(name === undefined ? {} : { name }),
    ...common,
  };
}
