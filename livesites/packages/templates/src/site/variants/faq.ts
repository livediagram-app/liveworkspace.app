// FAQ sections (docs/specs/030-site/section-library.md "FAQ"): the questions people ask before they get in touch.
import {
  SLOTS,
  button,
  buttons,
  divider,
  grid,
  intro,
  node,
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
    goodFor: 'A handful of questions with a line of introduction.',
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
    goodFor: 'Many short questions and answers.',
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
    goodFor: 'Longer answers, read one after another.',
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
  {
    id: 'faq.numbered',
    kind: 'faq',
    label: 'Numbered',
    blurb: 'Each question numbered large on its own ruled line.',
    goodFor: 'A few questions in an order that matters.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide', gap: '3xl' }, [
        row({ gap: '2xl', align: 'end', justify: 'between' }, [
          intro(c, { measure: 18 }),
          buttons([button(c.buttons?.[0], 'secondary')]),
        ]),
        stack(
          { gap: 'xl' },
          [
            ...items(c).flatMap((item, i) => [
              divider(),
              row(
                { gap: '2xl', align: 'start' },
                [
                  stack({ gap: 'none', grow: 1 }, [
                    text('Number', String(i + 1).padStart(2, '0'), 'h2', {
                      color: { token: 'accent' },
                    }),
                  ]),
                  stack({ gap: 'sm', grow: 5 }, [
                    text(SLOTS.itemTitle, item.title, 'h3', { measure: 40 }),
                    text(SLOTS.itemText, item.text, 'body', {
                      color: { token: 'muted' },
                      measure: 64,
                    }),
                  ]),
                ],
                SLOTS.item,
                { phone: { direction: 'row', gap: 'md' } },
              ),
            ]),
            divider(),
          ],
          SLOTS.items,
        ),
      ]),
  },
  {
    id: 'faq.tiles',
    kind: 'faq',
    label: 'Tiles',
    blurb: 'Questions in tiles three across, each with a mark.',
    goodFor: 'Three to six very short answers.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide', gap: '2xl' }, [
        intro(c, { align: 'center', measure: 20 }),
        grid(
          items(c).length % 3 === 0 || items(c).length > 4 ? 3 : 2,
          { gap: 'lg' },
          items(c).map((item) =>
            stack(
              { gap: 'lg', padding: '2xl', background: { token: 'surface' }, radius: 'theme' },
              [
                node('icon', undefined, {
                  icon: 'message',
                  padding: 'sm',
                  radius: 'pill',
                  background: { token: 'background' },
                }),
                stack({ gap: 'xs' }, [
                  text(SLOTS.itemTitle, item.title, 'h3'),
                  text(SLOTS.itemText, item.text, 'body', { color: { token: 'muted' } }),
                ]),
              ],
              SLOTS.item,
              { tablet: { padding: 'xl' }, phone: { padding: 'lg' } },
            ),
          ),
          SLOTS.items,
        ),
        buttons([button(c.buttons?.[0], 'secondary')], { justify: 'center' }),
      ]),
  },
  {
    id: 'faq.panel',
    kind: 'faq',
    label: 'Accent Panel',
    blurb: 'The intro on an accent panel, the answers beside it.',
    goodFor: 'A few questions on a page that needs colour.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide' }, [
        row(
          { gap: '3xl', align: 'stretch' },
          [
            stack(
              {
                gap: 'xl',
                grow: 2,
                padding: '3xl',
                justify: 'between',
                background: { token: 'accent' },
                color: { token: 'accent-ink' },
                radius: 'theme',
              },
              [
                stack({ gap: 'md' }, [
                  text(SLOTS.eyebrow, c.eyebrow, 'eyebrow'),
                  text(SLOTS.heading, c.heading, 'h2', { measure: 14 }),
                  text(SLOTS.body, c.body, 'body', { measure: 40 }),
                ]),
                buttons([
                  button(c.buttons?.[0], 'primary', {
                    background: { token: 'accent-ink' },
                    color: { token: 'accent' },
                  }),
                ]),
              ],
              undefined,
              { tablet: { padding: '2xl' }, phone: { padding: 'xl' } },
            ),
            stack(
              { gap: '2xl', grow: 3, justify: 'center' },
              items(c).map((item) =>
                stack(
                  { gap: 'xs' },
                  [
                    text(SLOTS.itemTitle, item.title, 'h3', { measure: 40 }),
                    text(SLOTS.itemText, item.text, 'body', {
                      color: { token: 'muted' },
                      measure: 60,
                    }),
                  ],
                  SLOTS.item,
                ),
              ),
              SLOTS.items,
            ),
          ],
          undefined,
          { tablet: { direction: 'column', gap: '2xl' } },
        ),
      ]),
  },
];
