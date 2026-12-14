// A public roadmap on the wire (docs/specs/026-plan/public-roadmap.md; blueprint public-roadmap.md): the owner's
// managing routes and the public page's read and vote. The allowlist below is the whole of what a visitor may be sent
// about a card beyond its id and title.
import type { FormLook } from '@liveplanner/project';

/** The optional card fields a roadmap may show (Title always shows). Nothing else about a card is ever sent. */
import type { TierLimitRefusal, TierOwner } from './tiers';

export const ROADMAP_FIELDS = ['description', 'number', 'type', 'labels', 'start', 'due'] as const;
export type RoadmapField = (typeof ROADMAP_FIELDS)[number];

/** The fields a new roadmap shows. */
export const ROADMAP_DEFAULT_FIELDS: readonly RoadmapField[] = ['description'];

/** The fields' names, as the dialog lists them. */
export const ROADMAP_FIELD_LABELS: Readonly<Record<RoadmapField, string>> = {
  description: 'Description',
  number: 'Number',
  type: 'Card Type',
  labels: 'Labels',
  start: 'Start Date',
  due: 'Due Date',
};

export const ROADMAP_TITLE_MAX = 80;
/** The Intro line under the title. */
export const ROADMAP_INTRO_MAX = 280;
export const ROADMAP_COLUMN_CARDS_MAX = 200;
/** A card's summary on the page: the description's first characters (the idea view reads the rest). */
export const ROADMAP_SUMMARY_MAX = 240;
/** A card's description in the idea view. */
export const ROADMAP_DESCRIPTION_MAX = 10_000;
/** A visitor's idea: its title and details. */
export const ROADMAP_IDEA_TITLE_MIN = 3;
export const ROADMAP_IDEA_TITLE_MAX = 120;
export const ROADMAP_IDEA_DETAILS_MAX = 2000;
/** Your Ideas lists at most this many. */
export const ROADMAP_MY_IDEAS_MAX = 50;
/** A roadmap link's code: `lpr_` and 16 random bytes, base64url. */
export const ROADMAP_CODE_PATTERN = /^lpr_[A-Za-z0-9_-]{22}$/;
/** A visitor's browser key (a random id the page keeps in local storage). */
export const ROADMAP_BROWSER_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

/** What a roadmap shows: columns by status and card types by id (each among its board's), the allowlisted fields,
 *  whether visitors may upvote, and how they suggest ideas: on the page (`ideas`, the column new ideas land in), a
 *  suggestion form's code, or neither. `ideas` and `formCode` are never both set. `intro` and `ideas` are absent on a
 *  roadmap saved before they existed. */
export type RoadmapSettings = {
  title: string;
  intro?: string;
  columns: string[];
  types: string[];
  fields: RoadmapField[];
  voting: boolean;
  formCode: string | null;
  ideas?: RoadmapIdeas | null;
};

/** Ideas on the page: the board column (status) a new idea lands in. */
export type RoadmapIdeas = { status: string };

/** A published roadmap as its owner sees it: its board, its code and page path, and when it went up (epoch ms). */
export type PublishedRoadmap = RoadmapSettings & {
  boardId: string;
  code: string;
  path: string;
  createdAt: number;
};

/** A board that may be published: its element id, title, tab, columns and the card types it shows. `publishable` is
 *  false for an All Cards or archive board, which has no columns to choose. */
export type RoadmapBoard = {
  id: string;
  title: string;
  tabId: string;
  tabName: string;
  // A column's own colour (a CSS colour) when it has one, for its dot in the dialog.
  columns: { status: string; name: string; color: string | null }[];
  // The card types it shows, with their glyph and colour.
  types: { id: string; name: string; glyph: string; color: string }[];
  publishable: boolean;
};

/** A form that may be a suggestion form: its code, heading and tab, and the columns (statuses) its cards land in. */
export type RoadmapForm = { code: string; heading: string; tabName: string; statuses: string[] };

/** GET /api/projects/:id/roadmaps. */
export type RoadmapsResponse = {
  roadmaps: PublishedRoadmap[];
  boards: RoadmapBoard[];
  forms: RoadmapForm[];
  // With Pro on: the roadmaps the plan's owner has published, over all their plans, against their tier's limit, and
  // that owner.
  // `used` is what the subscription service last said; absent before this plan has asked it anything.
  usage?: { used?: number; limit: number | null };
  owner?: TierOwner;
  // The plan's owner has no account: the limit is Free's, counted in this plan alone, and no owner is named.
  guest?: true;
};

