// Layouts drawn over a background picture or video (docs/specs/030-site/section-library.md "Over a picture"; Thomas,
// 2026-12-29: "have a few of each templates for categories that use image backgrounds too where it looks good"). Each
// builds its background from the section's picture (else a built-in one) under a Text overlay the words follow
// (render-backdrop.ts), so it reads in light and dark; a card of the page's colour on one keeps the theme's own ink.
import type { SiteNode } from '@livesites/design/site';
import { backdropProps } from '../section-backdrop';
import {
  SLOTS,
  button,
  buttons,
  divider,
  grid,
  icon,
  image,
  intro,
  row,
  section,
  stack,
  text,
} from '../section-kit';
import type { ItemContent, SectionContent } from '../section-content';
import type { SectionVariant } from '../section-variant';
import { featureWords } from './features-words';
import { detail, form } from './contact';

const items = (c: SectionContent) => c.items ?? [];
const centred = { textAlign: 'center' } as const;
const eyebrow = (c: SectionContent, props = {}) =>
  text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' }, ...props });
const twoButtons = (c: SectionContent, props = {}) =>
  buttons([button(c.buttons?.[0]), button(c.buttons?.[1], 'secondary')], props);

// Who said it: a small round portrait beside the name and role.
const byline = (item: ItemContent, justify: 'start' | 'center' = 'start') =>
  row(
    { gap: 'md', align: 'center', justify },
    [
      item.image
        ? image(item.image, { imageWidth: 48, aspect: '1/1', radius: 'pill' }, SLOTS.itemImage)
        : null,
      stack({ gap: 'none' }, [
        text(SLOTS.itemTitle, item.title, 'body'),
        text(SLOTS.itemMeta, item.meta, 'small', { color: { token: 'muted' } }),
      ]),
    ],
    undefined,
    { phone: { direction: 'row' } },
  );

const HERO: SectionVariant[] = [
  {
    id: 'hero.photo',
    kind: 'hero',
    label: 'Full Bleed Photo',
    blurb: 'The headline and buttons centred over a full photo.',
    goodFor: 'A place or a mood: a strong photo that can sit behind words.',
    backdrop: true,
    build: (c) =>
      section(
        {
          spacing: 'roomy',
          width: 'wide',
          tall: true,
          align: 'center',
          ...backdropProps(c.image, 'arches', { bgOverlayOpacity: 65 }),
        },
        [
          stack({ gap: 'lg', align: 'center' }, [
            eyebrow(c, centred),
            text(SLOTS.heading, c.heading, 'display', { ...centred, measure: 16 }),
            text(SLOTS.body, c.body, 'lead', {
              color: { token: 'muted' },
              ...centred,
              measure: 50,
            }),
            twoButtons(c, { justify: 'center' }),
          ]),
        ],
      ),
  },
  {
    id: 'hero.video',
    kind: 'hero',
    label: 'Video Hero',
    blurb: 'A tall band over a looping video, its picture first.',
    goodFor: 'Showing a place in motion, with a short looping film.',
    backdrop: true,
    build: (c) =>
      section(
        {
          spacing: 'roomy',
          width: 'wide',
          tall: true,
          ...backdropProps(c.image, 'waves', { bgMedia: 'video', bgOverlayOpacity: 65 }),
        },
        [
          stack({ gap: 'lg' }, [
            eyebrow(c),
            text(SLOTS.heading, c.heading, 'display', { measure: 14 }),
            row(
              { gap: '2xl', align: 'end', justify: 'between' },
              [
                text(SLOTS.body, c.body, 'lead', {
                  color: { token: 'muted' },
                  measure: 44,
                  grow: 1,
                }),
                twoButtons(c),
              ],
              undefined,
              { tablet: { direction: 'column', align: 'start', gap: 'xl' } },
            ),
          ]),
        ],
      ),
  },
  {
    id: 'hero.photo-card',
    kind: 'hero',
    label: 'Photo Card',
    blurb: 'A full photo, the words on a card at its left.',
    goodFor: 'A busy photo, as the words sit on their own card.',
    backdrop: true,
    build: (c) =>
      section(
        {
          spacing: 'roomy',
          width: 'wide',
          tall: true,
          ...backdropProps(c.image, 'peaks', { bgOverlayOpacity: 20 }),
        },
        [
          row({ gap: 'none', align: 'center' }, [
            stack(
              {
                gap: 'lg',
                grow: 5,
                padding: '3xl',
                radius: 'theme',
                background: { token: 'background' },
              },
              [
                eyebrow(c),
                text(SLOTS.heading, c.heading, 'h1', { measure: 14 }),
                text(SLOTS.body, c.body, 'lead', { color: { token: 'muted' }, measure: 40 }),
                twoButtons(c),
              ],
              'Card',
              { tablet: { padding: '2xl' }, phone: { padding: 'xl' } },
            ),
            // The photo's open side: from Tablet the card takes the width.
            stack({ grow: 4 }, [], 'Open Side', { tablet: { hidden: true } }),
          ]),
        ],
      ),
  },
];

