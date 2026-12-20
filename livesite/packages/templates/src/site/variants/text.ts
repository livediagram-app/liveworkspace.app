// Text sections (docs/specs/030-site/section-library.md "Variants"): a story, an introduction, a few paragraphs.
import { SLOTS, button, buttons, image, node, row, section, stack, text } from '../section-kit';
import type { SectionVariant } from '../section-variant';

export const TEXT_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'text.prose',
    kind: 'text',
    label: 'Prose',
    blurb: 'A heading and paragraphs, one column.',
    build: (c) =>
      section({ width: 'narrow', gap: '2xl' }, [
        stack({ gap: 'md' }, [
          text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
          text(SLOTS.heading, c.heading, 'h2', { measure: 26 }),
        ]),
        text(SLOTS.body, c.body, 'lead', { measure: 64 }),
        image(c.image, { aspect: '16/9' }),
        buttons([button(c.buttons?.[0], 'secondary'), button(c.buttons?.[1], 'ghost')]),
      ]),
  },
  {
    id: 'text.split',
    kind: 'text',
    label: 'Split',
    blurb: 'The heading on the left, the words beside it.',
    build: (c) =>
      section({ width: 'wide', gap: '3xl' }, [
        row(
          { gap: '4xl', align: 'start' },
          [
            stack({ gap: 'md', grow: 2 }, [
              text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
              text(SLOTS.heading, c.heading, 'h2', { measure: 18 }),
            ]),
            stack({ gap: 'xl', grow: 3 }, [
              text(SLOTS.body, c.body, 'lead', { color: { token: 'muted' }, measure: 60 }),
              buttons([button(c.buttons?.[0]), button(c.buttons?.[1], 'ghost')]),
            ]),
          ],
          undefined,
          { tablet: { direction: 'column', gap: 'xl' } },
        ),
        image(c.image, { aspect: '21/9' }, SLOTS.image, { phone: { aspect: '4/3' } }),
      ]),
  },
  {
    id: 'text.image',
    kind: 'text',
    label: 'With Image',
    blurb: 'Words beside a picture.',
    build: (c) =>
      section({ width: 'wide' }, [
        row(
          { gap: '4xl', align: 'center' },
          [
            image(c.image, { grow: 1, aspect: '4/5' }, SLOTS.image, { phone: { aspect: '4/3' } }),
            stack({ gap: 'lg', grow: 1 }, [
              text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
              text(SLOTS.heading, c.heading, 'h2', { measure: 18 }),
              text(SLOTS.body, c.body, 'body', { color: { token: 'muted' }, measure: 54 }),
              buttons([button(c.buttons?.[0], 'secondary'), button(c.buttons?.[1], 'ghost')]),
            ]),
          ],
          undefined,
          { tablet: { gap: '2xl' } },
        ),
      ]),
  },
  {
    id: 'text.quote',
    kind: 'text',
    label: 'Pull Quote',
    blurb: 'One line pulled out large, with its source.',
    build: (c) =>
      section({ spacing: 'roomy', width: 'wide', background: { token: 'surface' } }, [
        stack({ gap: 'xl', align: 'start' }, [
          stack({ gap: 'md' }, [
            text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
            node('icon', undefined, { icon: 'quote' }),
          ]),
          text(SLOTS.body, c.body, 'h3', { measure: 44 }),
          text(SLOTS.heading, c.heading, 'body', { color: { token: 'muted' }, measure: 60 }),
          buttons([button(c.buttons?.[0], 'ghost')]),
        ]),
      ]),
  },
];
