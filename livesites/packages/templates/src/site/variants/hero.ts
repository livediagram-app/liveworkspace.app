// Hero sections (docs/specs/030-site/section-library.md "Hero"): the first thing a page says.
import { SLOTS, button, buttons, divider, image, row, section, stack, text } from '../section-kit';
import type { SectionVariant } from '../section-variant';

export const HERO_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'hero.split',
    kind: 'hero',
    label: 'Split',
    blurb: 'The headline beside a tall picture.',
    goodFor: 'Most home pages: a headline, a line, buttons and a picture.',
    build: (c) =>
      section({ spacing: 'roomy', width: 'wide' }, [
        row({ gap: '3xl', align: 'center' }, [
          stack({ gap: 'lg', grow: 1 }, [
            text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
            text(SLOTS.heading, c.heading, 'display', { measure: 14 }),
            text(SLOTS.body, c.body, 'lead', { color: { token: 'muted' }, measure: 46 }),
            buttons([button(c.buttons?.[0]), button(c.buttons?.[1], 'secondary')], {
              padding: 'none',
            }),
          ]),
          image(c.image, { grow: 1, aspect: '4/5' }, SLOTS.image, { phone: { aspect: '4/3' } }),
        ]),
      ]),
  },
  {
    id: 'hero.centred',
    kind: 'hero',
    label: 'Centred',
    blurb: 'A centred headline, words and buttons.',
    goodFor: 'A product or an event with a wide picture or none.',
    build: (c) =>
      section({ spacing: 'roomy', align: 'center' }, [
        stack({ gap: 'lg', align: 'center' }, [
          text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', {
            color: { token: 'accent' },
            textAlign: 'center',
          }),
          text(SLOTS.heading, c.heading, 'display', { textAlign: 'center', measure: 16 }),
          text(SLOTS.body, c.body, 'lead', {
            color: { token: 'muted' },
            textAlign: 'center',
            measure: 52,
          }),
          buttons([button(c.buttons?.[0]), button(c.buttons?.[1], 'secondary')], {
            justify: 'center',
          }),
        ]),
        image(c.image, { aspect: '21/9' }, SLOTS.image, { phone: { aspect: '4/3' } }),
      ]),
  },
  {
    id: 'hero.statement',
    kind: 'hero',
    label: 'Statement',
    blurb: 'One big statement, nothing else.',
    goodFor: 'One bold sentence that says it all, on a contrasting band.',
    build: (c) =>
      section(
        {
          spacing: 'roomy',
          width: 'wide',
          background: { token: 'text' },
          color: { token: 'background' },
        },
        [
          text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
          text(SLOTS.heading, c.heading, 'display', { measure: 18 }),
          row({ gap: '2xl', align: 'end', justify: 'between' }, [
            text(SLOTS.body, c.body, 'lead', { measure: 44, grow: 1 }),
            buttons([button(c.buttons?.[0]), button(c.buttons?.[1], 'ghost')]),
          ]),
          image(c.image, { aspect: '21/9' }, SLOTS.image, { phone: { aspect: '1/1' } }),
        ],
      ),
  },
  {
    id: 'hero.panel',
    kind: 'hero',
    label: 'Panel',
    blurb: 'Words on a tinted panel beside a square picture.',
    goodFor: 'A calm start to an inner page.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide' }, [
        row(
          { gap: 'none', align: 'stretch', background: { token: 'surface' }, radius: 'theme' },
          [
            stack(
              { gap: 'lg', grow: 1, padding: '3xl', justify: 'center' },
              [
                text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
                text(SLOTS.heading, c.heading, 'h1', { measure: 16 }),
                text(SLOTS.body, c.body, 'body', { color: { token: 'muted' }, measure: 44 }),
                buttons([button(c.buttons?.[0]), button(c.buttons?.[1], 'ghost')]),
              ],
              undefined,
              { phone: { padding: 'xl' } },
            ),
            image(c.image, { grow: 1, aspect: '1/1', radius: 'none' }, SLOTS.image, {
              phone: { aspect: '4/3' },
            }),
          ],
          undefined,
        ),
      ]),
  },
  {
    id: 'hero.editorial',
    kind: 'hero',
    label: 'Editorial',
    blurb: 'A headline across the page, a rule, words and a picture.',
    goodFor: 'A magazine, a studio or a story with a long headline.',
    build: (c) =>
      section({ spacing: 'roomy', width: 'wide', gap: '3xl' }, [
        stack({ gap: 'lg' }, [
          text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
          text(SLOTS.heading, c.heading, 'display', { measure: 22 }),
        ]),
        divider(),
        row(
          { gap: '4xl', align: 'start' },
          [
            stack({ gap: 'xl', grow: 2 }, [
              text(SLOTS.body, c.body, 'lead', { color: { token: 'muted' }, measure: 40 }),
              buttons([button(c.buttons?.[0]), button(c.buttons?.[1], 'ghost')]),
            ]),
            image(c.image, { grow: 3, aspect: '16/10' }, SLOTS.image, {
              phone: { aspect: '4/3' },
            }),
          ],
          undefined,
          { tablet: { gap: '2xl' } },
        ),
      ]),
  },
  {
    id: 'hero.cover',
    kind: 'hero',
    label: 'Cover',
    blurb: 'A wide picture first, the headline under it.',
    goodFor: 'A wide photo worth seeing before the words.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide', gap: '2xl' }, [
        image(c.image, { aspect: '21/9' }, SLOTS.image, {
          tablet: { aspect: '16/9' },
          phone: { aspect: '4/5' },
        }),
        row(
          { gap: '3xl', align: 'end', justify: 'between' },
          [
            stack({ gap: 'md', grow: 3 }, [
              text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
              text(SLOTS.heading, c.heading, 'display', { measure: 16 }),
            ]),
            stack({ gap: 'lg', grow: 2 }, [
              text(SLOTS.body, c.body, 'lead', { color: { token: 'muted' }, measure: 40 }),
              buttons([button(c.buttons?.[0]), button(c.buttons?.[1], 'secondary')]),
            ]),
          ],
          undefined,
          { tablet: { direction: 'column', align: 'start', gap: 'xl' } },
        ),
      ]),
  },
];
