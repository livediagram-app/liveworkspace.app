// Gallery sections (docs/specs/030-site/section-library.md "Variants"): pictures first, a caption under each.
import type { ArtKind, SiteNode } from '@livesites/design/site';
import { SLOTS, divider, grid, image, intro, row, section, stack, text } from '../section-kit';
import type { ItemContent } from '../section-content';
import type { SectionVariant } from '../section-variant';

const ART: readonly ArtKind[] = ['arches', 'grid', 'waves', 'sun', 'leaf', 'stack'];
const pictureOf = (item: ItemContent, i: number) => item.image ?? { art: ART[i % ART.length]! };

const caption = (item: ItemContent) =>
  text(SLOTS.itemTitle, item.title, 'small', { color: { token: 'muted' } });

const figure = (
  item: ItemContent,
  i: number,
  aspect: string,
  props: { grow?: number } = {},
  overrides?: SiteNode['overrides'],
) =>
  stack(
    { gap: 'xs', ...props },
    [
      image(pictureOf(item, i), { aspect }, SLOTS.itemImage, overrides),
      caption(item),
      text(SLOTS.itemText, item.text, 'small', { color: { token: 'muted' } }),
    ],
    SLOTS.item,
  );

// The mosaic's rows: a wide picture beside a narrow one (3/2 at twice the width of 3/4 is the same height), mirrored
// on the next pair, with a row of three alike between when there are enough. One left over runs the full width.
function mosaicRows(items: ItemContent[]): SiteNode[] {
  const phone = { phone: { aspect: '4/3' } };
  const rows: SiteNode[] = [];
  let at = 0;
  let turn = 0;
  let pairs = 0;
  while (at < items.length) {
    const left = items.length - at;
    if (left === 1) {
      rows.push(figure(items[at]!, at, '21/9', {}, phone));
      at += 1;
    } else if (left === 3 || (turn % 2 === 1 && left >= 5)) {
      rows.push(
        row(
          { gap: 'lg', align: 'start' },
          [0, 1, 2].map((k) => figure(items[at + k]!, at + k, '4/5', { grow: 1 }, phone)),
        ),
      );
      at += 3;
    } else {
      const wideFirst = pairs % 2 === 0;
      const a = figure(
        items[at]!,
        at,
        wideFirst ? '3/2' : '3/4',
        { grow: wideFirst ? 2 : 1 },
        phone,
      );
      const b = figure(
        items[at + 1]!,
        at + 1,
        wideFirst ? '3/4' : '3/2',
        { grow: wideFirst ? 1 : 2 },
        phone,
      );
      rows.push(row({ gap: 'lg', align: 'start' }, [a, b]));
      at += 2;
      pairs += 1;
    }
    turn += 1;
  }
  return rows;
}

