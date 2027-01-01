// Features sections (docs/specs/030-site/section-library.md "Variants"): what a business does well, item by item.
import { derivedColumns, type ArtKind, type SiteNode } from '@livesites/design/site';
import {
  SLOTS,
  divider,
  grid,
  icon,
  image,
  intro,
  node,
  row,
  section,
  stack,
  text,
} from '../section-kit';
import type { ItemContent } from '../section-content';
import { featureWords } from './features-words';
import type { SectionVariant } from '../section-variant';

// Pictures for items that have none, so a picture-led layout never shows a gap.
const ART: readonly ArtKind[] = ['arches', 'leaf', 'sun', 'grid', 'waves', 'peaks'];
const pictureOf = (item: ItemContent, i: number) => item.image ?? { art: ART[i % ART.length]! };

// Each item's picture, and for one that has none a built-in picture no other item of the section draws, so no two
// cards side by side show the same art (section-library.md "Variants", Cards).
const picturesOf = (items: readonly ItemContent[]) => {
  const taken = new Set(items.map((item) => item.image?.art).filter(Boolean));
  const free = ART.filter((a) => !taken.has(a));
  let next = 0;
  return items.map(
    (item) => item.image ?? { art: (free[next++ % Math.max(1, free.length)] ?? ART[0])! },
  );
};

// An icon on a soft tile, the size of a fingertip.
const tile = (id: string | undefined) =>
  icon(id, { background: { token: 'surface' }, padding: 'sm', radius: 'theme' });

// Steps in rows as even as can be, at most four a row: five are three and two, seven four and three, never one left
// alone on a row of its own.
export const stepColumns = (n: number) => {
  if (n <= 4) return Math.max(1, n);
  const rows = Math.ceil(n / 4);
  return Math.ceil(n / rows);
};

const columnsFor = (n: number) => (n === 3 || n >= 5 ? 3 : Math.max(1, Math.min(4, n)));

