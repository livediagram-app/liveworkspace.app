import type { BrandApp } from '@liveworkspace/brand';

// The blog's content model (liveworkspace/docs/specs/010-site/site.md "The Blog"): every guide is data, written
// here in code and rendered to static HTML at build time, so the page, its Markdown for agents, the RSS feed, the
// sitemap and the structured data all read the same words.
//
// Inline text is plain words with links written `[words](href)` (lib/blog/inline.ts reads them left to right); a
// link to `/help/…` is the help article behind the claim it follows.

/** A topic a guide is filed under: its own page at /blog/topic/<id>, and the guide's breadcrumb. */
export type BlogTopicId = 'meetings' | 'ai' | 'planning' | 'remote-work' | 'knowledge';

export type BlogTopic = {
  id: BlogTopicId;
  /** The topic's name, Title Case ("Better Meetings"). */
  name: string;
  /** One sentence under its heading, and its page's description. */
  description: string;
};

/** Commands to run, or a file to write (`name` its path): shown as written, each run before the guide was published. */
export type BlogCode = { name?: string; code: string };

/** One of a before and after pair's pictures, under public/blog/. */
export type BlogShot = { src: string; alt: string };

/** One numbered step: a short heading, its time when the step is timed, what to do, and the code that does it. */
export type BlogStep = {
  title: string;
  minutes?: number;
  body: string;
  code?: readonly BlogCode[];
};

/** A block of a section's body. */
export type BlogBlock =
  | { kind: 'p'; text: string }
  | { kind: 'list'; items: readonly string[] }
  | { kind: 'steps'; steps: readonly BlogStep[] }
  | { kind: 'table'; head: readonly string[]; rows: readonly (readonly string[])[] }
  | ({ kind: 'code' } & BlogCode)
  /** Two real pictures of one thing, both `width` by `height`, and the line under them. */
  | {
      kind: 'compare';
      before: BlogShot;
      after: BlogShot;
      width: number;
      height: number;
      caption: string;
    }
  /** The guide's call to open its board, plan or page, drawn where it stands in the body. */
  | { kind: 'try' };

export type BlogSection = {
  /** Its anchor, and its row in On This Page. */
  id: string;
  title: string;
  blocks: readonly BlogBlock[];
};

/** The board, plan or page a guide hands over: a template that opens without signing in, or an app's page. */
export type BlogTry = {
  /** The panel's heading ("Open the Retro Board"). */
  title: string;
  /** The panel's line under it. */
  body: string;
  /** The button ("Use This Board"). */
  action: string;
  /** Where it opens: an app's address in full. */
  href: string;
  /** The app it opens in, for the side card's "Free. Opens in <app>." */
  app: BrandApp;
  /** The side card's last line in place of "Free. Opens in <app>.", for a call that opens no app. */
  note?: string;
  /** The side card's name and line ("Retro Board", "Three columns, a timer and votes."). */
  name: string;
  hint: string;
};

/** A guide's picture: the drawn retrospective board, or a still of the app at work on its app's tinted ground. */
export type BlogPicture =
  | { kind: 'retro'; alt: string }
  | {
      kind: 'shot';
      /** Under public/blog/, a 730x384 WebP. */
      src: string;
      alt: string;
      /** The ground's tint, by the app whose still it is. */
      tint: BrandApp;
      /** A prompt drawn over the still, as said to an AI tool. */
      prompt?: string;
    };

export type BlogFaq = { question: string; answer: string };

export type BlogArticle = {
  /** Its address, /blog/<slug>: short, the words people search for. */
  slug: string;
  /** The heading and the page's title (before " · liveworkspace"). Title Case. */
  title: string;
  /** The search it is written to answer, checked against real volume data before the title is final. */
  searchTerm: string;
  /** The search result's line and the share card's: at most 160 characters. */
  description: string;
  /** The line under the heading. */
  lede: string;
  /** The card's line on the blog's pages. */
  summary: string;
  /** Every app the guide uses, the first the one it leans on most (its steps' colour). */
  apps: readonly [BrandApp, ...BrandApp[]];
  topic: BlogTopicId;
  /** ISO dates, `YYYY-MM-DD`: when it was first published and when its words last changed. */
  published: string;
  updated: string;
  /** Who keeps it true (an app's team) and the day its claims are checked against the apps again. */
  owner: BrandApp | 'liveworkspace';
  reviewBy: string;
  picture: BlogPicture;
  /** The Short Answer: the first thing on the page, and what an answer box would quote. */
  answer: string;
  sections: readonly BlogSection[];
  faq: readonly BlogFaq[];
  try: BlogTry;
  /** Read Next: other guides' slugs, in order. */
  related: readonly string[];
};
