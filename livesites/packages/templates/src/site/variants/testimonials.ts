// Testimonials sections (docs/specs/030-site/section-library.md "Variants"): what clients say, in their words.
import type { SiteNode } from '@livesites/design/site';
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

// Who said it, small: a fixed-size round portrait beside the name and role. `ink` drops the muted role for a card's
// own ink (the accent card).
const byline = (item: ItemContent, size = 48, ink = false) =>
  row(
    { gap: 'md', align: 'center' },
    [
      item.image
        ? image(item.image, { imageWidth: size, aspect: '1/1', radius: 'pill' }, SLOTS.itemImage)
        : null,
      stack({ gap: 'none', grow: 1 }, [
        text(SLOTS.itemTitle, item.title, 'body'),
        text(SLOTS.itemMeta, item.meta, 'small', ink ? {} : { color: { token: 'muted' } }),
      ]),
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
    goodFor: 'Three quotes of about the same length.',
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
    goodFor: 'One quote worth a section of its own.',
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
    blurb: 'Quotes side by side, each under a rule.',
    goodFor: 'Two or three longer quotes.',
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
  {
    id: 'testimonials.spotlight',
    kind: 'testimonials',
    label: 'Spotlight',
    blurb: 'The first quote on an accent card, the rest beside it.',
    goodFor: 'One best quote with a few more to back it.',
    build: (c) => {
      const [lead, ...rest] = c.items ?? [];
      return section({ gap: '2xl', width: 'wide' }, [
        intro(c, { measure: 20 }),
        row(
          { gap: 'lg', align: 'stretch' },
          [
            lead
              ? stack(
                  {
                    gap: '2xl',
                    grow: 3,
                    justify: 'between',
                    padding: '3xl',
                    background: { token: 'accent' },
                    color: { token: 'accent-ink' },
                    radius: 'theme',
                  },
                  [
                    stack({ gap: 'lg' }, [
                      node('icon', undefined, { icon: 'quote', color: { token: 'accent-ink' } }),
                      text(
                        SLOTS.itemText,
                        lead.text,
                        'h2',
                        { measure: 26 },
                        { tablet: { textStyle: 'h3' } },
                      ),
                    ]),
                    // On the accent the name and role take the card's ink.
                    byline(lead, 56, true),
                  ],
                  SLOTS.item,
                  { tablet: { padding: '2xl' }, phone: { padding: 'xl' } },
                )
              : null,
            rest.length
              ? stack(
                  { gap: 'lg', grow: 2 },
                  rest.map((item) =>
                    stack(
                      {
                        gap: 'xl',
                        grow: 1,
                        justify: 'between',
                        padding: 'xl',
                        background: { token: 'surface' },
                        radius: 'theme',
                      },
                      [text(SLOTS.itemText, item.text, 'body', { measure: 48 }), byline(item)],
                      SLOTS.item,
                      { tablet: { padding: 'lg' } },
                    ),
                  ),
                )
              : null,
          ],
          SLOTS.items,
          { tablet: { direction: 'column' } },
        ),
      ]);
    },
  },
  {
    id: 'testimonials.centred',
    kind: 'testimonials',
    label: 'Centred',
    blurb: 'One quote centred, its portrait and name below.',
    goodFor: 'One short quote between two sections.',
    build: (c) => {
      const item = c.items?.[0];
      return section({ spacing: 'roomy', width: 'normal', align: 'center', gap: '2xl' }, [
        stack({ gap: 'xs', align: 'center' }, [
          text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', {
            color: { token: 'accent' },
            textAlign: 'center',
          }),
          text(SLOTS.heading, c.heading, 'body', {
            color: { token: 'muted' },
            textAlign: 'center',
          }),
        ]),
        item
          ? stack(
              { gap: '2xl', align: 'center' },
              [
                node('icon', undefined, { icon: 'quote' }),
                text(
                  SLOTS.itemText,
                  item.text,
                  'h1',
                  { textAlign: 'center', measure: 28 },
                  {
                    tablet: { textStyle: 'h2' },
                  },
                ),
                stack({ gap: 'md', align: 'center' }, [
                  item.image
                    ? image(
                        item.image,
                        { imageWidth: 72, aspect: '1/1', radius: 'pill' },
                        SLOTS.itemImage,
                      )
                    : null,
                  stack({ gap: '2xs', align: 'center' }, [
                    text(SLOTS.itemTitle, item.title, 'h3', { textAlign: 'center' }),
                    text(SLOTS.itemMeta, item.meta, 'small', {
                      color: { token: 'muted' },
                      textAlign: 'center',
                    }),
                  ]),
                ]),
              ],
              SLOTS.item,
            )
          : null,
      ]);
    },
  },
  {
    id: 'testimonials.rows',
    kind: 'testimonials',
    label: 'Rows',
    blurb: 'Each quote on a ruled line, its author to the left.',
    goodFor: 'Several quotes to read down the page.',
    build: (c) =>
      section({ gap: '3xl', width: 'wide' }, [
        intro(c, { measure: 20 }),
        stack(
          { gap: '2xl' },
          [
            ...(c.items ?? []).flatMap((item) => [
              divider(),
              row(
                { gap: '3xl', align: 'start' },
                [
                  stack({ gap: 'none', grow: 2 }, [byline(item, 56)]),
                  stack({ gap: 'none', grow: 5 }, [
                    text(SLOTS.itemText, item.text, 'h3', { measure: 46 }),
                  ]),
                ],
                SLOTS.item,
                { tablet: { gap: 'xl' }, phone: { gap: 'lg' } },
              ),
            ]),
            divider(),
          ],
          SLOTS.items,
        ),
      ]),
  },
];