export const FEATURES_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'features.grid',
    kind: 'features',
    label: 'Icon Grid',
    blurb: 'Three to six points in a grid, each with an icon.',
    goodFor: 'Three to six short points that need no picture.',
    // The wide width, as its neighbours are, so the section's edges line up down the page.
    build: (c) =>
      section({ gap: '3xl', width: 'wide' }, [
        intro(c, { measure: 20 }),
        grid(
          columnsFor(c.items?.length ?? 0),
          { gap: '2xl' },
          (c.items ?? []).map((item) =>
            stack(
              { gap: 'md' },
              [
                tile(item.icon),
                featureWords(c, item, {
                  group: { gap: 'xs' },
                  title: { style: 'h3' },
                  text: { style: 'body', props: { color: { token: 'muted' } } },
                  narrow: columnsFor(c.items?.length ?? 0) === 4 ? 'always' : 'tablet',
                }),
              ],
              SLOTS.item,
            ),
          ),
          SLOTS.items,
        ),
      ]),
  },
  {
    id: 'features.list',
    kind: 'features',
    label: 'Side List',
    blurb: 'An intro on the left, the points listed beside it.',
    goodFor: 'Points that need a sentence or two each.',
    build: (c) =>
      section({ width: 'wide' }, [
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
                    featureWords(c, item, {
                      group: { gap: 'xs', grow: 1 },
                      title: { style: 'h3' },
                      text: { style: 'body', props: { color: { token: 'muted' }, measure: 52 } },
                      column: true,
                    }),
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
    goodFor: 'Two to four points, each with a screenshot or a photo.',
    build: (c) =>
      section({ gap: '3xl', width: 'wide' }, [
        intro(c, { align: 'center', measure: 20 }),
        stack(
          { gap: '4xl' },
          (c.items ?? []).map((item, i) => {
            const said = featureWords(c, item, {
              group: { gap: 'md' },
              title: { style: 'h2', props: { measure: 18 } },
              text: { style: 'lead', props: { color: { token: 'muted' }, measure: 40 } },
            });
            const words = stack({ gap: 'md', grow: 1 }, [tile(item.icon), ...said.children!]);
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
    goodFor: 'Three or six points of equal weight, pictured or not.',
    // Pictured cards when any point has a picture, each one that has none drawing art no other card does; with no
    // picture at all, each card leads with its icon on an accent tile instead of repeating built-in art.
    build: (c) => {
      const items = c.items ?? [];
      const pictured = items.some((item) => item.image);
      const pictures = picturesOf(items);
      return section({ gap: '2xl', width: 'wide' }, [
        intro(c, { measure: 20 }),
        grid(
          items.length % 3 === 0 ? 3 : 2,
          { gap: 'lg' },
          items.map((item, i) =>
            stack(
              { gap: 'none', background: { token: 'surface' }, radius: 'theme' },
              [
                pictured
                  ? image(pictures[i], { aspect: '16/9', radius: 'none' }, SLOTS.itemImage, {
                      phone: { aspect: '4/3' },
                    })
                  : null,
                stack(
                  { gap: pictured ? 'sm' : 'lg', padding: '2xl' },
                  [
                    pictured
                      ? icon(item.icon)
                      : icon(item.icon, {
                          background: { token: 'accent' },
                          color: { token: 'accent-ink' },
                          padding: 'md',
                          radius: 'theme',
                        }),
                    featureWords(c, item, {
                      group: { gap: 'sm' },
                      title: { style: 'h3' },
                      text: { style: 'body', props: { color: { token: 'muted' }, measure: 48 } },
                      narrow: 'tablet',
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
      ]);
    },
  },
  {
    id: 'features.bento',
    kind: 'features',
    label: 'Bento',
    blurb: 'Tiles of mixed widths, pictures and accent colour.',
    goodFor: 'Four to six points where the first matters most.',
    build: (c) => {
      const items = c.items ?? [];
      // A tile: the icon at its head, the words, then its picture at its foot. The lead (wide) tile sets its picture
      // wide; the narrow tile beside it is drawn in the accent and frames a square picture on the page's colour, so the
      // room its taller neighbour gives it holds a picture, never an empty slab of colour. A point with no picture of
      // its own draws built-in art no other tile of the section does. A tile alone on its row is a plain one.
      const pictures = picturesOf(items);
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
            stack({ gap: 'lg' }, [
              icon(item.icon, {
                background: { token: 'background' },
                padding: 'sm',
                radius: 'theme',
              }),
              featureWords(c, item, {
                group: { gap: 'xs' },
                title: { style: kind === 'lead' ? 'h2' : 'h3', props: { measure: 22 } },
                text: {
                  style: 'body',
                  props: accent ? { measure: 46 } : { color: { token: 'muted' }, measure: 46 },
                },
                onAccent: accent,
                ...(kind === 'plain' ? {} : { narrow: 'tablet' as const }),
              }),
            ]),
            kind === 'plain'
              ? null
              : image(
                  pictures[i],
                  accent
                    ? { aspect: '1/1', background: { token: 'background' } }
                    : { aspect: '16/9' },
                  SLOTS.itemImage,
                  { phone: { aspect: '4/3' } },
                ),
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
    goodFor: 'How something works, in order.',
    build: (c) => {
      const items = c.items ?? [];
      const columns = stepColumns(items.length);
      return section({ gap: '3xl', width: 'wide' }, [
        intro(c, { measure: 20 }),
        grid(
          columns,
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
                    // No rule out of the last step of a row, at Desktop or at Tablet's fewer columns: the next
                    // step starts the row under it.
                    i < items.length - 1 && (i + 1) % columns !== 0
                      ? node(
                          'divider',
                          undefined,
                          { grow: 1 },
                          (i + 1) % derivedColumns(columns, 'tablet') === 0
                            ? { overrides: { tablet: { hidden: true }, phone: { hidden: false } } }
                            : {},
                        )
                      : null,
                  ],
                  undefined,
                  { phone: { direction: 'row' } },
                ),
                featureWords(c, item, {
                  group: { gap: 'xs' },
                  title: { style: 'h3' },
                  text: { style: 'body', props: { color: { token: 'muted' }, measure: 40 } },
                  narrow: columns === 4 ? 'always' : 'tablet',
                }),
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
