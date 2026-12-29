// Connected content's shapes (livesites/docs/specs/050-connected-content/blueprints/model-and-render.md "The content"):
// what a read of another app's item answers, already shaped for drawing. Only what a page draws is here: never an
// item's comments, its people beyond an author's name, or anything its app keeps to itself.

/** The four kinds of source, and the app each reads. */
export const CONNECTED_APPS = {
  articles: 'livedocuments',
  docs: 'liveknowledge',
  form: 'liveplanner',
  design: 'livedesign',
} as const;
export type ConnectedKind = keyof typeof CONNECTED_APPS;
export type ConnectedApp = (typeof CONNECTED_APPS)[ConnectedKind];
export const CONNECTED_KIND_LIST: readonly ConnectedKind[] = ['articles', 'docs', 'form', 'design'];

/** Each source app's items segment in its api (`/api/<segment>/:id/...`). */
export const ITEMS_SEGMENT: Readonly<Record<ConnectedApp, string>> = {
  livedocuments: 'documents',
  liveknowledge: 'documents',
  liveplanner: 'projects',
  livedesign: 'designs',
};

/** Each app's name for the thing a kind connects, for sentences ("this article"). */
export const SOURCE_NOUN: Readonly<Record<ConnectedKind, { one: string; many: string }>> = {
  articles: { one: 'article', many: 'articles' },
  docs: { one: 'knowledgebase', many: 'knowledgebases' },
  form: { one: 'form', many: 'forms' },
  design: { one: 'design', many: 'designs' },
};

/** What a read names: the item, and for a form or a design which part of it. */
export type SourceRef =
  | { kind: 'articles'; itemId: string; folder?: boolean }
  | { kind: 'docs'; itemId: string }
  | { kind: 'form'; itemId: string; tabId: string; code: string }
  | { kind: 'design'; itemId: string; tabId: string; pages: readonly string[] };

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

export type ConnectedContent = ConnectedArticles | ConnectedDocs | ConnectedForm | ConnectedDesign;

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
