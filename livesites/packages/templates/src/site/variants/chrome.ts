// The site-wide header and footer (docs/specs/030-site/section-library.md "Header and Footer"): one of each per site,
// drawn on every page. The header's navigation is the site's pages (a `nav` node); on a phone it folds into a menu.
import { SLOTS, button, grid, link, node, row, section, stack, text } from '../section-kit';
import type { SectionVariant } from '../section-variant';
import type { SectionContent } from '../section-content';
import { columnLines } from '../footer-links';

const home = { kind: 'url' as const, url: '/' };
// The site's name, linking home, with its logo (when it has one) left of it in the same link (section-library.md
// "A header's logo sits left of its name").
const brand = (c: SectionContent, style: 'h3' | 'display' = 'h3', oneLine = false) =>
  link(
    { text: c.brand || 'Your Site', link: home },
    {
      variant: 'ghost',
      textStyle: style,
      ...(oneLine ? { nowrap: true } : {}),
      ...(c.logo?.src ? { src: c.logo.src } : {}),
    },
    SLOTS.brand,
  );
const nav = () => node('nav', 'Navigation', {});

// The Classic and Bar headers' one row: the brand, then the navigation and a button. The navigation folds into its
// menu from Tablet (it shares a row: site-model.md "Responsive with no work"), and the button is hidden at Phone,
// where the brand needs the row and the button's page is in the menu (section-library.md "Headers fit every
// breakpoint"). On a phone the menu stays beside the brand, never stacked under it.
const barButton = (c: SectionContent) => {
  const b = button(c.buttons?.[0], 'primary');
  return b && { ...b, overrides: { phone: { hidden: true } } };
};
const pillButton = (c: SectionContent) => {
  const b = barButton(c);
  return b && { ...b, props: { ...b.props, radius: 'pill' as const } };
};
const brandBar = (c: SectionContent) =>
  row(
    { gap: 'lg', align: 'center', justify: 'between', padding: 'none' },
    [
      brand(c),
      row({ gap: 'xl', align: 'center' }, [nav(), barButton(c)], 'Actions', {
        tablet: { gap: 'md' },
        phone: { direction: 'row', gap: 'sm' },
      }),
    ],
    'Bar',
    { phone: { direction: 'row', padding: 'none' } },
  );

