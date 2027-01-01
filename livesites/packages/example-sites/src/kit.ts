// The layouts the example sites share (docs/specs/019-marketing/marketing-site.md "Example sites"), made from the
// Section Library's own parts, so an example is a site document like anyone's: pages, sections and nodes, every size a
// text style or space token. What is a site's own (its words, pictures and theme) is in its own file.
import {
  SITE_FOOTER,
  SITE_HEADER,
  type ColourRef,
  type NodeProps,
  type SectionKind,
  type Site,
  type SiteLink,
  type SiteNode,
  type SiteSection,
  type SiteTheme,
} from '@livesites/design/site';
import {
  SLOTS,
  button,
  buildSection,
  buttons,
  divider,
  grid,
  image,
  link,
  row,
  section,
  stack,
  text,
  type ItemContent,
} from '@livesites/templates/site';
import { ctaHref } from '@livesites/api-schema';

/** A page's link by its route, turned into the page's own once the site is whole (`exampleSite`). */
export const to = (route: string): SiteLink => ({ kind: 'url', url: route });
/** Start a Site, on the real app, from an example. */
export const START_YOUR_OWN: SiteLink = {
  kind: 'url',
  url: ctaHref('https://www.livesites.app/new', 'Example.StartYourOwn'),
};

export const MUTED: NodeProps = { color: { token: 'muted' } };
const ACCENT: NodeProps = { color: { token: 'accent' } };

export type PictureRef = { src: string; alt: string };
type Part = { kind: SectionKind; root: SiteNode };
export type Button = { text: string; link: SiteLink };

export type ExamplePage = {
  route: string;
  title: string;
  description: string;
  /** In the header's navigation. */
  nav?: true;
  parts: Part[];
};

export type Card = {
  tag?: string;
  title: string;
  meta?: string;
  aside?: string;
  link?: SiteLink;
  picture?: PictureRef;
  text?: string;
};

const heading = (words: string, style: 'display' | 'h1' | 'h2' | 'h3', measure: number) =>
  text(SLOTS.heading, words, style, { measure });

/** The home page's hero: words beside a wide picture, as the landing page's tile draws it. */
export function homeHero(c: {
  eyebrow: string;
  heading: string;
  body: string;
  primary: Button;
  secondary: Button;
  picture: PictureRef;
}): Part {
  return {
    kind: 'hero',
    root: section({ spacing: 'compact', width: 'wide' }, [
      row(
        { gap: '3xl', align: 'center' },
        [
          stack({ gap: 'lg', grow: 5 }, [
            text(SLOTS.eyebrow, c.eyebrow, 'small', MUTED),
            heading(c.heading, 'display', 15),
            text(SLOTS.body, c.body, 'lead', { ...MUTED, measure: 48 }),
            buttons([button(c.primary), button(c.secondary, 'secondary')]),
          ]),
          image(c.picture, { grow: 6, aspect: '3/2' }),
        ],
        undefined,
        { tablet: { direction: 'column', align: 'stretch', gap: '2xl' } },
      ),
    ]),
  };
}

/** An inner page's opening: where it is, its heading, a line, and a wide picture or none. */
export function pageHead(c: {
  eyebrow: string;
  heading: string;
  body?: string;
  picture?: PictureRef;
  aspect?: string;
  buttons?: Button[];
  back?: Button;
}): Part {
  return {
    kind: 'hero',
    root: section({ spacing: 'compact', width: 'wide', gap: '2xl' }, [
      stack({ gap: 'md' }, [
        c.back ? link(c.back, { textStyle: 'small' }) : null,
        text(SLOTS.eyebrow, c.eyebrow, 'small', MUTED),
        heading(c.heading, 'h1', 22),
        text(SLOTS.body, c.body, 'lead', { ...MUTED, measure: 62 }),
        buttons((c.buttons ?? []).map((b, i) => button(b, i ? 'secondary' : 'primary'))),
      ]),
      c.picture
        ? image(c.picture, { aspect: c.aspect ?? '21/9' }, SLOTS.image, {
            phone: { aspect: '4/3' },
          })
        : null,
    ]),
  };
}

const surfaceCard: NodeProps = {
  background: { token: 'surface' },
  radius: 'theme',
  padding: 'lg',
};

/** A card's words: its tag in the accent, title, line and what stands at its foot. */
function cardWords(card: Card) {
  return [
    text(SLOTS.itemMeta, card.tag, 'small', ACCENT),
    text(SLOTS.itemTitle, card.title, 'h3'),
    text(SLOTS.itemText, card.meta ?? card.text, 'small', MUTED),
    text('Item Aside', card.aside, 'body'),
  ];
}

