// Features sections (docs/specs/030-site/section-library.md "Variants"): what a business does well, item by item.
import type { ArtKind, SiteNode } from '@livesites/design/site';
import {
  SLOTS,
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
import type { ItemContent } from '../section-content';
import type { SectionVariant } from '../section-variant';

// Pictures for items that have none, so a picture-led layout never shows a gap.
const ART: readonly ArtKind[] = ['arches', 'leaf', 'sun', 'grid', 'waves', 'peaks'];
const pictureOf = (item: ItemContent, i: number) => item.image ?? { art: ART[i % ART.length]! };

// An icon on a soft tile, the size of a fingertip.
const tile = (id: string | undefined) =>
  icon(id, { background: { token: 'surface' }, padding: 'sm', radius: 'theme' });

const columnsFor = (n: number) => (n === 3 || n >= 5 ? 3 : Math.max(1, Math.min(4, n)));

export const FEATURES_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'features.grid',
    kind: 'features',
    label: 'Icon Grid',
    blurb: 'Three to six points in a grid, each with an icon.',
    // Four across takes the wide width, so each point's title keeps its line.
    build: (c) =>
      section(
        { gap: '3xl', ...(columnsFor(c.items?.length ?? 0) === 4 ? { width: 'wide' } : {}) },
        [
          intro(c, { measure: 20 }),
          grid(
            columnsFor(c.items?.length ?? 0),
            { gap: '2xl' },
            (c.items ?? []).map((item) =>
              stack(
                { gap: 'md' },
                [
                  tile(item.icon),
                  stack({ gap: 'xs' }, [
                    text(SLOTS.itemTitle, item.title, 'h3'),
                    text(SLOTS.itemText, item.text, 'body', { color: { token: 'muted' } }),
                  ]),
                ],
                SLOTS.item,
              ),
            ),
            SLOTS.items,
          ),
        ],
      ),
  },
  {
    id: 'features.list',
    kind: 'features',
    label: 'Side List',
    blurb: 'An intro on the left, the points listed beside it.',
    build: (c) =>
      section({}, [
        row(
          { gap: '4xl', align: 'start' },
          [
            stack({ grow: 2 }, [intro(c, { measure: 16 })]),
            stack(
              { gap: 'xl', grow: 3 },
              (c.items ?? []).flatMap((item, i) => [
                i > 0 ? divider() : null,
                row(
                  { gap: 'lg', align: 'start' },
                  [
                    tile(item.icon),
                    stack({ gap: 'xs', grow: 1 }, [
                      text(SLOTS.itemTitle, item.title, 'h3'),
                      text(SLOTS.itemText, item.text, 'body', {
                        color: { token: 'muted' },
                        measure: 52,
                      }),
                    ]),
                  ],
                  SLOTS.item,
                  { phone: { direction: 'row' } },
                ),
              ]),
              SLOTS.items,
            ),
          ],
          undefined,
          { tablet: { gap: '2xl' } },
        ),
      ]),
  },
  {
    id: 'features.alternating',
    kind: 'features',
    label: 'Alternating',
    blurb: 'Picture and words, swapping sides row by row.',
    build: (c) =>
      section({ gap: '3xl', width: 'wide' }, [
        intro(c, { align: 'center', measure: 20 }),
        stack(
          { gap: '4xl' },
          (c.items ?? []).map((item, i) => {
            const words = stack({ gap: 'md', grow: 1 }, [
              tile(item.icon),
              text(SLOTS.itemTitle, item.title, 'h2', { measure: 18 }),
              text(SLOTS.itemText, item.text, 'lead', { color: { token: 'muted' }, measure: 40 }),
            ]);
            const picture = image(pictureOf(item, i), { grow: 1, aspect: '4/3' }, SLOTS.itemImage);
            // Every other row reversed, never reordered: on a phone each one stacks picture first, the same way.
            return row(
              { gap: '4xl', align: 'center', ...(i % 2 ? { reverse: true } : {}) },
              [picture, words],
              SLOTS.item,
              { tablet: { gap: '2xl' } },
            );
          }),
          SLOTS.items,
        ),
      ]),
  },
  {
    id: 'features.cards',
    kind: 'features',
    label: 'Cards',
    blurb: 'Each point in its own card, three across.',
    build: (c) =>
      section({ gap: '2xl' }, [
        intro(c, { measure: 20 }),
        grid(
          (c.items?.length ?? 0) % 3 === 0 ? 3 : 2,
          { gap: 'lg' },
          (c.items ?? []).map((item, i) =>
            stack(
              { gap: 'none', background: { token: 'surface' }, radius: 'theme' },
              [
                image(pictureOf(item, i), { aspect: '16/9', radius: 'none' }, SLOTS.itemImage, {
                  phone: { aspect: '4/3' },
                }),
                stack(
                  { gap: 'sm', padding: '2xl' },
                  [
                    icon(item.icon),
                    text(SLOTS.itemTitle, item.title, 'h3'),
                    text(SLOTS.itemText, item.text, 'body', {
                      color: { token: 'muted' },
                      measure: 48,
                    }),
                  ],
                  undefined,
                  { tablet: { padding: 'xl' }, phone: { padding: 'lg' } },
                ),
              ],
              SLOTS.item,
            ),
          ),
          SLOTS.items,
        ),
      ]),
  },
  {
    id: 'features.bento',
    kind: 'features',
    label: 'Bento',
    blurb: 'Tiles of mixed widths, pictures and accent colour.',
    build: (c) => {
      const items = c.items ?? [];
      // A tile: the icon at its head, the words at its foot. A lead (wide) tile keeps a picture under its words; the
      // narrow tile beside it is drawn in the accent, so the room its taller neighbour gives it reads as colour, not
      // as a gap. A tile alone on its row is a plain one.
      const tileOf = (
        item: ItemContent,
        i: number,
        kind: 'lead' | 'accent' | 'plain',
        grow: number,
      ) => {
        const accent = kind === 'accent';
        return stack(
          {
            gap: 'xl',
            grow,
            justify: 'between',
            padding: '2xl',
            background: { token: accent ? 'accent' : 'surface' },
            ...(accent ? { color: { token: 'accent-ink' } } : {}),
            radius: 'theme',
          },
          [
            icon(item.icon, {
              background: { token: 'background' },
              padding: 'sm',
              radius: 'theme',
            }),
            stack({ gap: 'lg' }, [
              stack({ gap: 'xs' }, [
                text(SLOTS.itemTitle, item.title, kind === 'lead' ? 'h2' : 'h3', { measure: 22 }),
                text(
                  SLOTS.itemText,
                  item.text,
                  'body',
                  accent ? { measure: 46 } : { color: { token: 'muted' }, measure: 46 },
                ),
              ]),
              kind === 'lead'
                ? image(pictureOf(item, i), { aspect: '16/9' }, SLOTS.itemImage, {
                    phone: { aspect: '4/3' },
                  })
                : null,
            ]),
          ],
          SLOTS.item,
          { tablet: { padding: 'xl' }, phone: { padding: 'lg' } },
        );
      };
      // Pairs of tiles, the wide one leading on alternate rows; one left over runs the full width.
      const rows: SiteNode[] = [];
      for (let at = 0, r = 0; at < items.length; at += 2, r += 1) {
        const pair = items.slice(at, at + 2);
        const wideFirst = r % 2 === 0;
        rows.push(
          pair.length === 1
            ? tileOf(pair[0]!, at, 'plain', 1)
            : row({ gap: 'lg', align: 'stretch' }, [
                tileOf(pair[0]!, at, wideFirst ? 'lead' : 'accent', wideFirst ? 3 : 2),
                tileOf(pair[1]!, at + 1, wideFirst ? 'accent' : 'lead', wideFirst ? 2 : 3),
              ]),
        );
      }
      return section({ gap: '2xl', width: 'wide' }, [
        intro(c, { measure: 20 }),
        stack({ gap: 'lg' }, rows, SLOTS.items),
      ]);
    },
  },
  {
    id: 'features.steps',
    kind: 'features',
    label: 'Steps',
    blurb: 'Numbered steps joined by a line, left to right.',
    build: (c) => {
      const items = c.items ?? [];
      return section({ gap: '3xl', width: 'wide' }, [
        intro(c, { measure: 20 }),
        grid(
          Math.max(1, Math.min(4, items.length)),
          { gap: 'xl' },
          items.map((item, i) =>
            stack(
              { gap: 'lg' },
              [
                // The step's number in an accent disc, and a rule running on to the next step.
                row(
                  { gap: 'md', align: 'center' },
                  [
                    stack(
                      {
                        gap: 'none',
                        padding: 'sm',
                        align: 'center',
                        background: { token: 'accent' },
                        color: { token: 'accent-ink' },
                        radius: 'pill',
                      },
                      [text('Number', String(i + 1).padStart(2, '0'), 'small', { nowrap: true })],
                    ),
                    i < items.length - 1 ? divider({ grow: 1 }) : null,
                  ],
                  undefined,
                  { phone: { direction: 'row' } },
                ),
                stack({ gap: 'xs' }, [
                  text(SLOTS.itemTitle, item.title, 'h3'),
                  text(SLOTS.itemText, item.text, 'body', {
                    color: { token: 'muted' },
                    measure: 40,
                  }),
                ]),
              ],
              SLOTS.item,
            ),
          ),
          SLOTS.items,
          { tablet: { gap: 'lg' } },
        ),
      ]);
    },
  },
];
