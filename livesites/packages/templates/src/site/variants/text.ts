// Text sections (docs/specs/030-site/section-library.md "Variants"): a story, an introduction, a few paragraphs.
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

export const TEXT_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'text.prose',
    kind: 'text',
    label: 'Prose',
    blurb: 'A heading and paragraphs, one column.',
    goodFor: 'A few paragraphs to read: a story, a policy or a job.',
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
    goodFor: 'A heading with a paragraph or two beside it.',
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
    goodFor: 'An introduction with a tall photo, such as an about.',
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
    goodFor: 'One line from a longer story, pulled out.',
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
  {
    id: 'text.statement',
    kind: 'text',
    label: 'Statement',
    blurb: 'A small heading beside the words set large.',
    goodFor: 'A belief or a promise in two or three sentences.',
    build: (c) =>
      section({ spacing: 'roomy', width: 'wide' }, [
        row(
          { gap: '4xl', align: 'start' },
          [
            stack({ gap: 'sm', grow: 1 }, [
              text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
              text(SLOTS.heading, c.heading, 'body', { color: { token: 'muted' }, measure: 30 }),
            ]),
            stack({ gap: '2xl', grow: 3 }, [
              text(SLOTS.body, c.body, 'h3', { measure: 46 }),
              row(
                { gap: 'xl', align: 'center' },
                [
                  image(c.image, { imageWidth: 64, aspect: '1/1', radius: 'pill' }),
                  buttons([button(c.buttons?.[0], 'secondary'), button(c.buttons?.[1], 'ghost')]),
                ],
                undefined,
                { phone: { direction: 'row', gap: 'md' } },
              ),
            ]),
          ],
          undefined,
          { tablet: { direction: 'column', gap: 'xl' } },
        ),
      ]),
  },
  {
    id: 'text.letter',
    kind: 'text',
    label: 'Letter',
    blurb: 'The words on a sheet laid on a tinted band.',
    goodFor: 'A note from a person, signed with a photo.',
    build: (c) =>
      section({ spacing: 'roomy', width: 'normal', background: { token: 'surface' } }, [
        stack(
          {
            gap: 'xl',
            padding: '4xl',
            background: { token: 'background' },
            radius: 'theme',
          },
          [
            stack({ gap: 'md' }, [
              text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
              text(SLOTS.heading, c.heading, 'h2', { measure: 24 }),
            ]),
            divider(),
            text(SLOTS.body, c.body, 'lead', { measure: 60 }),
            // Signed off: the portrait small and round beside the button.
            row(
              { gap: 'lg', align: 'center' },
              [
                image(c.image, { imageWidth: 56, aspect: '1/1', radius: 'pill' }),
                buttons([button(c.buttons?.[0], 'secondary'), button(c.buttons?.[1], 'ghost')]),
              ],
              undefined,
              { phone: { direction: 'row', gap: 'md' } },
            ),
          ],
          undefined,
          { tablet: { padding: '3xl' }, phone: { padding: 'xl' } },
        ),
      ]),
  },
];
