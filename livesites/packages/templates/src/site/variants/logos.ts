// Logos sections (docs/specs/030-site/section-library.md "Logos" and "A logo may be a picture"): who the studio works
// with. Each logo is a picture (the person's own, or a built-in mark) named by the company's name, which shows as
// words while it has none.
import type { NodeProps, SiteNode } from '@livesites/design/site';
import { SLOTS, divider, grid, node, row, section, stack, text } from '../section-kit';
import type { SectionVariant } from '../section-variant';
import type { ItemContent, SectionContent } from '../section-content';

/** An item's logo: its picture or mark, drawn as a logo. With neither it draws nothing and its words show. */
const picture = (item: ItemContent): SiteNode => {
  const img = item.image;
  return node('image', SLOTS.itemImage, {
    logo: true,
    ...(img?.src ? { src: img.src } : {}),
    ...(img?.alt ? { alt: img.alt } : {}),
    ...(img?.art ? { art: img.art } : {}),
    ...(img?.mark ? { mark: img.mark } : {}),
  });
};

/** The section's Colours and Logo Height, the content's, else the layout's own height. */
const look = (c: SectionContent, height?: number): NodeProps => ({
  ...(c.logoLook?.tone ? { logoTone: c.logoLook.tone } : {}),
  ...(c.logoLook?.height
    ? { logoHeight: c.logoLook.height }
    : height
      ? { logoHeight: height }
      : {}),
});

// A logo, or its name in the heading face, quiet, so the row reads as marks rather than a list.
const mark = (item: ItemContent, props: { textAlign?: 'center' } = {}) =>
  stack(
    { gap: 'none', align: props.textAlign === 'center' ? 'center' : 'start' },
    [
      picture(item),
      text(SLOTS.itemTitle, item.title, 'h3', { color: { token: 'muted' }, ...props }),
    ],
    SLOTS.item,
  );

const items = (c: SectionContent) => c.items ?? [];

/** A ruled wall's columns: four, or three where that fills every row (six, nine), never more than the logos. */
const wallColumns = (n: number) => Math.max(1, Math.min(n, n % 4 !== 0 && n % 3 === 0 ? 3 : 4));

