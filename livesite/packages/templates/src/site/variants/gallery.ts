// Gallery sections (docs/specs/030-site/section-library.md "Variants"): pictures first, a caption under each.
import type { ArtKind, SiteNode } from '@livesite/design/site';
import { SLOTS, image, intro, row, section, stack, text } from '../section-kit';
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
    build: (c) =>
      section({ gap: '2xl', width: 'wide' }, [
        intro(c, { align: 'center', measure: 20 }),
        stack({ gap: 'xl' }, mosaicRows(c.items ?? []), SLOTS.items),
      ]),
  },
  {
    id: 'gallery.strip',
    kind: 'gallery',
    label: 'Strip',
    blurb: 'A row of tall pictures side by side.',
    build: (c) =>
      section({ gap: '2xl', width: 'wide' }, [
        intro(c, { measure: 20 }),
        row(
          { gap: 'md', align: 'start', phoneLayout: 'swipe' },
          (c.items ?? []).map((item, i) => figure(item, i, '3/4', { grow: 1 })),
          SLOTS.items,
          { tablet: { direction: 'grid', columns: 3 } },
        ),
      ]),
  },
  {
    id: 'gallery.feature',
    kind: 'gallery',
    label: 'Lead Picture',
    blurb: 'One picture large beside four small, the rest below.',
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
    blurb: 'Numbered pictures with their captions beside, in turns.',
    build: (c) =>
      section({ gap: '3xl', width: 'wide' }, [
        intro(c, { align: 'center', measure: 20 }),
        stack(
          { gap: '3xl' },
          (c.items ?? []).map((item, i) =>
            row(
              { gap: '3xl', align: 'center', ...(i % 2 ? { reverse: true } : {}) },
              [
                image(pictureOf(item, i), { grow: 3, aspect: '3/2' }, SLOTS.itemImage, {
                  phone: { aspect: '4/3' },
                }),
                stack({ gap: 'sm', grow: 2 }, [
                  text('Number', String(i + 1).padStart(2, '0'), 'h1', {
                    color: { token: 'accent' },
                  }),
                  text(SLOTS.itemTitle, item.title, 'h3', { measure: 24 }),
                  text(SLOTS.itemText, item.text, 'body', {
                    color: { token: 'muted' },
                    measure: 40,
                  }),
                ]),
              ],
              SLOTS.item,
              { tablet: { gap: 'xl' } },
            ),
          ),
          SLOTS.items,
          { phone: { gap: '2xl' } },
        ),
      ]),
  },
  {
    id: 'gallery.framed',
    kind: 'gallery',
    label: 'Framed',
    blurb: 'Each picture in a mount, like prints on a wall.',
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