/** PUT /api/projects/:id/roadmaps/:boardId. */
export type RoadmapResponse = { roadmap: PublishedRoadmap };

/** One card on the public page: only allowlisted fields, each present only when chosen and set. On the page
 *  `summary` (the description's first ROADMAP_SUMMARY_MAX characters) and `more` (there is more) stand for the
 *  description; the idea view's read (`PublicRoadmapCardView`) carries `description` whole. */
export type PublicRoadmapCard = {
  id: string;
  title: string;
  votes?: number;
  voted?: boolean;
  summary?: string;
  more?: true;
  description?: string;
  number?: number;
  // Its number as people see it, with its type's prefix ("WI-12": item-types.md "Card number prefixes"), beside `number`.
  ref?: string;
  type?: string;
  // The type's own colour (a CSS colour), beside `type`.
  typeColor?: string;
  labels?: string[];
  start?: string;
  due?: string;
};

/** One chosen column: its name, its board colour (a CSS colour, or null for none), how many cards it holds, and the
 *  first ROADMAP_COLUMN_CARDS_MAX of them. */
export type PublicRoadmapColumn = {
  name: string;
  color: string | null;
  count: number;
  cards: PublicRoadmapCard[];
};

/** GET /api/roadmaps/:planId/:code. `suggestPath` is the suggestion form's page (`/form/<code>`), or null; `ideas`
 *  is true when the page takes ideas itself (Suggest an Idea on the page), and then `suggestPath` is null. */
export type PublicRoadmap = {
  title: string;
  intro: string | null;
  voting: boolean;
  ideas: boolean;
  suggestPath: string | null;
  look: FormLook;
  columns: PublicRoadmapColumn[];
};

/** GET /api/roadmaps/:planId/:code/cards/:cardId: one card for the idea view, its description whole, and its column. */
export type PublicRoadmapCardView = {
  card: PublicRoadmapCard;
  column: { name: string; color: string | null };
};

/** POST /api/roadmaps/:planId/:code/ideas: `{ title, details, browser, website }`. */
export type RoadmapIdeaRequest = {
  title: string;
  details?: string;
  browser: string;
  website?: string;
};

/** The idea made: its card id, title, and whether it shows on the roadmap now (its column is a shown one). */
export type RoadmapIdeaResponse = { id: string; title: string; shown: boolean };

/** One of Your Ideas: where it is now. `column`, `color` and `votes` only when it is shown. */
export type RoadmapMyIdea = {
  id: string;
  title: string;
  state: 'shown' | 'review' | 'closed';
  column?: string;
  color?: string | null;
  votes?: number;
};

/** GET /api/roadmaps/:planId/:code/ideas?browser=. */
export type RoadmapMyIdeasResponse = { ideas: RoadmapMyIdea[] };

/** POST /api/roadmaps/:planId/:code/votes: the card's count now, and whether this browser votes for it. */
export type RoadmapVoteResponse = { votes: number; voted: boolean };

/** The refusals the routes name. */
export const ROADMAP_ERRORS = [
  'roadmap_not_found',
  'card_not_found',
  'roadmap_vote_invalid',
  'roadmap_busy',
  'roadmap_votes_full',
  'roadmap_needs_owner',
  'roadmap_invalid',
  'roadmap_suggestions_public',
  // An idea refused: a malformed body or a title too short (400); this browser's hourly limit (429); the roadmap's
  // hourly limit from everyone (429).
  'roadmap_idea_invalid',
  'roadmap_idea_limit',
  'roadmap_ideas_busy',
  // Publish with the owner's tier's roadmaps all published (Pro on only): 409, with `limit`, `used` and `max`.
  'roadmap_limit_reached',
] as const;
export type RoadmapError = (typeof ROADMAP_ERRORS)[number];

/** A roadmap link's page path. */
export const roadmapPath = (planId: string, code: string): string =>
  `/roadmap/${encodeURIComponent(planId)}/${code}`;

/** A refusal's body. With Pro on, one the owner's tier caused names the limit, what is used and its most. */
export type RoadmapErrorBody = { error: RoadmapError } & Partial<TierLimitRefusal>;
