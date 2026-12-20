// Testimonials sections (docs/specs/030-site/section-library.md "Variants"): what clients say, in their words.
import type { SiteNode } from '@livesite/design/site';
import {
  SLOTS,
  divider,
  grid,
  image,
  intro,
  node,
  row,
  section,
  stack,
  text,
} from '../section-kit';
import type { ItemContent } from '../section-content';
import type { SectionVariant } from '../section-variant';

const mark = () => node('icon', undefined, { icon: 'quote' });

// Who said it: a small round portrait beside the name and role. The portrait's share of the row keeps it small.
const person = (item: ItemContent, share = 3, shareOverrides?: SiteNode['overrides']) =>
  row(
    { gap: 'md', align: 'center' },
    [
      item.image
        ? image(
            item.image,
            { grow: 1, aspect: '1/1', radius: 'pill', background: { token: 'background' } },
            SLOTS.itemImage,
          )
        : null,
      stack(
        { gap: 'none', grow: share },
        [
          text(SLOTS.itemTitle, item.title, 'body'),
          text(SLOTS.itemMeta, item.meta, 'small', { color: { token: 'muted' } }),
        ],
        undefined,
        shareOverrides,
      ),
    ],
    undefined,
    { phone: { direction: 'row' } },
  );

export const TESTIMONIALS_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'testimonials.cards',
    kind: 'testimonials',
    label: 'Cards',
    blurb: 'Three quotes in cards, with names and places.',
    build: (c) =>
      section({ gap: '2xl' }, [
        intro(c, { align: 'center', measure: 20 }),
        grid(
          Math.max(1, Math.min(3, c.items?.length ?? 0)),
          { gap: 'lg' },
          (c.items ?? []).map((item) =>
            stack(
              {
                gap: '2xl',
                justify: 'between',
                padding: 'xl',
                background: { token: 'surface' },
                radius: 'theme',
              },
              [
                stack({ gap: 'md' }, [
                  mark(),
                  text(
                    SLOTS.itemText,
                    item.text,
                    'lead',
                    {},
                    { tablet: { textStyle: 'body' }, phone: { textStyle: 'lead' } },
                  ),
                ]),
                person(item),
              ],
              SLOTS.item,
              { tablet: { padding: 'lg' } },
            ),
          ),
          SLOTS.items,
        ),
      ]),
  },
  {
    id: 'testimonials.single',
    kind: 'testimonials',
    label: 'Big Quote',
    blurb: 'One quote set large, with a portrait.',
    build: (c) => {
      const item = c.items?.[0];
      return section({ spacing: 'roomy', width: 'wide' }, [
        stack({ gap: 'xs' }, [
          text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
          text(SLOTS.heading, c.heading, item ? 'h3' : 'h2', { measure: 30 }),
        ]),
        item
          ? row(
              { gap: '4xl', align: 'center' },
              [
                image(item.image, { grow: 2, aspect: '4/5' }, SLOTS.itemImage, {
                  phone: { aspect: '1/1' },
                }),
                stack({ gap: 'xl', grow: 3 }, [
                  mark(),
                  text(SLOTS.itemText, item.text, 'h2', { measure: 26 }),
                  stack({ gap: '2xs' }, [
                    text(SLOTS.itemTitle, item.title, 'h3'),
                    text(SLOTS.itemMeta, item.meta, 'body', { color: { token: 'muted' } }),
                  ]),
                ]),
              ],
              SLOTS.item,
              { tablet: { gap: '2xl' } },
            )
          : null,
      ]);
    },
  },
  {
    id: 'testimonials.columns',
    kind: 'testimonials',
    label: 'Columns',
    blurb: 'Two quotes side by side, divided by a rule.',
    build: (c) =>
      section({ gap: '3xl', width: 'wide' }, [
        intro(c, { measure: 20 }),
        grid(
          Math.max(1, Math.min(3, c.items?.length ?? 0)),
          { gap: '2xl' },
          (c.items ?? []).map((item) =>
            stack(
              { gap: 'lg', justify: 'between' },
              [
                stack({ gap: 'lg' }, [
                  divider(),
                  text(SLOTS.itemText, item.text, 'h3', { measure: 30 }),
                ]),
                person(item, 4, { tablet: { grow: 12 }, phone: { grow: 4 } }),
              ],
              SLOTS.item,
            ),
          ),
          SLOTS.items,
          { tablet: { columns: 1, gap: 'xl' } },
        ),
      ]),
  },
];
