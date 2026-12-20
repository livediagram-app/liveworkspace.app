// FAQ sections (docs/specs/030-site/section-library.md "FAQ"): the questions people ask before they get in touch.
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

export const FAQ_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'faq.list',
    kind: 'faq',
    label: 'Side Intro',
    blurb: 'An intro on the left, the questions beside it.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide' }, [
        row(
          { gap: '4xl', align: 'start' },
          [
            stack({ gap: 'xl', grow: 2 }, [
              intro(c, { measure: 14 }),
              buttons([button(c.buttons?.[0], 'secondary')]),
            ]),
            // A rule above each question and one under the last, like a printed list.
            stack(
              { gap: 'lg', grow: 3 },
              [
                divider(),
                ...items(c).flatMap((item) => [
                  stack(
                    { gap: 'xs' },
                    [
                      text(SLOTS.itemTitle, item.title, 'h3', { measure: 40 }),
                      text(SLOTS.itemText, item.text, 'body', {
                        color: { token: 'muted' },
                        measure: 62,
                      }),
                    ],
                    SLOTS.item,
                  ),
                  divider(),
                ]),
              ],
              SLOTS.items,
            ),
          ],
          undefined,
          { tablet: { direction: 'column', gap: '2xl' } },
        ),
      ]),
  },
  {
    id: 'faq.grid',
    kind: 'faq',
    label: 'Two Columns',
    blurb: 'Questions and answers in two columns.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide', gap: '3xl' }, [
        row({ gap: '2xl', align: 'end', justify: 'between' }, [
          intro({ eyebrow: c.eyebrow, heading: c.heading }, { measure: 18 }),
          text(SLOTS.body, c.body, 'body', { color: { token: 'muted' }, measure: 40 }),
          buttons([button(c.buttons?.[0], 'secondary')]),
        ]),
        grid(
          2,
          { gap: '2xl' },
          items(c).map((item) =>
            stack(
              { gap: 'sm' },
              [
                divider(),
                text(SLOTS.itemTitle, item.title, 'h3', { measure: 36 }),
                text(SLOTS.itemText, item.text, 'body', { color: { token: 'muted' }, measure: 52 }),
              ],
              SLOTS.item,
            ),
          ),
          SLOTS.items,
        ),
      ]),
  },
  {
    id: 'faq.stacked',
    kind: 'faq',
    label: 'Centred',
    blurb: 'One centred column of questions.',
    build: (c) =>
      section({ spacing: 'normal', width: 'narrow', align: 'center', gap: '2xl' }, [
        intro(c, { align: 'center', measure: 20 }),
        stack(
          { gap: 'sm' },
          items(c).map((item) =>
            stack(
              { gap: 'xs', padding: 'xl', background: { token: 'surface' }, radius: 'theme' },
              [
                text(SLOTS.itemTitle, item.title, 'h3'),
                text(SLOTS.itemText, item.text, 'body', { color: { token: 'muted' } }),
              ],
              SLOTS.item,
              { phone: { padding: 'lg' } },
            ),
          ),
          SLOTS.items,
        ),
        buttons([button(c.buttons?.[0], 'secondary')], { justify: 'center' }),
      ]),
  },
];
