// What Disconnect leaves (docs/specs/050-connected-content/connected-content.md "Disconnect"): the section as an
// ordinary one of the site's own kinds, holding what it last showed, ready to edit. The posts become cards, the docs'
// page tree becomes links, the form a note pointing at its public link, the design's pages a gallery waiting for
// pictures. Its id, page and look stay. Pure.
import {
  siteDate,
  type ArticlesShow,
  type DesignShow,
  type ConnectedSection,
  type SiteLink,
  type SiteNode,
  type SiteSection,
} from '@livesites/design/site';
import { SLOTS, intro, link, section as sectionNode, stack } from './section-kit';
import { extractContent, type ItemContent, type SectionContent } from './section-content';
import { sectionVariant } from './section-library';
import {
  resolveSlots,
  type CardSlot,
  type ConnectedCard,
  type ConnectedContent,
} from '@liveworkspace/connected-content';

/** The most cards or links a disconnected section keeps: past that, a list stops being a section's worth. */
export const DISCONNECT_MAX_ITEMS = 12;

/** What the section needs from outside: where its form is filled in publicly. */
export type DisconnectLinks = { formHref: (code: string) => string };

const built = (variantId: string, content: SectionContent): SiteNode => {
  const v = sectionVariant(variantId);
  if (!v) throw new Error(`Unknown section variant ${variantId}`);
  return v.build(content);
};

/** The person's own words over the section: its heading, eyebrow and body, else the source's name as its heading. */
function ownWords(section: ConnectedSection, fallback: string): SectionContent {
  const own = extractContent(section.root);
  return {
    ...(own.eyebrow ? { eyebrow: own.eyebrow } : {}),
    heading: own.heading || fallback,
    ...(own.body ? { body: own.body } : {}),
  };
}

/** The ordinary layout each Articles Show leaves its cards in. */
const ARTICLE_LAYOUT: Readonly<Record<ArticlesShow, string>> = {
  latest: 'work.grid',
  grid: 'work.grid',
  list: 'work.index',
  index: 'work.index',
  featured: 'work.feature',
  magazine: 'work.feature',
  carousel: 'work.carousel',
};

/** The ordinary gallery each Designs Show leaves its frames in. */
const SITE_LAYOUT: Readonly<Record<DesignShow, string>> = {
  gallery: 'gallery.grid',
  showcase: 'gallery.grid',
  browser: 'gallery.grid',
  stack: 'gallery.grid',
  mosaic: 'gallery.mosaic',
  filmstrip: 'gallery.strip',
};

function articlesSection(
  section: ConnectedSection & { source: { kind: 'articles' } },
  content: Extract<ConnectedContent, { kind: 'articles' }>,
) {
  const { show, count } = section.source;
  const shown = content.articles.slice(0, show === 'latest' ? 3 : count || DISCONNECT_MAX_ITEMS);
  // The article's pictures stay the article's: each card keeps a picture frame to fill.
  const items: ItemContent[] = shown.slice(0, DISCONNECT_MAX_ITEMS).map((a) => ({
    title: a.title,
    meta: [siteDate(a.publishedAt), a.author].filter(Boolean).join(' · '),
    text: a.excerpt,
  }));
  const variant = ARTICLE_LAYOUT[show];
  return {
    kind: 'work' as const,
    variant,
    root: built(variant, { ...ownWords(section, content.name), items }),
  };
}

function docsSection(
  section: ConnectedSection,
  content: Extract<ConnectedContent, { kind: 'docs' }>,
) {
  // The page tree as links, each top-level page a heading-sized link with the pages under it beneath. A link has no
  // address yet: the docs pages went with the source.
  const pages = content.pages.slice(0, DISCONNECT_MAX_ITEMS * 4);
  const groups: SiteNode[] = [];
  for (const top of pages.filter((p) => p.depth === 1)) {
    const under = pages.filter((p) => p.depth > 1 && isUnder(pages, p.id, top.id));
    groups.push(
      stack(
        { gap: 'xs' },
        [
          link({ text: top.title }, { textStyle: 'h3' }, SLOTS.itemTitle),
          ...under.map((p) => link({ text: p.title }, {}, SLOTS.itemPoint)),
        ],
        SLOTS.item,
      ),
    );
  }
  const words = ownWords(section, content.name);
  return {
    kind: 'text' as const,
    root: sectionNode({ width: 'normal', gap: '2xl' }, [
      intro(words, { measure: 24 }),
      stack({ gap: 'xl' }, groups.slice(0, DISCONNECT_MAX_ITEMS), SLOTS.items),
    ]),
  };
}