export const HEADER_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'header.classic',
    kind: 'header',
    label: 'Classic',
    blurb: 'Brand, links and a button in one row.',
    goodFor: 'Most sites: a name, a few pages and one button.',
    build: (c) => section({ spacing: 'tight', width: 'wide' }, [brandBar(c)]),
  },
  {
    id: 'header.centred',
    kind: 'header',
    label: 'Centred',
    blurb: 'The brand centred, its links underneath.',
    goodFor: 'A small site with a strong name and few pages.',
    build: (c) =>
      section({ spacing: 'tight', width: 'wide' }, [
        stack({ gap: 'md', align: 'center', padding: 'none' }, [brand(c, 'h3'), nav()], 'Bar', {
          phone: { direction: 'row', justify: 'between', padding: 'none' },
        }),
      ]),
  },
  {
    id: 'header.bar',
    kind: 'header',
    label: 'Bar',
    blurb: 'A slim bar: brand, links and a button, tighter.',
    goodFor: 'A compact site or an app, where the bar should stand out.',
    build: (c) =>
      section(
        {
          spacing: 'tight',
          // Wide, not full: the band's colour still runs edge to edge, but the brand and the button keep the page's gutter.
          width: 'wide',
          background: { token: 'text' },
          color: { token: 'background' },
        },
        [brandBar(c)],
      ),
  },
  {
    id: 'header.split',
    kind: 'header',
    label: 'Centred Links',
    blurb: 'The brand at the left, links centred, a button right.',
    goodFor: 'A site with a few pages and one clear action.',
    // The brand and the button take equal shares, so the links sit at the page's true centre. From Tablet the links
    // fold into their menu at the right, and the button (whose page is in the menu) steps out: the brand needs the row.
    build: (c) =>
      section({ spacing: 'tight', width: 'wide' }, [
        row(
          { gap: 'lg', align: 'center', justify: 'between', padding: 'none' },
          [
            // From Tablet the brand takes the row and the menu only what it needs.
            row({ gap: 'none', align: 'center', grow: 2 }, [brand(c, 'h3', true)], 'Start', {
              tablet: { grow: 6 },
              phone: { direction: 'row' },
            }),
            row({ gap: 'none', align: 'center', justify: 'center', grow: 3 }, [nav()], 'Links', {
              tablet: { justify: 'end', grow: 1 },
              phone: { direction: 'row' },
            }),
            row(
              { gap: 'none', align: 'center', justify: 'end', grow: 2 },
              [barButton(c)],
              'Actions',
              {
                tablet: { hidden: true },
              },
            ),
          ],
          'Bar',
          { phone: { direction: 'row', padding: 'none' } },
        ),
      ]),
  },
  {
    id: 'header.pill',
    kind: 'header',
    label: 'Floating Pill',
    blurb: 'Brand, links and a button on a rounded floating bar.',
    goodFor: 'A modern product or studio site.',
    build: (c) =>
      section({ spacing: 'tight', width: 'wide' }, [
        row(
          {
            gap: 'lg',
            align: 'center',
            justify: 'between',
            padding: 'sm',
            background: { token: 'surface' },
            radius: 'pill',
          },
          [
            // Inset from the bar's rounded end, so the brand clears its curve.
            stack({ gap: 'none', padding: 'xs' }, [brand(c)], 'Start'),
            // The button is a pill too, inset as the brand is, so it follows the bar's rounded end rather than
            // butting a square corner into its curve (Thomas, 2026-12-29: "start free button looks broken"). A phone
            // hides the button, so the inset goes there and the brand keeps the room to stay on one line.
            row({ gap: 'xl', align: 'center', padding: 'xs' }, [nav(), pillButton(c)], 'Actions', {
              tablet: { gap: 'md' },
              phone: { direction: 'row', gap: 'sm', padding: 'none' },
            }),
          ],
          'Bar',
          { phone: { direction: 'row', padding: 'xs' } },
        ),
      ]),
  },
  {
    id: 'header.stacked',
    kind: 'header',
    label: 'Two Rows',
    blurb: 'The brand and a button over a full row of links.',
    goodFor: 'A site with many pages to list.',
    // The links have a line of their own, so they stay out of the menu until a phone, where the bar folds back into
    // one row: the brand, then the menu.
    build: (c) => {
      const b = button(c.buttons?.[0], 'secondary');
      return section({ spacing: 'tight', width: 'wide' }, [
        stack(
          { gap: 'md', padding: 'none' },
          [
            row(
              { gap: 'lg', align: 'center', justify: 'between' },
              [brand(c), b && { ...b, overrides: { phone: { hidden: true } } }],
              'Top',
              { phone: { direction: 'row' } },
            ),
            node('divider', undefined, {}, { overrides: { phone: { hidden: true } } }),
            nav(),
          ],
          'Bar',
          { phone: { direction: 'row', justify: 'between', align: 'center' } },
        ),
      ]);
    },
  },
];

// Footer columns: a title over its lines, each a link of its own (section-library.md "A footer column's lines are
// links"), plain words where it goes nowhere. The column carries the lines' colour, its title its own. On a dark band
// they take the band's own colour.
const columns = (c: SectionContent, onDark = false, centre = false) =>
  (c.items ?? []).map((item) =>
    stack(
      {
        gap: 'xs',
        ...(onDark ? {} : { color: { token: 'muted' } }),
        ...(centre ? { align: 'center' } : {}),
      },
      [
        text(SLOTS.itemTitle, item.title, 'eyebrow', {
          ...(onDark ? {} : { color: { token: 'text' } }),
          ...(centre ? { textAlign: 'center' } : {}),
        }),
        ...columnLines(item).map((l) =>
          link(
            l,
            { variant: 'ghost', textStyle: 'small', ...(centre ? { textAlign: 'center' } : {}) },
            SLOTS.itemPoint,
          ),
        ),
      ],
      SLOTS.item,
    ),
  );