/** A heading with a line or a link at its right, over a row of cards, each opening its page. */
export function cardRow(c: {
  heading: string;
  aside?: string | Button;
  cards: Card[];
  columns?: number;
  spacing?: NodeProps['spacing'];
}): Part {
  const aside =
    typeof c.aside === 'string'
      ? text('Aside', c.aside, 'small', MUTED)
      : link(c.aside, { textStyle: 'small' }, 'Aside');
  return {
    kind: 'work',
    root: section({ spacing: c.spacing ?? 'compact', width: 'wide', gap: 'lg' }, [
      row(
        { gap: 'md', align: 'baseline', justify: 'between' },
        [heading(c.heading, 'h2', 30), aside],
        'Top',
        {
          phone: { direction: 'row', wrap: true },
        },
      ),
      grid(
        c.columns ?? 4,
        { gap: 'md' },
        c.cards.map((card) =>
          card.picture
            ? stack(
                {
                  gap: 'none',
                  background: { token: 'surface' },
                  radius: 'theme',
                  ...(card.link ? { link: card.link } : {}),
                },
                [
                  image(card.picture, { aspect: '4/3', radius: 'none' }, SLOTS.itemImage),
                  stack({ gap: 'xs', padding: 'lg' }, cardWords(card), 'Words'),
                ],
                SLOTS.item,
              )
            : stack(
                { gap: 'xs', ...surfaceCard, ...(card.link ? { link: card.link } : {}) },
                cardWords(card),
                SLOTS.item,
              ),
        ),
        SLOTS.items,
      ),
    ]),
  };
}

/** A strong band of colour: one invitation and its button. */
export function band(c: {
  title: string;
  body: string;
  button: Button;
  ground: ColourRef;
  ink: ColourRef;
}): Part {
  return {
    kind: 'cta',
    root: section({ spacing: 'compact', width: 'wide', background: c.ground, color: c.ink }, [
      row({ gap: 'xl', align: 'center', justify: 'between' }, [
        stack({ gap: 'sm', grow: 1 }, [
          heading(c.title, 'h2', 30),
          text(SLOTS.body, c.body, 'lead', { measure: 60 }),
        ]),
        buttons([button(c.button, 'primary', { background: c.ink, color: c.ground })]),
      ]),
    ]),
  };
}

export type Row = { title: string; text?: string; aside?: string };

/** Groups of ruled rows (a menu, a price list), two groups across. */
export function lists(groups: { heading: string; note?: string; rows: Row[] }[]): Part {
  return {
    kind: 'custom',
    root: section({ spacing: 'compact', width: 'wide' }, [
      grid(
        2,
        { gap: '3xl', align: 'start' },
        groups.map((g) =>
          stack({ gap: 'md' }, [
            stack({ gap: '2xs' }, [
              heading(g.heading, 'h2', 24),
              text('Group Note', g.note, 'small', MUTED),
            ]),
            ...g.rows.flatMap((r) => [
              divider(),
              row(
                { gap: 'lg', align: 'baseline', justify: 'between' },
                [
                  stack({ gap: '2xs', grow: 1 }, [
                    text(SLOTS.itemTitle, r.title, 'body'),
                    text(SLOTS.itemText, r.text, 'small', { ...MUTED, measure: 44 }),
                  ]),
                  text(SLOTS.itemMeta, r.aside, 'body', { nowrap: true }),
                ],
                SLOTS.item,
                { phone: { direction: 'row' } },
              ),
            ]),
          ]),
        ),
        SLOTS.items,
        { tablet: { columns: 1 } },
      ),
    ]),
  };
}

/** A table of short facts: a label over its value, across. */
export function facts(items: [label: string, value: string][], columns = 4): Part {
  return {
    kind: 'custom',
    root: section({ spacing: 'compact', width: 'wide', gap: 'lg' }, [
      divider(),
      grid(
        columns,
        { gap: 'xl', phoneLayout: 'two-up' },
        items.map(([label, value]) =>
          stack({ gap: '2xs' }, [
            text('Label', label, 'small', MUTED),
            text('Value', value, 'body', {}),
          ]),
        ),
        SLOTS.items,
      ),
    ]),
  };
}