const TEXT: SectionVariant[] = [
  {
    id: 'text.photo',
    kind: 'text',
    label: 'Over a Picture',
    blurb: 'A short run of words centred on a tinted picture.',
    goodFor: 'A short thought between longer sections, set over a photo.',
    backdrop: true,
    build: (c) =>
      section(
        {
          spacing: 'roomy',
          width: 'narrow',
          align: 'center',
          gap: 'lg',
          ...backdropProps(c.image, 'sun', { bgOverlayOpacity: 65 }),
        },
        [
          eyebrow(c, centred),
          text(SLOTS.heading, c.heading, 'h2', { ...centred, measure: 22 }),
          text(SLOTS.body, c.body, 'lead', { ...centred, measure: 52 }),
          twoButtons(c, { justify: 'center' }),
        ],
      ),
  },
];

const FEATURES: SectionVariant[] = [
  {
    id: 'features.photo',
    kind: 'features',
    label: 'Over a Picture',
    blurb: 'The points on outlined tiles over a picture.',
    goodFor: 'A few short points where a photo sets the scene.',
    backdrop: true,
    build: (c) => {
      const n = items(c).length;
      return section(
        {
          gap: '3xl',
          width: 'wide',
          // Waves: open at the top behind the intro. Grid's hard tiles sat behind the heading and the outlined tiles,
          // and one's edge cut through the eyebrow's first letter.
          ...backdropProps(c.image, 'waves', { bgOverlayOpacity: 65 }),
        },
        [
          intro(c, { measure: 20 }),
          grid(
            n === 3 || n >= 5 ? 3 : Math.max(1, Math.min(4, n)),
            { gap: 'lg', equalHeight: true },
            items(c).map((item) =>
              stack(
                { gap: 'md', padding: 'xl', radius: 'theme', border: { token: 'muted' } },
                [
                  icon(item.icon, {
                    background: { token: 'surface' },
                    padding: 'sm',
                    radius: 'theme',
                  }),
                  featureWords(c, item, {
                    group: { gap: 'xs' },
                    title: { style: 'h3' },
                    text: { style: 'body', props: { color: { token: 'muted' } } },
                    narrow: n === 4 ? 'always' : 'tablet',
                  }),
                ],
                SLOTS.item,
                { phone: { padding: 'lg' } },
              ),
            ),
            SLOTS.items,
          ),
        ],
      );
    },
  },
];

const TESTIMONIALS: SectionVariant[] = [
  {
    id: 'testimonials.photo',
    kind: 'testimonials',
    label: 'Quote over Photo',
    blurb: 'One quote large and centred over a photo.',
    goodFor: 'One strong quote, with a photo of the place or person.',
    backdrop: true,
    build: (c) => {
      const item = items(c)[0];
      return section(
        {
          spacing: 'roomy',
          align: 'center',
          gap: 'xl',
          ...backdropProps(c.image, 'arches', { bgOverlayOpacity: 65 }),
        },
        [
          eyebrow(c, centred),
          item
            ? stack(
                { gap: 'xl', align: 'center' },
                [
                  icon('quote', { color: { token: 'accent' } }),
                  text(SLOTS.itemText, item.text, 'h2', { ...centred, measure: 28 }),
                  byline(item, 'center'),
                ],
                SLOTS.item,
              )
            : text(SLOTS.heading, c.heading, 'h2', { ...centred, measure: 24 }),
        ],
      );
    },
  },
  {
    id: 'testimonials.photo-cards',
    kind: 'testimonials',
    label: 'Cards over Photo',
    blurb: 'The quotes on cards over a photo.',
    goodFor: 'Two or three short quotes over a photo.',
    backdrop: true,
    build: (c) =>
      section(
        {
          gap: '2xl',
          width: 'wide',
          ...backdropProps(c.image, 'waves', { bgOverlayOpacity: 65 }),
        },
        [
          intro(c, { align: 'center', measure: 20 }),
          grid(
            Math.max(1, Math.min(3, items(c).length)),
            { gap: 'lg', equalHeight: true, phoneLayout: 'swipe' },
            items(c).map((item) =>
              stack(
                {
                  gap: '2xl',
                  justify: 'between',
                  padding: 'xl',
                  radius: 'theme',
                  background: { token: 'background' },
                },
                [text(SLOTS.itemText, item.text, 'lead'), byline(item)],
                SLOTS.item,
              ),
            ),
            SLOTS.items,
          ),
        ],
      ),
  },
];

