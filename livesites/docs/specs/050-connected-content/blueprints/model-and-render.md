# Blueprint: the link, the content and how they draw

Derived from [Connected content](../connected-content.md). Code: `packages/design/src/site/connected*.ts`
(`@livesites/design/site`), `packages/templates/src/site/variants/connected.ts`, and the shared shapes in
`packages/connected-content` (`@liveworkspace/connected-content`).

## The link (`SiteSection.source`)

```ts
type SectionSource =
  | {
      kind: 'articles';
      app: 'livedocuments';
      itemId: string;
      name: string;
      folder?: true;
      show: 'latest' | 'grid' | 'list' | 'featured' | 'index' | 'carousel' | 'magazine';
      count: number /* 0 = all */;
      postPageId?: string;
    }
  | {
      kind: 'docs';
      app: 'liveknowledge';
      itemId: string;
      name: string;
      startTab?: string;
      show?: 'sidebar' | 'rail' | 'focus' | 'cards' | 'help' | 'contents' /* absent = sidebar */;
    }
  | {
      kind: 'form';
      app: 'liveplanner';
      itemId: string;
      name: string;
      tabId: string;
      code: string;
      submit?: string;
      show?:
        'stacked' | 'columns' | 'card' | 'split' | 'inline' | 'underlined' /* absent = stacked */;
    }
  | {
      kind: 'design';
      app: 'livedesign';
      itemId: string;
      name: string;
      tabId: string;
      pages: string[];
      show: 'gallery' | 'showcase' | 'filmstrip' | 'browser' | 'stack' | 'mosaic';
    };
```

- `SECTION_KINDS` gains `articles`, `docs`, `form` and `design`; `CONNECTED_KINDS` lists them with their app.
- `parseSite` keeps a `source` only on a section of the matching kind, with ids of at most 100 characters, a name of
  at most 80, `count` in 0 to 60, a form code of 22 base-62 characters (liveplanner's `FORM_CODE_PATTERN`), at most
  12 design pages; an unknown `show` falls back to the kind's first (a Docs or Forms one is left out); anything else drops the `source` (the section then draws as not connected).
- `postPageId` names the collection page (`/journal/[slug]`) the posts fill; the posts' route is its route without
  `/[slug]`. Without one there are no posts: the list's cards link nowhere.
- Docs pages go under the section's page's route (`/docs` on the home page): `docsBase(site, section)`.
- A source is part of its page's fingerprint, so connecting or changing one is a change to publish.

## The content (`ConnectedContent`, `@liveworkspace/connected-content`)

```ts
type ConnectedArticle = {
  id;
  slug;
  title;
  excerpt;
  html;
  words;
  minutes;
  publishedAt;
  updatedAt;
  author: string | null;
  cover: { src: string; alt: string } | null;
  pictures?: string[]; // the addresses its writing's figures draw, when it has any
};
type ConnectedDocsPage = {
  id;
  slug;
  title;
  depth;
  parent: string | null;
  html;
  text;
  description;
  updatedAt;
};
type ConnectedFormField = {
  id;
  type:
    | 'short'
    | 'paragraph'
    | 'email'
    | 'phone'
    | 'link'
    | 'number'
    | 'date'
    | 'datetime'
    | 'single'
    | 'multi'
    | 'rating'
    | 'checkbox'
    | 'content';
  label;
  help?;
  required;
  placeholder?;
  options?: string[];
  dropdown?;
  min?;
  max?;
  scale?;
  checkLabel?;
  text?;
};
type ConnectedContent =
  | { kind: 'articles'; name; articles: ConnectedArticle[]; version }
  | { kind: 'docs'; name; pages: ConnectedDocsPage[]; version }
  | {
      kind: 'form';
      name;
      code;
      heading;
      description;
      fields: ConnectedFormField[];
      submit;
      confirmation;
      skipped: string[];
      open: boolean;
      version;
    }
  | { kind: 'design'; name; pages: { id; name; src; width; height }[]; version };
```

`version` is a short hash of what the content draws (`contentVersion`), which the changes count compares. HTML in
`html` is `articleHtml`'s: every text escaped, every attribute its own, links only to web addresses.

A zone of pictures is drawn by `figures.ts` (`zoneFiguresOf(tab, flow)`, `figureHtml`), handed to `articleHtml` as its
`ZoneFigure`. A zone's elements are those whose centre stands in it, as livedocuments reads them; the reader has no
page layout, so each page's place on the canvas is found from its object zones, whose one element stands exactly
where the zone does. The figure uses the platform's published-figure vocabulary (liveknowledge's
`published-media.ts`): `<figure class="zone zone-picture align-<left|center|right> [zone-full] [wrap-<left|right>]">`
(`zone-pictures` for several), each picture `<span class="pic" style="aspect-ratio:w/h">` around its `<img>`
(`/api/images/<id>?d=<item>`, plus `&t=<tab>` for a knowledgebase page; `alt`, `width`, `height`, `sizes`,
`loading="lazy"`), then a `<figcaption>` of the hero caption and the credit. An inset or wrapped figure carries its
width as `--fig-w`. `.ls-prose` (connected-css.ts) lays them out.

## Drawing (`renderSitePage`, `renderSectionHtml`)

- `RenderOptions.connected?: Record<sectionId, ConnectedContent | 'loading' | { error: string }>` and
  `RenderOptions.item?: { sectionId, itemId }`: the post or docs page being drawn.
- A connected section draws as `<section class="ls-sec ls-cx ls-cx-<kind>">` with the section root's node class (its
  spacing, width and colours still apply), its heading node first (`Journal`), then the content block:
  `connectedHtml(source, content, ctx)` in `connected-html.ts`. With no content it draws the skeleton (`loading`, a
  read not made, or no source) or the error line. Every link and picture goes through `safeHref` / `safeSrc`.
- `renderSitePage(site, pageId, { connected, item })`:
  - for a collection page and an `item` of an Articles section: the header, the post (`postHtml`), the page's own
    sections, the footer; title `<article title> | <site name>`, description the excerpt;
  - for a page holding a Docs section and an `item`: the page as usual with that section drawing the docs page.
- `connectedCss(kinds)` is one static block per kind (`connected-css.ts`), named theme variables only, phone and
  tablet rules as container queries, added to a page's CSS only when it draws that kind. The post's body uses
  `.ls-prose`: the theme's text styles for `h2`/`h3`/`h4`, body size and measure, quote, code, table and footnotes.
- The editor passes `editor: true`: links stay inert, the form's fields are `readonly` and not focusable, and the
  search field is drawn without its script.

## Tests

`connected.test.ts` (parse keeps and drops; fingerprints move with the source), `connected-render.test.ts` (each
kind and show, skeleton, error, escaping, one `<h1>`, a post, a docs page with its tree and Previous and Next, no
script, no inline handler).
