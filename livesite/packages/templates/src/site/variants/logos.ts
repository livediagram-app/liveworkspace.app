// Logos sections (docs/specs/030-site/section-library.md "Logos"): who the studio works with, names set as wordmarks.
import { SLOTS, grid, row, section, stack, text } from '../section-kit';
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
    blurb: 'Names in one quiet row under a line.',
    build: (c) =>
      section({ spacing: 'compact', width: 'wide', align: 'center', gap: 'xl' }, [
        text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', {
          color: { token: 'muted' },
          textAlign: 'center',
        }),
        text(SLOTS.heading, c.heading, 'h3', { textAlign: 'center', measure: 32 }),
        row(
          { gap: '2xl', align: 'center', justify: 'center', wrap: true },
          items(c).map((item) => mark(item, { textAlign: 'center' })),
          SLOTS.items,
          { tablet: { gap: 'xl' }, phone: { direction: 'row', gap: 'lg' } },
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
];