const CONTACT: SectionVariant[] = [
  {
    id: 'contact.photo',
    kind: 'contact',
    label: 'Form over Photo',
    blurb: 'The details over a photo, the form on a card.',
    goodFor: 'A contact form for a place people visit.',
    backdrop: true,
    build: (c) =>
      section(
        {
          spacing: 'roomy',
          width: 'wide',
          ...backdropProps(c.image, 'leaf', { bgOverlayOpacity: 65 }),
        },
        [
          row(
            { gap: '4xl', align: 'center' },
            [
              stack({ gap: '2xl', grow: 1 }, [
                intro(c, { measure: 16 }),
                items(c).length
                  ? stack(
                      { gap: 'lg' },
                      items(c).map((item) => detail(item)),
                      SLOTS.items,
                    )
                  : null,
              ]),
              form(
                c,
                {
                  grow: 1,
                  padding: '2xl',
                  radius: 'theme',
                  background: { token: 'background' },
                },
                true,
                { phone: { padding: 'lg' } },
              ),
            ],
            undefined,
            { tablet: { direction: 'column', align: 'stretch', gap: '2xl' } },
          ),
          text(SLOTS.note, c.note, 'small', { color: { token: 'muted' } }),
        ],
      ),
  },
];

const CTA: SectionVariant[] = [
  {
    id: 'cta.photo',
    kind: 'cta',
    label: 'Photo Band',
    blurb: 'The ask and buttons centred over a photo.',
    goodFor: 'A closing ask over a photo that sells it.',
    backdrop: true,
    build: (c) =>
      section(
        {
          spacing: 'roomy',
          width: 'wide',
          align: 'center',
          gap: 'xl',
          ...backdropProps(c.image, 'sun', { bgOverlayOpacity: 65 }),
        },
        [
          eyebrow(c, centred),
          text(SLOTS.heading, c.heading, 'h1', { ...centred, measure: 20 }),
          text(SLOTS.body, c.body, 'lead', { color: { token: 'muted' }, ...centred, measure: 48 }),
          twoButtons(c, { justify: 'center' }),
        ],
      ),
  },
  {
    id: 'cta.photo-panel',
    kind: 'cta',
    label: 'Photo Panel',
    blurb: 'A rounded panel with its own photo behind the ask.',
    goodFor: 'A closing ask with a photo, between plain sections.',
    backdrop: true,
    build: (c): SiteNode =>
      section({ spacing: 'normal', width: 'wide' }, [
        row(
          {
            gap: '2xl',
            align: 'end',
            justify: 'between',
            padding: '4xl',
            radius: 'theme',
            ...backdropProps(c.image, 'arches', { bgOverlayOpacity: 65 }),
          },
          [
            stack({ gap: 'md', grow: 1 }, [
              eyebrow(c),
              text(SLOTS.heading, c.heading, 'h2', { measure: 18 }),
              text(SLOTS.body, c.body, 'lead', { color: { token: 'muted' }, measure: 44 }),
            ]),
            twoButtons(c),
          ],
          'Panel',
          {
            tablet: { direction: 'column', align: 'start', padding: '3xl' },
            phone: { padding: 'xl' },
          },
        ),
      ]),
  },
];

const STATS: SectionVariant[] = [
  {
    id: 'stats.photo',
    kind: 'stats',
    label: 'Over a Picture',
    blurb: 'Big numbers in a row over a tinted picture.',
    goodFor: 'Three or four figures about a place or a team.',
    backdrop: true,
    build: (c) =>
      section(
        {
          spacing: 'roomy',
          width: 'wide',
          gap: '3xl',
          ...backdropProps(c.image, 'peaks', { bgOverlayOpacity: 65 }),
        },
        [
          intro(c, { measure: 20 }),
          grid(
            Math.min(4, Math.max(1, items(c).length)),
            { gap: 'xl', phoneLayout: 'two-up' },
            items(c).map((item) =>
              stack(
                { gap: 'sm' },
                [
                  divider(),
                  text(SLOTS.itemTitle, item.title, 'h1'),
                  text(SLOTS.itemText, item.text, 'body', {
                    color: { token: 'muted' },
                    measure: 24,
                  }),
                ],
                SLOTS.item,
              ),
            ),
            SLOTS.items,
            { tablet: { gap: '2xl' }, phone: { gap: 'lg' } },
          ),
        ],
      ),
  },
];

/** Every layout over a picture, by kind; the library lists each after its kind's others. */
export const BACKDROP_VARIANTS: readonly SectionVariant[] = [
  ...HERO,
  ...FEATURES,
  ...TEXT,
  ...TESTIMONIALS,
  ...CONTACT,
  ...CTA,
  ...STATS,
];
