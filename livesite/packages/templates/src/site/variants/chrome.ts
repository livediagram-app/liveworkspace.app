// The site-wide header and footer (docs/specs/030-site/section-library.md "Header and Footer"): one of each per site,
// drawn on every page. The header's navigation is the site's pages (a `nav` node); on a phone it folds into a menu.
import { SLOTS, button, grid, link, node, row, section, stack, text } from '../section-kit';
import type { SectionVariant } from '../section-variant';
import type { SectionContent } from '../section-content';

const home = { kind: 'url' as const, url: '/' };
const brand = (c: SectionContent, style: 'h3' | 'display' = 'h3') =>
  link(
    { text: c.brand || 'Your Site', link: home },
    { variant: 'ghost', textStyle: style },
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
    build: (c) => section({ spacing: 'tight', width: 'wide' }, [brandBar(c)]),
  },
  {
    id: 'header.centred',
    kind: 'header',
    label: 'Centred',
    blurb: 'The brand centred, its links underneath.',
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
];

// Footer columns: a title over lines. On a dark band they take the band's own colour.
const columns = (c: SectionContent, onDark = false) =>
  (c.items ?? []).map((item) =>
    stack(
      { gap: 'xs' },
      [
        text(SLOTS.itemTitle, item.title, 'eyebrow', onDark ? {} : { color: { token: 'text' } }),
        text(SLOTS.itemText, item.text, 'small', onDark ? {} : { color: { token: 'muted' } }),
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
    blurb: 'The name set large under its links, on a dark band.',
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
];
