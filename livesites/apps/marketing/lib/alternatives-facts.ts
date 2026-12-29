import type { ComparisonRow, Faq } from '@liveworkspace/comparisons';

// livesites's side of the rows its four comparisons share, written once so the pages cannot drift apart
// (packages/comparisons/README.md "livesites"). Each is what livesites's specs say a Site does: Purpose, Scope,
// Domain language and Site editor (livesites/docs/specs/001 to 004).
export const US = {
  price:
    'Free to build and to publish at a free livesites.app address. Pro adds your own domain and raises a few limits',
  open: 'Yes, MIT-licensed',
  account:
    'Yes: build a site as a guest. Publishing at a lasting address needs a free account, so every site has an owner',
  together:
    'Live cursors, per-element merge and Follow Me, comments on anything, and Editor, Participant and Viewer links',
  breakpoints:
    'Every page at Desktop, Tablet or Phone, one at a time, switched with 1, 2 and 3. A style cascades to the smaller sizes, and an override is marked where it is set',
  look: 'Style: twelve presets, type, a palette with locks and a contrast check, colours from a photo, corners and motion, then Shuffle and Remix',
  sections:
    'A Section Library previewed in your own theme, and components changed once for every page',
  content:
    'No CMS of its own: articles from livedocuments, docs from liveknowledge, forms from liveplanner and designs from livedesign, connected',
  publishing:
    'Static pages on Cloudflare with no editor code, speed checks for every page, and titles, descriptions, a sitemap and social cards',
  domains:
    'A free livesites.app/live/<name> address, and your own domain with automatic HTTPS on Pro',
  commerce: 'None built in: a link out to your shop',
  visitors: 'No visitor accounts or members’ areas, and no database for a site’s visitors',
  ai: 'Ask AI about the site, and an MCP server and a CLI so your AI tool can make and edit sites',
};

export const row = (label: string, us: string, them: string): ComparisonRow => ({
  label,
  us,
  them,
});

/** The pages' shared question about price, told straight (packages/comparisons/README.md). */
export const FREE_FAQ: Faq = {
  q: 'Is livesites free?',
  a: 'It is MIT-licensed open source, and the hosted version is free to build with and to publish at a livesites.app/live/<name> address. Pro, the liveworkspace subscription, adds custom domains and raises a few limits. Building a site needs no account at all; publishing it at a lasting address needs a free one.',
};

/** There is no importer from any site builder, and the pages say so. */
export const MOVE_FAQ = (name: string): Faq => ({
  q: `Can I move my ${name} site to livesites?`,
  a: `There is no ${name} importer, so a site does not come across in one step. Start a Site from a template, or from a livedesign wireframe, and bring the words and pictures over; articles kept in livedocuments, help kept in liveknowledge and a liveplanner form are connected rather than copied, so they stay in step after that.`,
});

/** What connected content means, the deep dive every page carries. */
export const CONNECTED_SECTION = {
  heading: 'Connected to the work you already do',
  paragraphs: [
    'livesites has no content system of its own to keep in step. A blog or news section shows livedocuments articles, each with its own page under a route such as /journal/*, and changes when the article does. A help or docs section shows a liveknowledge knowledgebase, its page tree as the navigation. A liveplanner form sits on a page, and its answers land in the form’s sheet in liveplanner, where the team already works.',
    'Connected content is read as the person who connected it, through the same sharing every liveworkspace app uses. A published site shows a snapshot taken when it was published, refreshed when the source changes, so the words on the site are never a second copy someone forgot to update.',
  ],
};

/** Breakpoints, said the same way on every page. */
export const BREAKPOINTS_SECTION = {
  heading: 'Every page at three sizes, one switch away',
  paragraphs: [
    'Each of a site’s pages is drawn at Desktop 1440, Tablet 834 or Phone 402, one at a time, with a switch (or 1, 2 and 3) between them, so a heading that breaks badly on a phone is one press away while it is being written.',
    'A style set at a larger size cascades down to the smaller ones. Set it at a smaller size instead and it overrides there and below, marked with a dot; Reset to Desktop returns it to the cascade.',
  ],
};
