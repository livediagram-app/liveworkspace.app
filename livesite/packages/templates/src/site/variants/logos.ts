// Logos sections (docs/specs/030-site/section-library.md "Logos"): who the studio works with, names set as wordmarks.
import { SLOTS, divider, grid, row, section, stack, text } from '../section-kit';
import type { SectionVariant } from '../section-variant';
import type { ItemContent, SectionContent } from '../section-content';

// A name in the heading face, quiet, so the row reads as marks rather than a list.
const mark = (item: ItemContent, props: { textAlign?: 'center' } = {}) =>
  stack(
    { gap: 'none', align: props.textAlign === 'center' ? 'center' : 'start' },
    [text(SLOTS.itemTitle, item.title, 'h3', { color: { token: 'muted' }, ...props })],
    SLOTS.item,
  );

const items = (c: SectionContent) => c.items ?? [];

export const LOGOS_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'logos.row',
    kind: 'logos',
    label: 'Row',
    blurb: 'Names in one quiet, even row under a line.',
    build: (c) =>
      section({ spacing: 'compact', width: 'wide', align: 'center', gap: 'xl' }, [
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
    blurb: 'Names in a grid of tiles.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide', gap: '2xl' }, [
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
    blurb: 'A heading beside the names, on a tinted band.',
    build: (c) =>
      section({ spacing: 'compact', width: 'wide', background: { token: 'surface' } }, [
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
    blurb: 'Names in outlined pills, centred.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide', align: 'center', gap: 'xl' }, [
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
              [text(SLOTS.itemTitle, item.title, 'lead', { nowrap: true })],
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
    blurb: 'A heading beside the names in two ruled columns.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide' }, [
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
    blurb: 'The names set large in a run of words.',
    build: (c) => {
      const list = items(c);
      return section({ spacing: 'roomy', width: 'wide', align: 'center', gap: '2xl' }, [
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
      ]);
    },
  },
];
