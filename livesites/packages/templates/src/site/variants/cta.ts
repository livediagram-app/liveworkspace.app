// Call to action sections (docs/specs/030-site/section-library.md "Call to Action"): one clear next step.
import {
  SLOTS,
  button,
  buttons,
  divider,
  image,
  node,
  row,
  section,
  stack,
  text,
} from '../section-kit';
import type { SectionVariant } from '../section-variant';

export const CTA_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'cta.band',
    kind: 'cta',
    label: 'Accent Band',
    blurb: 'One line and a button on an accent band.',
    goodFor: 'One short ask between two sections.',
    build: (c) =>
      section(
        {
          spacing: 'normal',
          width: 'wide',
          background: { token: 'accent' },
          color: { token: 'accent-ink' },
        },
        [
          row(
            { gap: '3xl', align: 'end', justify: 'between' },
            [
              stack({ gap: 'md', grow: 1 }, [
                text(SLOTS.eyebrow, c.eyebrow, 'eyebrow'),
                text(SLOTS.heading, c.heading, 'h2', { measure: 22 }),
                text(SLOTS.body, c.body, 'lead', { measure: 48 }),
              ]),
              // On the accent the main button turns over: ink ground, accent words.
              buttons([
                button(c.buttons?.[0], 'primary', {
                  background: { token: 'accent-ink' },
                  color: { token: 'accent' },
                }),
                button(c.buttons?.[1], 'secondary'),
              ]),
            ],
            undefined,
            { tablet: { direction: 'column', align: 'start', gap: 'xl' } },
          ),
        ],
      ),
  },
  {
    id: 'cta.centred',
    kind: 'cta',
    label: 'Centred',
    blurb: 'A heading and buttons, centred and quiet.',
    goodFor: 'A quiet closing ask with one or two buttons.',
    build: (c) =>
      section({ spacing: 'roomy', align: 'center', gap: 'xl' }, [
        text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', {
          color: { token: 'accent' },
          textAlign: 'center',
        }),
        text(SLOTS.heading, c.heading, 'h1', { textAlign: 'center', measure: 20 }),
        text(SLOTS.body, c.body, 'lead', {
          color: { token: 'muted' },
          textAlign: 'center',
          measure: 48,
        }),
        buttons([button(c.buttons?.[0]), button(c.buttons?.[1], 'secondary')], {
          justify: 'center',
        }),
      ]),
  },
  {
    id: 'cta.split',
    kind: 'cta',
    label: 'With Image',
    blurb: 'The ask beside a picture.',
    goodFor: 'A closing ask that needs a picture.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide' }, [
        row({ gap: 'none', align: 'stretch', background: { token: 'surface' }, radius: 'theme' }, [
          image(c.image ?? { art: 'sun' }, { grow: 1, aspect: '4/3', radius: 'none' }),
          stack(
            { gap: 'lg', grow: 1, padding: '3xl', justify: 'center' },
            [
              text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
              text(SLOTS.heading, c.heading, 'h2', { measure: 16 }),
              text(SLOTS.body, c.body, 'body', { color: { token: 'muted' }, measure: 44 }),
              buttons([button(c.buttons?.[0]), button(c.buttons?.[1], 'ghost')]),
            ],
            undefined,
            { tablet: { padding: '2xl' }, phone: { padding: 'xl' } },
          ),
        ]),
      ]),
  },
  {
    id: 'cta.type',
    kind: 'cta',
    label: 'Big Type',
    blurb: 'The ask set very large, a rule, then the buttons.',
    goodFor: 'A very short ask that can carry the page on its own.',
    build: (c) =>
      section({ spacing: 'roomy', width: 'wide', gap: '2xl' }, [
        text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
        text(SLOTS.heading, c.heading, 'display', { measure: 18 }, { phone: { textStyle: 'h1' } }),
        divider(),
        row(
          { gap: '3xl', align: 'center', justify: 'between' },
          [
            text(SLOTS.body, c.body, 'lead', { color: { token: 'muted' }, measure: 44, grow: 1 }),
            buttons([button(c.buttons?.[0]), button(c.buttons?.[1], 'secondary')]),
          ],
          undefined,
          { tablet: { direction: 'column', align: 'start', gap: 'xl' } },
        ),
      ]),
  },
  {
    id: 'cta.card',
    kind: 'cta',
    label: 'Inset Card',
    blurb: 'A dark card held in the page, centred.',
    goodFor: 'A closing ask that stands out on a light page.',
    build: (c) =>
      section({ spacing: 'normal', width: 'normal' }, [
        stack(
          {
            gap: 'xl',
            align: 'center',
            padding: '4xl',
            background: { token: 'text' },
            color: { token: 'background' },
            radius: 'theme',
          },
          [
            text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', {
              color: { token: 'accent' },
              textAlign: 'center',
            }),
            text(SLOTS.heading, c.heading, 'h1', { textAlign: 'center', measure: 18 }),
            text(SLOTS.body, c.body, 'lead', { textAlign: 'center', measure: 44 }),
            buttons([button(c.buttons?.[0]), button(c.buttons?.[1], 'ghost')], {
              justify: 'center',
            }),
          ],
          undefined,
          { tablet: { padding: '3xl' }, phone: { padding: 'xl' } },
        ),
      ]),
  },
  {
    id: 'cta.bar',
    kind: 'cta',
    label: 'Slim Bar',
    blurb: 'A short line and a button in one slim tinted strip.',
    goodFor: 'A small reminder part way down a page.',
    build: (c) =>
      section({ spacing: 'compact', width: 'wide' }, [
        row(
          {
            gap: 'xl',
            align: 'center',
            padding: 'xl',
            background: { token: 'surface' },
            radius: 'theme',
          },
          [
            node('icon', undefined, {
              icon: 'sparkles',
              padding: 'sm',
              radius: 'pill',
              background: { token: 'accent' },
              color: { token: 'accent-ink' },
            }),
            stack({ gap: '2xs', grow: 1 }, [
              text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
              text(SLOTS.heading, c.heading, 'h3', { measure: 40 }),
              text(SLOTS.body, c.body, 'body', { color: { token: 'muted' }, measure: 60 }),
            ]),
            buttons([button(c.buttons?.[0]), button(c.buttons?.[1], 'ghost')]),
          ],
          undefined,
          { phone: { align: 'start', gap: 'lg', padding: 'lg' } },
        ),
      ]),
  },
];