export const LOGOS_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'logos.row',
    kind: 'logos',
    label: 'Row',
    blurb: 'Logos in one quiet, even row under a line.',
    goodFor: 'A few customers named quietly under a hero.',
    build: (c) =>
      section({ spacing: 'compact', width: 'wide', align: 'center', gap: 'xl', ...look(c) }, [
        text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', {
          color: { token: 'muted' },
          textAlign: 'center',
        }),
        text(SLOTS.heading, c.heading, 'h3', { textAlign: 'center', measure: 32 }),
        // One even line of names: up to six across (never one left alone on a line), three at Tablet, two on a phone.
        grid(
          Math.max(1, Math.min(6, items(c).length)),
          { gap: 'xl', align: 'center', phoneLayout: 'two-up' },
          items(c).map((item) => mark(item, { textAlign: 'center' })),
          SLOTS.items,
          { tablet: { columns: items(c).length === 4 ? 2 : 3, gap: 'lg' }, phone: { gap: 'md' } },
        ),
      ]),
  },
  {
    id: 'logos.grid',
    kind: 'logos',
    label: 'Grid',
    blurb: 'Logos in a grid of tiles.',
    goodFor: 'Many customers or partners of equal weight.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide', gap: '2xl', ...look(c) }, [
        stack({ gap: 'md' }, [
          text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
          text(SLOTS.heading, c.heading, 'h2', { measure: 22 }),
        ]),
        grid(
          3,
          { gap: 'sm' },
          items(c).map((item) =>
            stack(
              {
                gap: 'none',
                padding: '2xl',
                align: 'center',
                justify: 'center',
                background: { token: 'surface' },
                radius: 'theme',
              },
              [
                picture(item),
                text(SLOTS.itemTitle, item.title, 'h3', {
                  color: { token: 'muted' },
                  textAlign: 'center',
                }),
              ],
              SLOTS.item,
              { tablet: { padding: 'xl' }, phone: { padding: 'lg' } },
            ),
          ),
          SLOTS.items,
          { tablet: { columns: 2 } },
        ),
      ]),
  },
  {
    id: 'logos.band',
    kind: 'logos',
    label: 'Band',
    blurb: 'A heading beside the logos, on a tinted band.',
    goodFor: 'Customers with a line on what they have in common.',
    build: (c) =>
      section({ spacing: 'compact', width: 'wide', background: { token: 'surface' }, ...look(c) }, [
        row(
          { gap: '3xl', align: 'center', justify: 'between' },
          [
            stack({ gap: 'xs', grow: 1 }, [
              text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
              text(SLOTS.heading, c.heading, 'h3', { measure: 24 }),
            ]),
            row(
              { gap: 'xl', align: 'center', wrap: true, grow: 3 },
              items(c).map((item) => mark(item)),
              SLOTS.items,
              { phone: { direction: 'row', gap: 'md' } },
            ),
          ],
          undefined,
          { tablet: { direction: 'column', align: 'start', gap: 'lg' } },
        ),
      ]),
  },
  {
    id: 'logos.badges',
    kind: 'logos',
    label: 'Badges',
    blurb: 'Logos in outlined pills, centred.',
    goodFor: 'Names without a picture, such as tools or awards.',
    build: (c) =>
      // Smaller logos, so a pill stays a pill.
      section({ spacing: 'normal', width: 'wide', align: 'center', gap: 'xl', ...look(c, 24) }, [
        text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', {
          color: { token: 'accent' },
          textAlign: 'center',
        }),
        text(SLOTS.heading, c.heading, 'h2', { textAlign: 'center', measure: 26 }),
        row(
          { gap: 'sm', align: 'center', justify: 'center', wrap: true },
          items(c).map((item) =>
            stack(
              {
                gap: 'none',
                padding: 'md',
                align: 'center',
                border: { token: 'muted' },
                radius: 'pill',
              },
              [picture(item), text(SLOTS.itemTitle, item.title, 'lead', { nowrap: true })],
              SLOTS.item,
              { phone: { padding: 'sm' } },
            ),
          ),
          SLOTS.items,
          { phone: { direction: 'row', gap: 'xs' } },
        ),
      ]),
  },
  {
    id: 'logos.list',
    kind: 'logos',
    label: 'Ruled List',
    blurb: 'A heading beside the logos in two ruled columns.',
    goodFor: 'Partners with longer names.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide', ...look(c) }, [
        row(
          { gap: '4xl', align: 'start' },
          [
            stack({ gap: 'md', grow: 2 }, [
              text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
              text(SLOTS.heading, c.heading, 'h2', { measure: 18 }),
            ]),
            grid(
              2,
              { gap: 'lg', grow: 3, phoneLayout: 'two-up' },
              items(c).map((item) =>
                stack(
                  { gap: 'md' },
                  [
                    divider(),
                    picture(item),
                    text(SLOTS.itemTitle, item.title, 'h3', {}, { phone: { textStyle: 'lead' } }),
                  ],
                  SLOTS.item,
                ),
              ),
              SLOTS.items,
              { phone: { gap: 'md' } },
            ),
          ],
          undefined,
          { tablet: { direction: 'column', gap: 'xl' } },
        ),
      ]),
  },
  {
    id: 'logos.wall',
    kind: 'logos',
    label: 'Big Names',
    blurb: 'The logos set large in a centred run.',
    goodFor: 'A few well known logos to show off.',
    build: (c) => {
      const list = items(c);
      // Large logos, as large as the names beside them.
      return section(
        { spacing: 'roomy', width: 'wide', align: 'center', gap: '2xl', ...look(c, 48) },
        [
          text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', {
            color: { token: 'accent' },
            textAlign: 'center',
          }),
          text(SLOTS.heading, c.heading, 'h3', { textAlign: 'center', measure: 32 }),
          row(
            { gap: '2xl', align: 'center', justify: 'center', wrap: true },
            // Every other name a shade quieter, so the run reads as names, not one sentence. A long name in a big type
            // scale wraps at its space rather than running off the page.
            list.map((item, i) =>
              stack(
                { gap: 'none' },
                [
                  picture(item),
                  text(
                    SLOTS.itemTitle,
                    item.title,
                    'h1',
                    i % 2 ? { color: { token: 'muted' } } : {},
                    { tablet: { textStyle: 'h2' }, phone: { textStyle: 'h3' } },
                  ),
                ],
                SLOTS.item,
              ),
            ),
            SLOTS.items,
            { tablet: { gap: 'lg' }, phone: { direction: 'row', gap: 'md' } },
          ),
        ],
      );
    },
  },
  {
    id: 'logos.tiles',
    kind: 'logos',
    label: 'Ruled Wall',
    blurb: 'Logos in a wall of tiles, ruled between.',
    goodFor: 'Many logos in a tidy block.',
    build: (c) => {
      const list = items(c);
      const columns = wallColumns(list.length);
      return section({ spacing: 'normal', width: 'wide', gap: '2xl', ...look(c) }, [
        stack({ gap: 'md', align: 'center' }, [
          text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', {
            color: { token: 'accent' },
            textAlign: 'center',
          }),
          text(SLOTS.heading, c.heading, 'h2', { textAlign: 'center', measure: 26 }),
        ]),
        // Hairlines in the rule colour between and round the tiles; each tile as tall as its row's tallest.
        grid(
          columns,
          { gap: 'none', ruled: true, phoneLayout: 'two-up' },
          list.map((item) =>
            stack(
              { gap: 'none', padding: '2xl', align: 'center', justify: 'center' },
              [
                picture(item),
                text(SLOTS.itemTitle, item.title, 'h3', {
                  color: { token: 'muted' },
                  textAlign: 'center',
                }),
              ],
              SLOTS.item,
              { tablet: { padding: 'xl' }, phone: { padding: 'lg' } },
            ),
          ),
          SLOTS.items,
          { tablet: { columns: columns === 4 ? 2 : 3 } },
        ),
      ]);
    },
  },
  {
    id: 'logos.marquee',
    kind: 'logos',
    label: 'Marquee',
    blurb: 'Logos gliding past in one endless row.',
    goodFor: 'More logos than fit in one row.',
    build: (c) =>
      section({ spacing: 'compact', width: 'wider', align: 'center', gap: 'xl', ...look(c) }, [
        text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', {
          color: { token: 'muted' },
          textAlign: 'center',
        }),
        text(SLOTS.heading, c.heading, 'h3', { textAlign: 'center', measure: 32 }),
        // One row that scrolls without end and pauses under the pointer; still and wrapped where motion is not
        // wanted. It stays a row on a phone.
        row(
          { gap: '3xl', align: 'center', marquee: true },
          items(c).map((item) => mark(item, { textAlign: 'center' })),
          SLOTS.items,
          { tablet: { gap: '2xl' }, phone: { direction: 'row', gap: 'xl' } },
        ),
      ]),
  },
];
