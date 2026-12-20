// Stats sections (docs/specs/030-site/section-library.md "Stats"): a few numbers that say what the studio has done.
import {
  SLOTS,
  button,
  buttons,
  divider,
  grid,
  intro,
  row,
  section,
  stack,
  text,
} from '../section-kit';
import type { SectionVariant } from '../section-variant';
import type { SectionContent } from '../section-content';

const items = (c: SectionContent) => c.items ?? [];

export const STATS_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'stats.row',
    kind: 'stats',
    label: 'Big Numbers',
    blurb: 'Big numbers in a row, each with a label.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide', gap: '3xl' }, [
        intro(c, { measure: 20 }),
        grid(
          Math.min(4, Math.max(1, items(c).length)),
          { gap: 'xl', phoneLayout: 'two-up' },
          items(c).map((item) =>
            stack(
              { gap: 'sm' },
              [
                divider(),
                text(SLOTS.itemTitle, item.title, 'h1', { color: { token: 'accent' } }),
                text(SLOTS.itemText, item.text, 'body', { color: { token: 'muted' }, measure: 24 }),
              ],
              SLOTS.item,
            ),
          ),
          SLOTS.items,
          { tablet: { gap: '2xl' }, phone: { gap: 'lg' } },
        ),
      ]),
  },
  {
    id: 'stats.cards',
    kind: 'stats',
    label: 'Cards',
    blurb: 'Each number in its own card.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide', gap: '2xl', align: 'center' }, [
        intro(c, { align: 'center', measure: 20 }),
        grid(
          Math.min(4, Math.max(1, items(c).length)),
          { gap: 'md', phoneLayout: 'two-up' },
          items(c).map((item) =>
            stack(
              {
                gap: 'xs',
                padding: 'xl',
                background: { token: 'surface' },
                radius: 'theme',
                justify: 'between',
              },
              [
                text(SLOTS.itemTitle, item.title, 'h1'),
                text(SLOTS.itemText, item.text, 'body', { color: { token: 'muted' } }),
              ],
              SLOTS.item,
              { phone: { padding: 'lg' } },
            ),
          ),
          SLOTS.items,
          { phone: { gap: 'sm' } },
        ),
      ]),
  },
  {
    id: 'stats.split',
    kind: 'stats',
    label: 'With Intro',
    blurb: 'An intro beside the numbers.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide' }, [
        row(
          { gap: '4xl', align: 'center' },
          [
            stack({ gap: 'xl', grow: 1 }, [
              intro(c, { measure: 14 }),
              buttons([button(c.buttons?.[0], 'secondary')]),
            ]),
            grid(
              2,
              { gap: '2xl', grow: 1, phoneLayout: 'two-up' },
              items(c).map((item) =>
                stack(
                  { gap: 'xs' },
                  [
                    divider(),
                    text(SLOTS.itemTitle, item.title, 'h1', { color: { token: 'accent' } }),
                    text(SLOTS.itemText, item.text, 'body', { color: { token: 'muted' } }),
                  ],
                  SLOTS.item,
                ),
              ),
              SLOTS.items,
              { phone: { gap: 'lg' } },
            ),
          ],
          undefined,
          { tablet: { gap: '2xl' } },
        ),
      ]),
  },
];