/** Whether `id` is under `top` in the page tree. */
function isUnder(
  pages: readonly { id: string; parent: string | null }[],
  id: string,
  top: string,
): boolean {
  const byId = new Map(pages.map((p) => [p.id, p] as const));
  let at = byId.get(id)?.parent ?? null;
  for (let hops = 0; at && hops < 8; hops++) {
    if (at === top) return true;
    at = byId.get(at)?.parent ?? null;
  }
  return false;
}

function formSection(
  section: ConnectedSection & { source: { kind: 'form' } },
  content: Extract<ConnectedContent, { kind: 'form' }> | null,
  links: DisconnectLinks,
) {
  const heading = content?.heading || section.source.name || 'Our Form';
  const own = ownWords(section, heading);
  const href: SiteLink = { kind: 'url', url: links.formHref(section.source.code) };
  const said = content && !content.open ? content.closedMessage : content?.description;
  return {
    kind: 'text' as const,
    variant: 'text.prose',
    root: built('text.prose', {
      ...own,
      body: [own.body, said, 'Fill it in on its own page.'].filter(Boolean).join(' '),
      // A link to the form's own page, never its Send: the note does not send anything.
      buttons: [{ text: 'Open the Form', link: href }],
    }),
  };
}

function designSection(
  section: ConnectedSection & { source: { kind: 'design' } },
  content: Extract<ConnectedContent, { kind: 'design' }>,
) {
  // livedesign's pages are drawn by livedesign: the gallery keeps their names, each a frame to put a picture in.
  const items: ItemContent[] = content.pages
    .slice(0, DISCONNECT_MAX_ITEMS)
    .map((p) => ({ title: p.name, image: { alt: p.name } }));
  const variant = SITE_LAYOUT[section.source.show];
  return {
    kind: 'gallery' as const,
    variant,
    root: built(variant, { ...ownWords(section, content.name), items }),
  };
}

/** A diagram's tabs, a deck's slides or an infographic's pages: a gallery of frames by name to put pictures in. */
function picturesSection(
  section: ConnectedSection,
  name: string,
  pictures: readonly { name: string }[],
  strip: boolean,
) {
  const items: ItemContent[] = pictures
    .slice(0, DISCONNECT_MAX_ITEMS)
    .map((p, i) => ({ title: p.name || `${i + 1}`, image: { alt: p.name } }));
  const variant = strip ? 'gallery.strip' : 'gallery.grid';
  return {
    kind: 'gallery' as const,
    variant,
    root: built(variant, { ...ownWords(section, name), items }),
  };
}

/** A Cards Show's ordinary layout: Menu a Price List, the rows Index Rows, the rest a Grid. */
const CARDS_LAYOUT: Readonly<Record<string, { kind: 'pricing' | 'work'; variant: string }>> = {
  menu: { kind: 'pricing', variant: 'pricing.menu' },
  list: { kind: 'work', variant: 'work.index' },
  table: { kind: 'work', variant: 'work.index' },
  checklist: { kind: 'work', variant: 'work.index' },
  agenda: { kind: 'work', variant: 'work.index' },
  grid: { kind: 'work', variant: 'work.grid' },
  board: { kind: 'work', variant: 'work.grid' },
};

