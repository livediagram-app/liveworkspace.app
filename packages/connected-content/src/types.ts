// Connected content's shapes (livesites/docs/specs/050-connected-content/blueprints/model-and-render.md "The content"):
// what a read of another app's item answers, already shaped for drawing. Only what a page draws is here: never an
// item's comments, its people beyond an author's name, or anything its app keeps to itself.

import type { CardFieldKind, CardSlot } from './cards-slots';

/** The kinds of source, and the app each reads. */
export const CONNECTED_APPS = {
  articles: 'livedocuments',
  docs: 'liveknowledge',
  form: 'liveplanner',
  design: 'livedesign',
  diagram: 'livediagram',
  cards: 'liveplanner',
  deck: 'livedocuments',
  infographic: 'livedocuments',
} as const;
export type ConnectedKind = keyof typeof CONNECTED_APPS;
export type ConnectedApp = (typeof CONNECTED_APPS)[ConnectedKind];
export const CONNECTED_KIND_LIST: readonly ConnectedKind[] = [
  'articles',
  'docs',
  'form',
  'design',
  'diagram',
  'cards',
  'deck',
  'infographic',
];

/** Each source app's items segment in its api (`/api/<segment>/:id/...`). */
export const ITEMS_SEGMENT: Readonly<Record<ConnectedApp, string>> = {
  livedocuments: 'documents',
  liveknowledge: 'documents',
  liveplanner: 'projects',
  livedesign: 'designs',
  livediagram: 'documents',
};

/** What a read names: the item, and for a form or a design which part of it. */
export type SourceRef =
  | { kind: 'articles'; itemId: string; folder?: boolean }
  | { kind: 'docs'; itemId: string }
  | { kind: 'form'; itemId: string; tabId: string; code: string }
  | { kind: 'design'; itemId: string; tabId: string; pages: readonly string[] }
  | { kind: 'diagram'; itemId: string; tabs: readonly string[] }
  | CardsRef
  /** A deck's notes are read only for Featured (`featured`), the one Show that draws them. */
  | { kind: 'deck'; itemId: string; featured?: boolean }
  | { kind: 'infographic'; itemId: string };

/** Which cards or rows a Cards section reads, and which of their fields: everything that changes what is read, so the
 *  answer holds that and no more (connected-content.md "Only the mapped fields leave the plan"). */
export type CardsRef = {
  kind: 'cards';
  itemId: string;
  /** Its Show: which slots are drawn, and whether the cards are grouped. Absent: Grid. */
  show?: string;
  /** Each slot's field or column id, '' for None; a slot left out takes the suggestion. */
  slots?: Partial<Record<CardSlot, string>>;
  /** How many; 0 or absent is every one, up to the limit. */
  count?: number;
  // The plan's cards.
  board?: string;
  column?: string;
  type?: string;
  hideDone?: boolean;
  sort?: string;
  // A sheet's rows, when `sheet` names one: its columns by id.
  sheet?: string;
  groupBy?: string;
  where?: string;
  is?: string;
  sortBy?: string;
  reverse?: boolean;
};
/** A sheet's setting that names a column. */
export type SheetSetting = 'groupBy' | 'where' | 'sortBy';

/** One row of Connect Content's list. */
export type ListedSource = {
  kind: ConnectedKind;
  app: ConnectedApp;
  itemId: string;
  name: string;
  /** A folder of article documents, connected whole. */
  folder?: true;
  /** What it holds, in words: "Article", "64 pages", "Form", "6 pages". */
  detail: string;
  updatedAt: number;
};

export type ConnectedArticle = {
  /** The document's index id. */
  id: string;
  /** Its address under the posts' route, unique among the section's posts. */
  slug: string;
  title: string;
  /** Its first words, for the list and the meta description. */
  excerpt: string;
  /** Its writing as safe HTML (`articleHtml`), the title left out. */
  html: string;
  words: number;
  /** Reading time at 230 words a minute, at least 1. */
  minutes: number;
  /** When the document was made, and last changed: ms since the epoch. */
  publishedAt: number;
  updatedAt: number;
  author: string | null;
  cover: { src: string; alt: string } | null;
  /** The picture addresses its writing's figures draw (figures.ts), when it has any. */
  pictures?: string[];
  /** The cover is one of a row of pictures in the writing: the post draws it there, not again above. */
  coverInBody?: true;
};

export type ConnectedDocsPage = {
  /** The knowledgebase page's tab id. */
  id: string;
  slug: string;
  title: string;
  /** 1 at the top level. */
  depth: number;
  parent: string | null;
  html: string;
  /** Its words, for search. */
  text: string;
  description: string;
  updatedAt: number;
  /** The picture addresses its writing's figures draw, when it has any. */
  pictures?: string[];
};

/** The question types the site draws natively; anything else is listed in `skipped`. */
export const DRAWN_FIELD_TYPES = [
  'short',
  'paragraph',
  'email',
  'phone',
  'link',
  'number',
  'date',
  'datetime',
  'single',
  'multi',
  'rating',
  'checkbox',
  'content',
] as const;
export type ConnectedFieldType = (typeof DRAWN_FIELD_TYPES)[number];

