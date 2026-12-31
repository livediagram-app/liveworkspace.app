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
    }
  | {
      kind: 'diagram';
      app: 'livediagram';
      itemId: string;
      name: string;
      tabs: string[] /* 1 to 12, in the order chosen */;
      show: 'full' | 'framed' | 'split' | 'gallery' | 'zoom' | 'tabs';
    }
  | {
      kind: 'cards';
      app: 'liveplanner';
      itemId: string;
      name: string;
      board?: string /* a board's element id */;
      column?: string /* a status */;
      type?: string /* a card type id */;
      hideDone?: true;
      sort: 'board' | 'title' | 'date' | 'newest' | 'changed';
      count: number /* 0 = all, else 1 to 100 */;
      slots?: Partial<
        Record<CardSlot, string>
      > /* a field or column id, '' for None; absent = the suggestion while no `title` is held, else None */;
      sheet?: string /* a sheet's id: its rows, not the plan's cards. board, column, type, hideDone and sort are then unused */;
      groupBy?: string;
      where?: string;
      is?: string;
      sortBy?: string /* column ids, and Is's words (1 to 100 characters) */;
      reverse?: true;
      show: 'grid' | 'list' | 'menu' | 'table' | 'board' | 'checklist' | 'agenda';
    }
  | {
      kind: 'deck';
      app: 'livedocuments';
      itemId: string;
      name: string;
      slide?: string /* Featured's slide, by page id; absent = the first */;
      show: 'slideshow' | 'filmstrip' | 'grid' | 'featured' | 'stack' | 'split';
    }
  | {
      kind: 'infographic';
      app: 'livedocuments';
      itemId: string;
      name: string;
      show: 'full' | 'framed' | 'split' | 'scroll' | 'gallery' | 'lightbox';
    };
```

- `SECTION_KINDS` gains `articles`, `docs`, `form`, `design`, `diagram`, `cards`, `deck` and `infographic`;
  `CONNECTED_KINDS` lists them with their app (`DIAGRAM_SHOWS`, `CARDS_SHOWS`, `CARDS_SORTS`, `DECK_SHOWS`,
  `INFOGRAPHIC_SHOWS` beside the other Shows in `types.ts`).
- `parseSite` keeps a `source` only on a section of the matching kind, with ids of at most 100 characters, a name of
  at most 80, `count` in 0 to 60, a form code of 22 base-62 characters (liveplanner's `FORM_CODE_PATTERN`), at most
  12 design pages, 1 to 12 diagram tabs, a Cards `count` in 0 to 100 and each slot a known slot naming an id of at most
  100 characters or ''; an unknown `show` falls back to the kind's first (a Docs or Forms one is left out); anything else drops the `source` (the section then draws as not connected).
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
  | { kind: 'design'; name; pages: { id; name; src; width; height }[]; version }
  | { kind: 'diagram'; name; tabs: Picture[]; version }
  | { kind: 'deck'; name; slides: (Picture & { notes?: string })[]; version }
  | { kind: 'infographic'; name; pages: Picture[]; version }
  | {
      kind: 'cards';
      name;
      slots: Partial<
        Record<CardSlot, string>
      > /* the field each of the Show's slots draws; '' for none */;
      missing?: CardSlot[] /* slots whose chosen field is gone or no longer fits */;
      lost?: ('groupBy' | 'where' | 'sortBy')[] /* a sheet's settings whose column is gone */;
      fields: { id; label; kind: CardFieldKind }[] /* the fields `slots` names, no others */;
      columns: { status; name; done?: true }[] /* empty unless the Show groups */;
      cards: {
        id;
        status;
        done: boolean;
        values: Record<fieldId, string | string[]>;
      }[] /* in order, cut to count */;
      total: number /* how many matched; not part of the version */;
      version;
    };
type Picture = { id; name; src; width; height };
```