function cardsSection(
  section: ConnectedSection & { source: { kind: 'cards' } },
  content: Extract<ConnectedContent, { kind: 'cards' }>,
) {
  const { show, count } = section.source;
  const slots = resolveSlots(content.fields, section.source.slots);
  const kinds = new Map(content.fields.map((f) => [f.id, f] as const));
  const value = (c: ConnectedCard, slot: CardSlot): string => {
    const id = slots[slot];
    const v = id ? c.values[id] : undefined;
    if (v === undefined) return '';
    const f = kinds.get(id);
    if (f?.kind === 'date' || f?.kind === 'datetime') {
      const ms = typeof v === 'string' ? Date.parse(`${v.slice(0, 10)}T00:00:00Z`) : Number.NaN;
      return Number.isFinite(ms) ? siteDate(ms) : '';
    }
    if (f?.kind === 'checkbox') return '';
    const text = Array.isArray(v) ? v.join(', ') : v;
    return slot === 'subtitle' && f && ['number', 'percent', 'rating'].includes(f.kind)
      ? `${f.label}: ${text}`
      : text;
  };
  const layout = CARDS_LAYOUT[show] ?? CARDS_LAYOUT.grid!;
  const menu = layout.variant === 'pricing.menu';
  const items: ItemContent[] = content.cards
    .slice(0, Math.min(count || DISCONNECT_MAX_ITEMS, DISCONNECT_MAX_ITEMS))
    .map((c) => {
      const meta = menu ? value(c, 'price') : value(c, 'subtitle') || value(c, 'date');
      const text = value(c, 'body');
      const title = value(c, 'title') || 'Untitled';
      return {
        title,
        ...(meta ? { meta } : {}),
        ...(text ? { text } : {}),
        // A card's picture stays the plan's: a Grid keeps a frame to fill.
        ...(layout.variant === 'work.grid' ? { image: { alt: title } } : {}),
      };
    });
  return {
    kind: layout.kind,
    variant: layout.variant,
    root: built(layout.variant, { ...ownWords(section, content.name), items }),
  };
}

/** The section Disconnect leaves: an ordinary section of the site holding `content`, the last read of its source
 *  (null when there is none to keep: then its words alone). */
export function disconnectedSection(
  section: ConnectedSection,
  content: ConnectedContent | null,
  links: DisconnectLinks,
): SiteSection {
  const { source, variant: _variant, root: _root, kind: _kind, ...rest } = section;
  const read = content && content.kind === source.kind ? content : null;
  const next =
    source.kind === 'form'
      ? formSection(
          section as ConnectedSection & { source: { kind: 'form' } },
          read as Extract<ConnectedContent, { kind: 'form' }> | null,
          links,
        )
      : read?.kind === 'articles'
        ? articlesSection(section as ConnectedSection & { source: { kind: 'articles' } }, read)
        : read?.kind === 'docs'
          ? docsSection(section, read)
          : read?.kind === 'design'
            ? designSection(section as ConnectedSection & { source: { kind: 'design' } }, read)
            : read?.kind === 'diagram'
              ? picturesSection(section, read.name, read.tabs, false)
              : read?.kind === 'deck'
                ? picturesSection(
                    section,
                    read.name,
                    read.slides,
                    source.kind === 'deck' && source.show === 'filmstrip',
                  )
                : read?.kind === 'infographic'
                  ? picturesSection(section, read.name, read.pages, false)
                  : read?.kind === 'cards'
                    ? cardsSection(
                        section as ConnectedSection & { source: { kind: 'cards' } },
                        read,
                      )
                    : {
                        kind: 'text' as const,
                        variant: 'text.prose',
                        root: built('text.prose', ownWords(section, source.name || 'Section')),
                      };
  // The section's own look (its background, colours, border and reveal) carries over to its new layout.
  const look = Object.fromEntries(
    LOOK.filter((k) => section.root.props[k] !== undefined).map((k) => [k, section.root.props[k]]),
  );
  return {
    ...rest,
    ...next,
    root: { ...next.root, props: { ...next.root.props, ...look } },
  };
}

const LOOK = ['background', 'color', 'border', 'reveal', 'anim', 'hover', 'spacing'] as const;
