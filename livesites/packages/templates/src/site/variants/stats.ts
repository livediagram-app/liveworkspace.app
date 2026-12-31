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
    goodFor: 'Three or four figures under a heading.',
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
    goodFor: 'Three or four figures that each need a box.',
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
                // Four or more cards a row: Heading 2, so a figure such as 41% stays whole inside its card in the
                // biggest type scales.
                text(SLOTS.itemTitle, item.title, items(c).length >= 4 ? 'h2' : 'h1'),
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
    goodFor: 'Figures that back up a paragraph.',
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
                    text(
                      SLOTS.itemTitle,
                      item.title,
                      'h1',
                      { color: { token: 'accent' } },
                      { tablet: { textStyle: 'h2' } },
                    ),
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
  {
    id: 'stats.band',
    kind: 'stats',
    label: 'Accent Band',
    blurb: 'The numbers large on an accent band.',
    goodFor: 'Three or four big figures as a burst of colour.',
    build: (c) =>
      section(
        {
          spacing: 'normal',
          width: 'wide',
          gap: '2xl',
          background: { token: 'accent' },
          color: { token: 'accent-ink' },
        },
        [
          // The intro in the band's ink: an accent eyebrow would vanish into the accent.
          stack(
            { gap: 'md' },
            [
              text(SLOTS.eyebrow, c.eyebrow, 'eyebrow'),
              text(SLOTS.heading, c.heading, 'h2', { measure: 22 }),
              text(SLOTS.body, c.body, 'lead', { measure: 58 }),
            ],
            'Intro',
          ),
          grid(
            Math.min(4, Math.max(1, items(c).length)),
            { gap: '2xl', phoneLayout: 'two-up' },
            items(c).map((item) =>
              stack(
                { gap: 'xs' },
                [
                  // The display style for up to three; Heading 1 for four or more, so each figure stays whole in its
                  // quarter of the band in the biggest type scales.
                  text(SLOTS.itemTitle, item.title, items(c).length >= 4 ? 'h1' : 'display'),
                  text(SLOTS.itemText, item.text, 'body', { measure: 22 }),
                ],
                SLOTS.item,
              ),
            ),
            SLOTS.items,
            { tablet: { gap: 'xl' }, phone: { gap: 'lg' } },
          ),
        ],
      ),
  },
  {
    id: 'stats.ledger',
    kind: 'stats',
    label: 'Ledger',
    blurb: 'Each number on its own ruled line, label beside.',
    goodFor: 'Figures that need a longer label.',
    build: (c) =>
      section({ spacing: 'normal', width: 'normal', gap: '2xl' }, [
        intro(c, { measure: 20 }),
        stack(
          { gap: 'none' },
          items(c).map((item) =>
            stack(
              { gap: 'md' },
              [
                divider(),
                row(
                  { gap: 'xl', align: 'end', justify: 'between', padding: 'xs' },
                  [
                    text(SLOTS.itemTitle, item.title, 'h1', { color: { token: 'accent' } }),
                    text(SLOTS.itemText, item.text, 'lead', {
                      color: { token: 'muted' },
                      measure: 28,
                      textAlign: 'end',
                    }),
                  ],
                  undefined,
                  { phone: { direction: 'column', align: 'start', gap: 'xs' } },
                ),
              ],
              SLOTS.item,
            ),
          ),
          SLOTS.items,
        ),
      ]),
  },
  {
    id: 'stats.spotlight',
    kind: 'stats',
    label: 'Spotlight',
    blurb: 'One number large on a card, the rest ruled beside it.',
    goodFor: 'One figure that matters more than the rest.',
    // The first number leads on a tall card of its own in the display style, its words at the foot; the rest run down
    // beside it, each on its rule, the number at the left and its words at the right.
    build: (c) => {
      const [lead, ...rest] = items(c);
      return section({ spacing: 'normal', width: 'wide', gap: '2xl' }, [
        intro(c, { measure: 22 }),
        row(
          { gap: '3xl', align: 'stretch' },
          [
            lead
              ? stack(
                  {
                    gap: 'sm',
                    grow: 2,
                    padding: '3xl',
                    background: { token: 'surface' },
                    radius: 'theme',
                    justify: 'end',
                  },
                  [
                    text(SLOTS.itemTitle, lead.title, 'display', { color: { token: 'accent' } }),
                    text(SLOTS.itemText, lead.text, 'lead', { measure: 26 }),
                  ],
                  SLOTS.item,
                  { tablet: { padding: '2xl' }, phone: { padding: 'xl' } },
                )
              : null,
            rest.length
              ? stack({ gap: 'lg', grow: 3, justify: 'center' }, [
                  ...rest.flatMap((item) => [
                    divider(),
                    row(
                      { gap: 'xl', align: 'center', justify: 'between' },
                      [
                        text(SLOTS.itemTitle, item.title, 'h1', { nowrap: true }),
                        text(SLOTS.itemText, item.text, 'body', {
                          color: { token: 'muted' },
                          measure: 28,
                          textAlign: 'end',
                        }),
                      ],
                      SLOTS.item,
                      { phone: { direction: 'row', gap: 'md' } },
                    ),
                  ]),
                  divider(),
                ])
              : null,
          ],
          SLOTS.items,
          { tablet: { direction: 'column', gap: '2xl' } },
        ),
      ]);
    },
  },
];