/** Words beside a picture; `flip` puts the picture first. */
export function feature(c: {
  eyebrow?: string;
  heading: string;
  body: string[];
  picture: PictureRef;
  aspect?: string;
  flip?: boolean;
  link?: Button;
  ground?: ColourRef;
}): Part {
  return {
    kind: 'text',
    root: section(
      { spacing: 'compact', width: 'wide', ...(c.ground ? { background: c.ground } : {}) },
      [
        row(
          { gap: '3xl', align: 'center', ...(c.flip ? { reverse: true } : {}) },
          [
            stack({ gap: 'md', grow: 5 }, [
              text(SLOTS.eyebrow, c.eyebrow, 'small', ACCENT),
              heading(c.heading, 'h2', 22),
              ...c.body.map((p) => text(SLOTS.body, p, 'body', { ...MUTED, measure: 58 })),
              link(c.link),
            ]),
            image(c.picture, { grow: 6, aspect: c.aspect ?? '3/2' }),
          ],
          undefined,
          { tablet: { gap: 'xl' } },
        ),
      ],
    ),
  };
}

/** Cards of words alone. */
export function notes(c: {
  heading?: string;
  items: { title: string; text: string; tag?: string }[];
  columns?: number;
}): Part {
  return {
    kind: 'features',
    root: section({ spacing: 'compact', width: 'wide', gap: 'lg' }, [
      c.heading ? heading(c.heading, 'h2', 30) : null,
      grid(
        c.columns ?? 3,
        { gap: 'md', equalHeight: true },
        c.items.map((i) =>
          stack(
            { gap: 'xs', ...surfaceCard },
            [
              text(SLOTS.itemMeta, i.tag, 'small', ACCENT),
              text(SLOTS.itemTitle, i.title, 'h3'),
              text(SLOTS.itemText, i.text, 'body', MUTED),
            ],
            SLOTS.item,
          ),
        ),
        SLOTS.items,
      ),
    ]),
  };
}

export type Block =
  | { h: string }
  | { p: string }
  | { picture: PictureRef; aspect?: string; caption?: string; width?: number };

const writing = (blocks: Block[]) =>
  blocks.flatMap((b) => {
    if ('h' in b) return [heading(b.h, 'h2', 30)];
    if ('p' in b) return [text(SLOTS.body, b.p, 'body', { measure: 68 })];
    return [
      image(b.picture, {
        aspect: b.aspect ?? '16/10',
        ...(b.width ? { imageWidth: b.width } : {}),
      }),
      text(SLOTS.note, b.caption, 'small', MUTED),
    ];
  });

/** A piece of writing in one readable column, then where to go next. */
export function article(blocks: Block[], next?: Button[]): Part {
  return {
    kind: 'text',
    root: section({ spacing: 'compact', width: 'narrow', gap: 'lg' }, [
      ...writing(blocks),
      next?.length ? divider() : null,
      next?.length
        ? stack(
            { gap: 'xs' },
            next.map((n) => link(n)),
          )
        : null,
    ]),
  };
}

/** A page of docs: every page's link down the left, the page's words beside them. */
export function docsPage(c: {
  pages: Button[];
  current: string;
  blocks: Block[];
  title: string;
  lead: string;
}): Part {
  return {
    kind: 'text',
    root: section({ spacing: 'compact', width: 'wide' }, [
      row(
        { gap: '3xl', align: 'start' },
        [
          stack(
            { gap: 'sm', grow: 2, ...surfaceCard },
            [
              text('Docs', 'Guides', 'small', MUTED),
              ...c.pages.map((p) =>
                link(
                  p,
                  {
                    variant: 'ghost',
                    textStyle: 'body',
                    ...(p.text === c.current ? ACCENT : {}),
                  },
                  'Docs Page',
                ),
              ),
            ],
            'Docs Menu',
          ),
          stack({ gap: 'lg', grow: 6 }, [
            heading(c.title, 'h1', 24),
            text(SLOTS.body, c.lead, 'lead', { ...MUTED, measure: 60 }),
            ...writing(c.blocks),
          ]),
        ],
        undefined,
        { tablet: { direction: 'column', gap: 'xl', align: 'stretch' } },
      ),
    ]),
  };
}

/** Plans side by side. */
export function plans(
  items: {
    name: string;
    price: string;
    per: string;
    line: string;
    points: string[];
    button: Button;
    strong?: true;
  }[],
): Part {
  return {
    kind: 'pricing',
    root: section({ spacing: 'compact', width: 'wide' }, [
      grid(
        3,
        { gap: 'md', equalHeight: true },
        items.map((p) =>
          stack(
            {
              gap: 'md',
              ...surfaceCard,
              padding: 'xl',
              ...(p.strong ? { border: { token: 'accent' } as const } : {}),
            },
            [
              text(SLOTS.itemTitle, p.name, 'h3'),
              row(
                { gap: 'xs', align: 'baseline' },
                [
                  text(SLOTS.itemMeta, p.price, 'h1', { nowrap: true }),
                  text('Per', p.per, 'small', MUTED),
                ],
                undefined,
                { phone: { direction: 'row' } },
              ),
              text(SLOTS.itemText, p.line, 'small', MUTED),
              divider(),
              ...p.points.map((pt) => text(SLOTS.itemPoint, pt, 'small')),
              button(p.button, p.strong ? 'primary' : 'secondary', {}, SLOTS.itemButton),
            ],
            SLOTS.item,
          ),
        ),
        SLOTS.items,
        { tablet: { columns: 1 } },
      ),
    ]),
  };
}