export const GALLERY_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'gallery.grid',
    kind: 'gallery',
    label: 'Grid',
    blurb: 'Pictures in an even grid.',
    goodFor: 'Many pictures of equal weight.',
    build: (c) =>
      section({ gap: '2xl', width: 'wide' }, [
        intro(c, { measure: 20 }),
        stack(
          { direction: 'grid', columns: 3, gap: 'lg', phoneLayout: 'two-up' },
          (c.items ?? []).map((item, i) => figure(item, i, '1/1')),
          SLOTS.items,
          { phone: { gap: 'sm' } },
        ),
      ]),
  },
  {
    id: 'gallery.mosaic',
    kind: 'gallery',
    label: 'Mosaic',
    blurb: 'Pictures in rows of mixed sizes.',
    goodFor: 'Pictures of mixed shapes, shown for their look.',
    build: (c) =>
      section({ gap: '2xl', width: 'wide' }, [
        intro(c, { align: 'center', measure: 20 }),
        stack({ gap: 'xl' }, mosaicRows(c.items ?? []), SLOTS.items),
      ]),
  },
  {
    id: 'gallery.strip',
    kind: 'gallery',
    label: 'Filmstrip',
    blurb: 'Tall pictures edge to edge on an accent strip.',
    goodFor: 'A run of tall pictures that sets a mood.',
    // The intro keeps the wide column its neighbours have, so its heading lines up with theirs; the strip bleeds past
    // it from edge to edge on a band in the accent, like a run of film, its captions in the accent's ink. Three across
    // from Tablet; a row to swipe on a phone.
    build: (c) =>
      section({ spacing: 'compact', width: 'wide', gap: '2xl' }, [
        intro(c, { measure: 20 }),
        // Up to six frames a strip; more start a second strip under it.
        grid(
          Math.max(1, Math.min(6, c.items?.length ?? 0)),
          {
            gap: 'none',
            align: 'start',
            padding: 'xs',
            bleed: true,
            phoneLayout: 'swipe',
            background: { token: 'accent' },
            color: { token: 'accent-ink' },
          },
          (c.items ?? []).map((item, i) =>
            // Each frame keeps a margin of the strip round it, at the strip's ends too (where a swipe row snaps).
            stack(
              { gap: 'xs', padding: 'xs' },
              [
                image(pictureOf(item, i), { aspect: '3/4', radius: 'none' }, SLOTS.itemImage),
                text(SLOTS.itemTitle, item.title, 'small'),
                text(SLOTS.itemText, item.text, 'small'),
              ],
              SLOTS.item,
            ),
          ),
          SLOTS.items,
          { tablet: { columns: 3 } },
        ),
      ]),
  },
  {
    id: 'gallery.feature',
    kind: 'gallery',
    label: 'Lead Picture',
    blurb: 'One picture large beside four small, the rest below.',
    goodFor: 'One best picture, with more around it.',
    build: (c) => {
      const items = c.items ?? [];
      const [lead, ...rest] = items;
      const four = rest.slice(0, 4);
      const more = rest.slice(4);
      return section({ gap: '2xl', width: 'wide' }, [
        intro(c, { measure: 20 }),
        stack(
          { gap: 'lg' },
          [
            lead
              ? row({ gap: 'lg', align: 'start' }, [
                  figure(lead, 0, '1/1', { grow: 1 }, { phone: { aspect: '4/3' } }),
                  four.length
                    ? stack(
                        {
                          direction: 'grid',
                          columns: 2,
                          gap: 'lg',
                          grow: 1,
                          phoneLayout: 'two-up',
                        },
                        four.map((item, k) => figure(item, k + 1, '1/1')),
                        undefined,
                        { phone: { gap: 'sm' } },
                      )
                    : null,
                ])
              : null,
            more.length
              ? stack(
                  // What is left in rows of up to three; one alone runs the full width, as a panorama.
                  {
                    direction: 'grid',
                    columns: Math.min(3, more.length),
                    gap: 'lg',
                    ...(more.length > 1 ? { phoneLayout: 'two-up' as const } : {}),
                  },
                  more.map((item, k) =>
                    more.length === 1
                      ? figure(item, k + 5, '3/1', {}, { phone: { aspect: '16/9' } })
                      : figure(item, k + 5, '4/3'),
                  ),
                  undefined,
                  { phone: { gap: 'sm' } },
                )
              : null,
          ],
          SLOTS.items,
        ),
      ]);
    },
  },
  {
    id: 'gallery.story',
    kind: 'gallery',
    label: 'Story',
    blurb: 'Numbered pictures in order, each caption at its side.',
    goodFor: 'Pictures that tell something in order, with captions.',
    // A run read top to bottom: each picture wide at the right, its large number and caption in a narrow column at
    // its left, a rule between. The same side every time, so the numbers make one column down the page.
    build: (c) =>
      section({ gap: '3xl', width: 'wide' }, [
        intro(c, { measure: 20 }),
        stack(
          { gap: '2xl' },
          [
            ...(c.items ?? []).flatMap((item, i) => [
              divider(),
              row(
                { gap: '3xl', align: 'start' },
                [
                  stack({ gap: 'sm', grow: 2 }, [
                    text(
                      'Number',
                      String(i + 1).padStart(2, '0'),
                      'display',
                      {
                        color: { token: 'accent' },
                      },
                      { phone: { textStyle: 'h1' } },
                    ),
                    text(SLOTS.itemTitle, item.title, 'h3', { measure: 24 }),
                    text(SLOTS.itemText, item.text, 'body', {
                      color: { token: 'muted' },
                      measure: 36,
                    }),
                  ]),
                  image(pictureOf(item, i), { grow: 5, aspect: '16/9' }, SLOTS.itemImage, {
                    phone: { aspect: '4/3' },
                  }),
                ],
                SLOTS.item,
                { tablet: { gap: 'xl' }, phone: { gap: 'lg' } },
              ),
            ]),
          ],
          SLOTS.items,
          { phone: { gap: 'xl' } },
        ),
      ]),
  },
  {
    id: 'gallery.framed',
    kind: 'gallery',
    label: 'Framed',
    blurb: 'Each picture in a mount, like prints on a wall.',
    goodFor: 'Art, prints or photographs to look at one by one.',
    build: (c) =>
      section({ gap: '2xl', width: 'wide' }, [
        intro(c, { align: 'center', measure: 20 }),
        stack(
          { direction: 'grid', columns: 3, gap: 'xl', phoneLayout: 'two-up' },
          (c.items ?? []).map((item, i) =>
            stack(
              {
                gap: 'md',
                padding: 'xl',
                align: 'center',
                background: { token: 'surface' },
                radius: 'theme',
              },
              [
                image(pictureOf(item, i), { aspect: '4/5' }, SLOTS.itemImage),
                text(SLOTS.itemTitle, item.title, 'small', { textAlign: 'center' }),
                text(SLOTS.itemText, item.text, 'small', {
                  color: { token: 'muted' },
                  textAlign: 'center',
                }),
              ],
              SLOTS.item,
              { tablet: { padding: 'lg' }, phone: { padding: 'sm', gap: 'xs' } },
            ),
          ),
          SLOTS.items,
          { tablet: { gap: 'lg' }, phone: { gap: 'sm' } },
        ),
      ]),
  },
];