export const FOOTER_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'footer.simple',
    kind: 'footer',
    label: 'Simple',
    blurb: 'Brand, a line and the small print, in one band.',
    goodFor: 'A small site: a name, small print and a few links.',
    build: (c) =>
      section({ spacing: 'compact', width: 'wide', border: undefined }, [
        node('divider', undefined, {}),
        row({ gap: 'xl', align: 'start', justify: 'between', wrap: true }, [
          stack({ gap: 'xs' }, [
            brand(c),
            text(SLOTS.note, c.note, 'small', { color: { token: 'muted' } }),
          ]),
          row({ gap: '2xl', wrap: true }, columns(c), SLOTS.items),
        ]),
      ]),
  },
  {
    id: 'footer.columns',
    kind: 'footer',
    label: 'Columns',
    blurb: 'Brand and a line beside columns of links.',
    goodFor: 'A site with several groups of links.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide', background: { token: 'surface' } }, [
        grid(
          4,
          { gap: 'xl' },
          [
            stack({ gap: 'sm' }, [
              brand(c),
              text(SLOTS.body, c.body, 'small', { color: { token: 'muted' }, measure: 36 }),
            ]),
            ...columns(c),
          ],
          SLOTS.items,
          { phone: { columns: 1 } },
        ),
        text(SLOTS.note, c.note, 'small', { color: { token: 'muted' } }),
      ]),
  },
  {
    id: 'footer.big',
    kind: 'footer',
    label: 'Big Name',
    blurb: 'The name set large under its links, on a contrasting band.',
    goodFor: 'A bold end to the page, with the name as its picture.',
    build: (c) =>
      section(
        {
          spacing: 'normal',
          width: 'wide',
          background: { token: 'text' },
          color: { token: 'background' },
        },
        [
          row({ gap: '2xl', justify: 'between', wrap: true }, columns(c, true), SLOTS.items),
          brand(c, 'display'),
          text(SLOTS.note, c.note, 'small'),
        ],
      ),
  },
  {
    id: 'footer.centred',
    kind: 'footer',
    label: 'Centred',
    blurb: 'Everything centred: brand, a line, links, small print.',
    goodFor: 'A quiet, small site with a few links.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide', align: 'center', gap: '2xl' }, [
        stack({ gap: 'sm', align: 'center' }, [
          brand(c),
          text(SLOTS.body, c.body, 'small', {
            color: { token: 'muted' },
            textAlign: 'center',
            measure: 48,
          }),
        ]),
        row({ gap: '3xl', justify: 'center', wrap: true }, columns(c, false, true), SLOTS.items, {
          phone: { direction: 'column', gap: 'lg', align: 'center' },
        }),
        node('divider', undefined, {}),
        text(SLOTS.note, c.note, 'small', { color: { token: 'muted' }, textAlign: 'center' }),
      ]),
  },
  {
    id: 'footer.statement',
    kind: 'footer',
    label: 'Statement',
    blurb: 'A line set large beside the columns, the name below.',
    goodFor: 'Ending on one line that sums up the business.',
    build: (c) =>
      section({ spacing: 'roomy', width: 'wide', gap: '3xl' }, [
        row(
          { gap: '4xl', align: 'start' },
          [
            stack({ gap: 'none', grow: 1 }, [text(SLOTS.body, c.body, 'h2', { measure: 24 })]),
            grid(
              Math.max(1, Math.min(3, c.items?.length ?? 0)),
              { gap: 'xl', grow: 1, phoneLayout: 'two-up' },
              columns(c),
              SLOTS.items,
              { tablet: { columns: 3 } },
            ),
          ],
          undefined,
          { tablet: { direction: 'column', gap: '2xl' } },
        ),
        node('divider', undefined, {}),
        row(
          { gap: 'xl', align: 'center', justify: 'between', wrap: true },
          [brand(c), text(SLOTS.note, c.note, 'small', { color: { token: 'muted' } })],
          undefined,
          { phone: { align: 'start', gap: 'sm' } },
        ),
      ]),
  },
  {
    id: 'footer.card',
    kind: 'footer',
    label: 'Accent Card',
    blurb: 'The footer on an accent card inset from the edges.',
    goodFor: 'A colourful end to a page of plain sections.',
    build: (c) =>
      section({ spacing: 'compact', width: 'wide' }, [
        stack(
          {
            gap: '2xl',
            padding: '3xl',
            background: { token: 'accent' },
            color: { token: 'accent-ink' },
            radius: 'theme',
          },
          [
            row(
              { gap: '3xl', align: 'start', justify: 'between' },
              [
                stack({ gap: 'sm', grow: 1 }, [
                  brand(c),
                  text(SLOTS.body, c.body, 'small', { measure: 36 }),
                ]),
                // The columns share the row with the brand and wrap, however many there are.
                row({ gap: '2xl', wrap: true, grow: 2 }, columns(c, true), SLOTS.items, {
                  phone: { direction: 'column', gap: 'lg' },
                }),
              ],
              undefined,
              { tablet: { direction: 'column', gap: 'xl' } },
            ),
            node('divider', undefined, {}),
            text(SLOTS.note, c.note, 'small'),
          ],
          undefined,
          { tablet: { padding: '2xl' }, phone: { padding: 'xl' } },
        ),
      ]),
  },
];