export type ConnectedFormField = {
  /** liveplanner's question id: the answer's key. */
  id: string;
  type: ConnectedFieldType;
  label: string;
  help?: string;
  required: boolean;
  placeholder?: string;
  options?: string[];
  /** A choice of one drawn as a select rather than radio buttons. */
  dropdown?: true;
  min?: number;
  max?: number;
  whole?: true;
  /** A rating's top mark (its bottom is 1). */
  scale?: number;
  lowLabel?: string;
  highLabel?: string;
  /** The words beside a checkbox. */
  checkLabel?: string;
  /** A content block's words (text, a callout or a link's label), and a link's address. */
  text?: string;
  url?: string;
};

export type ConnectedArticles = {
  kind: 'articles';
  name: string;
  articles: ConnectedArticle[];
  version: string;
};
export type ConnectedDocs = {
  kind: 'docs';
  name: string;
  pages: ConnectedDocsPage[];
  version: string;
};
export type ConnectedForm = {
  kind: 'form';
  name: string;
  code: string;
  heading: string;
  description: string;
  fields: ConnectedFormField[];
  /** The button's words. */
  submit: string;
  /** What the form says once sent. */
  confirmation: string;
  /** Questions the site can't draw, by their prompts. */
  skipped: string[];
  /** Whether it takes answers now. */
  open: boolean;
  /** A closed form's own words. */
  closedMessage?: string;
  version: string;
};
export type ConnectedDesignPage = {
  id: string;
  name: string;
  /** The page's picture: a `data:image/svg+xml` address from a read, or the build's own address after a publish. */
  src: string;
  width: number;
  height: number;
};
export type ConnectedDesign = {
  kind: 'design';
  name: string;
  pages: ConnectedDesignPage[];
  version: string;
};

/** A picture another app drew of its item: a diagram's tab, a slide, an infographic's page. */
export type ConnectedPicture = {
  id: string;
  name: string;
  /** A `data:image/svg+xml` address from a read, or the build's own address after a publish. */
  src: string;
  width: number;
  height: number;
};
export type ConnectedDiagram = {
  kind: 'diagram';
  name: string;
  tabs: ConnectedPicture[];
  version: string;
};
export type ConnectedSlide = ConnectedPicture & {
  /** Its speaker notes, read only for Featured. */
  notes?: string;
};
export type ConnectedDeck = {
  kind: 'deck';
  name: string;
  slides: ConnectedSlide[];
  version: string;
};
export type ConnectedInfographic = {
  kind: 'infographic';
  name: string;
  pages: ConnectedPicture[];
  version: string;
};

/** A card field a site may show (never a person, an email, a phone, comments, votes, links or worked-out fields). */
export type ConnectedCardField = { id: string; label: string; kind: CardFieldKind };
export type ConnectedCard = {
  id: string;
  status: string;
  /** In a done column (Reminders only). */
  done: boolean;
  /** Each field's value written for the site (blueprint model-and-render.md "The content"); a field with none is left
   *  out. A list for Multiple Choice and Labels; `YYYY-MM-DD` for a date; a picture address for an Image. */
  values: Record<string, string | string[]>;
};
export type ConnectedCards = {
  kind: 'cards';
  name: string;
  /** The field each of the Show's slots draws, '' for none. */
  slots: Partial<Record<CardSlot, string>>;
  /** Slots whose chosen field was deleted, hidden or no longer fits: drawn empty, and said in the editor. */
  missing?: CardSlot[];
  /** A sheet's settings whose column is gone. */
  lost?: SheetSetting[];
  /** The fields `slots` names, and no others. */
  fields: ConnectedCardField[];
  /** The groups in order, each card's `status` one of them; empty for a Show that doesn't group. */
  columns: { status: string; name: string; done?: true }[];
  /** In the order they are drawn, cut to the section's count. */
  cards: ConnectedCard[];
  /** How many matched before the count cut them. No part of the version: it is never drawn on the site. */
  total: number;
  version: string;
};

export type ConnectedContent =
  | ConnectedArticles
  | ConnectedDocs
  | ConnectedForm
  | ConnectedDesign
  | ConnectedDiagram
  | ConnectedCards
  | ConnectedDeck
  | ConnectedInfographic;

/** Why a read failed. */
export type ReadFailureCode =
  'signed_out' | 'no_access' | 'gone' | 'not_published' | 'unavailable' | 'invalid';

export const READ_FAILURE_STATUS: Readonly<Record<ReadFailureCode, number>> = {
  signed_out: 401,
  no_access: 403,
  gone: 404,
  not_published: 409,
  unavailable: 503,
  invalid: 400,
};

export class ReadFailure extends Error {
  readonly code: ReadFailureCode;
  constructor(code: ReadFailureCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'ReadFailure';
  }
  get status(): number {
    return READ_FAILURE_STATUS[this.code];
  }
}

/** Read bounds (connected-content.md "Reading a source"). */
export const CONNECTED_LIMITS = {
  articles: 60,
  docsPages: 200,
  designPages: 12,
  diagramTabs: 12,
  cards: 100,
  /** One page of a plan's cards, and the most pages: a plan holds 5,000. */
  cardsPage: 500,
  cardsPages: 10,
  slides: 40,
  infographicPages: 12,
  formFields: 64,
  /** One body's HTML, in characters. */
  bodyChars: 200_000,
  /** One design page's SVG, in bytes. */
  designBytes: 2_000_000,
  timeoutMs: 15_000,
  /** At once, when a read fans out (a knowledgebase's pages, a folder's articles). */
  concurrency: 6,
} as const;

export const WORDS_PER_MINUTE = 230;
