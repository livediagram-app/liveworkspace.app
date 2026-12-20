// Call to action sections (docs/specs/030-site/section-library.md "Call to Action"): one clear next step.
import { SLOTS, button, buttons, image, row, section, stack, text } from '../section-kit';
import type { SectionVariant } from '../section-variant';

export const CTA_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'cta.band',
    kind: 'cta',
    label: 'Accent Band',
    blurb: 'One line and a button on an accent band.',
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
];