A diagram tab's, a slide's and an infographic page's `src` is a `data:image/svg+xml;base64,` address from a read
(the app's `render.svg`), the build's own file after a publish. A slide's `notes` are its note cards' text joined by
a blank line, and the read keeps them only when the link's Show is Featured (the read takes `show` for decks).

A card's `values` hold only the fields a site may show (`CardFieldKind`: `text`, `longtext`, `number`, `currency`,
`percent`, `rating`, `choice`, `multichoice`, `labels`, `priority`, `status`, `checkbox`, `image`, `attachments`,
`link`, `date`, `datetime`; never a person, email, phone, comment, vote, card link or worked-out field), already written as
words by the reader, and of those only the fields `slots` names: a Currency formatted in its currency (`£8.50`, `Intl.NumberFormat('en-GB')`), a Number,
Percent or Rating its number as text, a Choice its option, a Multiple Choice or Labels a list, a Priority by name
(`High`), a Status by its column's name, a Checkbox `'true'` only when ticked, a date `YYYY-MM-DD`, an Image or the
cover attachment a picture address `/api/images/<id>?p=<plan>`. Built-in fields keep their ids (`title`,
`description`, `status`, `priority`, `labels`, `due`, `start`, `estimate`, `attachments`, `createdAt`,
`updatedAt`); custom fields theirs (`f-price`); a sheet's column its id. The read resolves the slots, filters, sorts and
cuts to the count (`cardsOf`, `sheetRowsOf`), so what it answers is what is drawn; `cardsHtml` maps nothing.

`cards.ts` (`@liveworkspace/connected-content`) holds the slot rules both the renderer and the editor read:
`CARD_SLOTS`, `SLOT_KINDS` (which field kinds each slot takes), `SHOW_SLOTS` (which slots each Show draws),
`autoSlots(fields)` (the suggestions, each field used once), `resolveSlots(fields, chosen, show)` (`{ slots, missing }`:
the chosen field when it exists and fits, `''` for None or for one that doesn't, for a slot never chosen, the suggestion
while the link holds no `title`, else `''`), `pinnedSlots(fields, chosen, show)`, what Connect writes: every slot of the
Show by id, and `slotsForShow(chosen, from, to)`, what `swapLayout` writes: the slots only the new Show draws as `''`.
`emptyHtml(words, ctx)` draws an empty or failed source: its words in the editor, "Nothing to show yet." when published.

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
- Pictures (`connected-pictures.ts`, its CSS `connected-pictures-css.ts`): Diagrams, Slides and Infographics, each
  picture an `<img>` (`width`, `height`, the first eager). Split puts the section's own nodes and the figure in two
  columns (`.ls-cx:has(.ls-cx-px-split) > .ls-in`, one on a phone); a diagram's Tabs is radio inputs and labels
  over one panel each, `:checked` showing it; Zoomable is `<div class="ls-cx-zoom" data-zoom tabindex="0">` with
  `data-zoom-in`, `data-zoom-out` and `data-zoom-fit` buttons; a Slideshow `<div class="ls-cx-show" data-deck
tabindex="0">` with a scroll-snap track of slides, `data-deck-prev` and `data-deck-next` buttons, dots and a count;
  each script marks its frame `data-ready`, and the buttons stay hidden until then. Lightbox is thumbnail links to
  `#lb-<section>-<n>` and overlays shown by `:target`; Scroll Panel a focusable `max-height:80vh` panel.
- Cards (`connected-cards.ts`, its CSS `connected-cards-css.ts`): each slot the content's own field, a title with a Link
  an `<a>` through `safeHref`; Menu a group per column with an `<h3>` and rows of name, a dotted leader and price; Table
  a real `<table>` with `<th scope="col">` of the slots' field labels, scrolling sideways on a phone; Board columns
  side by side; Reminders `<details open>` per column, each row a round tick (`role="img"`, "Done" or "Not done"),
  the title (`<s>` when done), the Badge and the Date (never a sheet's: `cardsHtml` and the sheet read draw
  `shownAs(source)`, and `layoutsOf(section)` in `section-library.ts` leaves the variant out); Agenda a heading per date, "No Date" last.
- `connectedCss(kinds)` is one static block per kind (`connected-css.ts`), named theme variables only, phone and
  tablet rules as container queries, added to a page's CSS only when it draws that kind. The post's body uses
  `.ls-prose`: the theme's text styles for `h2`/`h3`/`h4`, body size and measure, quote, code, table and footnotes.
- The editor passes `editor: true`: links stay inert, the form's fields are `readonly` and not focusable, and the
  search field is drawn without its script.

## Tests

`connected.test.ts` (parse keeps and drops; fingerprints move with the source), `connected-pictures.test.ts` and
`connected-cards.test.ts` (each Show, slots and their fallbacks, escaping, done ticks, the scripts' hooks); each kind
drawn published (a post, a docs page with its tree and Previous and Next, one `<h1>`, no inline handler) is held by
site-build's `connected/connected-build.test.ts`.