/** What an order, sign-up or contact button opens on an example site: no form, and it says why. */
export function exampleNotice(c: {
  eyebrow: string;
  heading: string;
  body: string[];
  back: Button;
}): Part {
  return {
    kind: 'hero',
    root: section({ spacing: 'normal', width: 'normal' }, [
      stack(
        { gap: 'lg', ...surfaceCard, padding: '3xl' },
        [
          text(SLOTS.eyebrow, c.eyebrow, 'small', ACCENT),
          heading(c.heading, 'h1', 22),
          ...c.body.map((p, i) =>
            text(SLOTS.body, p, i ? 'body' : 'lead', { ...MUTED, measure: 60 }),
          ),
          buttons([
            button({ text: 'Start Your Own Site', link: START_YOUR_OWN }),
            button(c.back, 'secondary'),
          ]),
        ],
        undefined,
        { phone: { padding: 'lg' } },
      ),
    ]),
  };
}

const slug = (route: string) => route.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'home';

/** Ids given in page order, so the same words always build the same bytes. */
function withFixedIds(
  sections: SiteSection[],
  pageIds: ReadonlyMap<string, string>,
): SiteSection[] {
  let next = 0;
  const pageLink = (l: SiteLink): SiteLink => {
    if (l.kind !== 'url' || !l.url.startsWith('/')) return l;
    const pageId = pageIds.get(l.url);
    if (!pageId) throw new Error(`No example page at ${l.url}`);
    return { kind: 'page', pageId };
  };
  const walk = (n: SiteNode): SiteNode => ({
    ...n,
    id: `n${(next++).toString(36)}`,
    props: n.props.link ? { ...n.props, link: pageLink(n.props.link) } : n.props,
    ...(n.children ? { children: n.children.map(walk) } : {}),
  });
  return sections.map((s, i) => ({ ...s, id: `s${i.toString(36)}`, root: walk(s.root) }));
}

/** The whole site: its header, every page and its footer, which says it is an example on every page. */
export function exampleSite(c: {
  name: string;
  description: string;
  theme: SiteTheme;
  cta: Button;
  footer: { line: string; columns: ItemContent[] };
  pages: ExamplePage[];
}): Site {
  const pageIds = new Map(c.pages.map((p) => [p.route, `p-${slug(p.route)}`]));
  const sections: SiteSection[] = [
    {
      ...buildSection('header.classic', { brand: c.name, buttons: [c.cta] }, { sample: false }),
      pageId: SITE_HEADER,
    },
    ...c.pages.flatMap((p) =>
      p.parts.map((part) => ({
        id: '',
        pageId: pageIds.get(p.route)!,
        kind: part.kind,
        root: part.root,
      })),
    ),
    {
      ...buildSection(
        'footer.columns',
        {
          brand: c.name,
          body: c.footer.line,
          note: `© 2026 ${c.name}. An example site made with livesites: the people, places and prices on it are made up.`,
          items: [
            ...c.footer.columns,
            {
              title: 'This is an example',
              points: ['Start your own site', 'See more templates'],
              pointLinks: [
                START_YOUR_OWN,
                { kind: 'url', url: 'https://www.livesites.app/templates' },
              ],
            },
          ],
        },
        { sample: false },
      ),
      pageId: SITE_FOOTER,
    },
  ];
  return {
    v: 1,
    settings: { name: c.name, description: c.description, language: 'en-GB' },
    theme: c.theme,
    pages: c.pages.map((p) => ({
      id: pageIds.get(p.route)!,
      route: p.route,
      title: p.title,
      // An example is never a search result (marketing-site.md "Example sites").
      seo: { description: p.description, noIndex: true },
      ...(p.nav ? {} : { nav: false as const }),
    })),
    sections: withFixedIds(sections, pageIds),
  };
}

/** A footer column of links to the site's own pages. */
export const linksColumn = (title: string, items: [string, string][]): ItemContent => ({
  title,
  points: items.map(([words]) => words),
  pointLinks: items.map(([, route]) => to(route)),
});
