// Video sections (docs/specs/030-site/video-and-embeds.md "Layouts"): a film to play, eight ways. The film is a
// picture in its video mode, so each wears the site's Style and its still, label and player are the renderer's.
import type { NodeProps, SiteNode } from '@livesites/design/site';
import {
  SLOTS,
  button,
  buttons,
  divider,
  grid,
  image,
  intro,
  link,
  node,
  row,
  section,
  stack,
  text,
  type ImageContent,
} from '../section-kit';
import type { ItemContent, SectionContent } from '../section-content';
import type { SectionVariant } from '../section-variant';
import { mediaItems, wordItems } from '../section-media';

const muted = { color: { token: 'muted' } } as const;
const accent = { color: { token: 'accent' } } as const;

const film = (
  img: ImageContent | undefined,
  props: NodeProps = {},
  slot: string = SLOTS.image,
  overrides?: SiteNode['overrides'],
) =>
  image(
    { art: 'stack', ...img, media: 'video' },
    { aspect: '16/9', radius: 'theme', ...props },
    slot,
    overrides,
  );

const twoButtons = (c: SectionContent, props: NodeProps = {}) =>
  buttons([button(c.buttons?.[0]), link(c.buttons?.[1], { variant: 'ghost' })], props);

const words = (c: SectionContent, props: NodeProps = {}) =>
  stack({ gap: 'lg', align: 'start', ...props }, [intro(c, { measure: 18 }), twoButtons(c)]);

const numbered = (i: number) => String(i + 1).padStart(2, '0');

export const VIDEO_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'video.stage',
    kind: 'video',
    label: 'Stage',
    blurb: 'The film across the page, words above it.',
    goodFor: 'One film that is the point of the page.',
    build: (c) =>
      section({ gap: '2xl', width: 'wide', align: 'center' }, [
        intro(c, { align: 'center', measure: 22 }),
        film(c.image),
        twoButtons(c, { justify: 'center' }),
      ]),
  },
  {
    id: 'video.beside',
    kind: 'video',
    label: 'Beside Words',
    blurb: 'The film on the left, words on its right.',
    goodFor: 'A film with a paragraph to introduce it.',
    build: (c) =>
      section({ width: 'wide' }, [
        row(
          { gap: '3xl', align: 'center' },
          [film(c.image, { grow: 1.4 }), words(c, { grow: 1 })],
          undefined,
          {
            tablet: { gap: 'xl' },
          },
        ),
      ]),
  },
  {
    id: 'video.panel',
    kind: 'video',
    label: 'Accent Panel',
    blurb: 'Words on an accent panel, joined to the film.',
    goodFor: 'A film that needs colour around it.',
    build: (c) =>
      section({ width: 'wide' }, [
        row(
          {
            gap: 'none',
            align: 'stretch',
            radius: 'theme',
            background: { token: 'accent' },
            color: { token: 'accent-ink' },
          },
          [
            stack(
              { gap: 'lg', grow: 1, padding: '3xl', justify: 'center', align: 'start' },
              [
                text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent-ink' } }),
                text(SLOTS.heading, c.heading, 'h2', { measure: 16 }),
                text(SLOTS.body, c.body, 'body', { measure: 40 }),
                buttons([
                  button(c.buttons?.[0], 'primary', {
                    background: { token: 'accent-ink' },
                    color: { token: 'accent' },
                  }),
                  link(c.buttons?.[1], { variant: 'ghost', color: { token: 'accent-ink' } }),
                ]),
              ],
              undefined,
              { tablet: { padding: 'xl' }, phone: { padding: 'lg' } },
            ),
            film(c.image, { grow: 1.5, radius: 'none', aspect: '4/3' }, SLOTS.image, {
              phone: { aspect: '16/9' },
            }),
          ],
        ),
      ]),
  },
  {
    id: 'video.chapters',
    kind: 'video',
    label: 'Chapters',
    blurb: 'A list of moments beside the film; press one to jump.',
    goodFor: 'A longer film with moments to jump to.',
    build: (c) =>
      section({ gap: '2xl', width: 'wide' }, [
        intro(c, { measure: 22 }),
        row({ gap: '2xl', align: 'start' }, [
          film(c.image, { grow: 1.7 }),
          stack(
            { gap: 'xs', grow: 1 },
            wordItems(c).flatMap((item) => [
              divider(),
              row(
                { gap: 'md', align: 'start', padding: '2xs' },
                [
                  text(SLOTS.itemMeta, item.meta, 'small', { ...accent, nowrap: true }),
                  stack({ gap: '2xs', grow: 1 }, [
                    text(SLOTS.itemTitle, item.title, 'body'),
                    text(SLOTS.itemText, item.text, 'small', muted),
                  ]),
                ],
                SLOTS.item,
                { phone: { direction: 'row' } },
              ),
            ]),
            SLOTS.items,
          ),
        ]),
      ]),
  },
  {
    id: 'video.bleed',
    kind: 'video',
    label: 'Full Bleed',
    blurb: 'The still fills the band, a large title over it.',
    goodFor: 'A film as a dramatic break in the page.',
    build: (c) =>
      section({ spacing: 'none', width: 'full' }, [
        stack(
          { over: true, bleed: true },
          [
            film(c.image, { mediaLook: 'wash', radius: 'none', aspect: '21/9' }, SLOTS.image, {
              tablet: { aspect: '16/9' },
              phone: { aspect: '4/5' },
            }),
            stack({ gap: 'lg', align: 'center', padding: '3xl' }, [
              text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { textAlign: 'center' }),
              node('icon', 'Play', { icon: 'play' }),
              text(SLOTS.heading, c.heading, 'display', { textAlign: 'center', measure: 18 }),
              text(SLOTS.body, c.body, 'body', { textAlign: 'center', measure: 48 }),
              twoButtons(c, { justify: 'center' }),
            ]),
          ],
          'Film',
        ),
      ]),
  },
  {
    id: 'video.tall',
    kind: 'video',
    label: 'Tall Clips',
    blurb: 'Upright clips in a row, to swipe on a phone.',
    goodFor: 'Short upright clips from a phone.',
    build: (c) =>
      section({ gap: '2xl', width: 'wide' }, [
        intro(c, { measure: 22 }),
        grid(
          4,
          { gap: 'lg', phoneLayout: 'swipe' },
          mediaItems(c).map((item) =>
            stack(
              { gap: 'sm' },
              [
                film(item.image, { aspect: '9/16' }, SLOTS.itemImage),
                text(SLOTS.itemTitle, item.title, 'body'),
                text(SLOTS.itemText, item.text, 'small', muted),
              ],
              SLOTS.item,
            ),
          ),
          SLOTS.items,
        ),
      ]),
  },
  {
    id: 'video.playlist',
    kind: 'video',
    label: 'Playlist',
    blurb: 'One large player, the other films in a list beside it.',
    goodFor: 'A few films to watch in turn.',
    build: (c) => {
      const [first, ...rest] = mediaItems(c);
      return section({ gap: '2xl', width: 'wide' }, [
        intro(c, { measure: 22 }),
        row(
          { gap: '2xl', align: 'start' },
          [
            first
              ? stack(
                  { gap: 'sm', grow: 2 },
                  [
                    film(first.image, {}, SLOTS.itemImage),
                    text(SLOTS.itemTitle, first.title, 'h3'),
                    text(SLOTS.itemText, first.text, 'body', muted),
                  ],
                  SLOTS.item,
                )
              : null,
            rest.length ? stack({ gap: 'md', grow: 1 }, rest.map(small)) : null,
          ],
          SLOTS.items,
        ),
      ]);
    },
  },
  {
    id: 'video.episodes',
    kind: 'video',
    label: 'Episodes',
    blurb: 'Ruled rows: a still, a number, a title and a line.',
    goodFor: 'A series, each with a title and a line.',
    build: (c) =>
      section({ gap: '2xl', width: 'wide' }, [
        intro(c, { measure: 22 }),
        stack(
          { gap: 'lg' },
          mediaItems(c).flatMap((item, i) => [
            divider(),
            row(
              { gap: 'xl', align: 'center' },
              [
                film(item.image, { grow: 1, mediaLook: 'row' }, SLOTS.itemImage),
                stack({ gap: 'xs', grow: 3 }, [
                  row(
                    { gap: 'xs', wrap: true },
                    [
                      text('Number', numbered(i), 'eyebrow', accent),
                      text(SLOTS.itemMeta, item.meta, 'eyebrow', muted),
                    ],
                    undefined,
                    { phone: { direction: 'row' } },
                  ),
                  text(SLOTS.itemTitle, item.title, 'h3'),
                  text(SLOTS.itemText, item.text, 'body', { ...muted, measure: 60 }),
                ]),
              ],
              SLOTS.item,
              { phone: { gap: 'md' } },
            ),
          ]),
          SLOTS.items,
        ),
      ]),
  },
];

/** A Playlist's other film: a small still, its title and its length. */
function small(item: ItemContent): SiteNode {
  return row(
    { gap: 'md', align: 'center' },
    [
      film(item.image, { grow: 1, mediaLook: 'row' }, SLOTS.itemImage),
      stack({ gap: '2xs', grow: 1.4 }, [
        text(SLOTS.itemTitle, item.title, 'body'),
        text(SLOTS.itemText, item.text, 'small', muted),
        text(SLOTS.itemMeta, item.meta, 'small', muted),
      ]),
    ],
    SLOTS.item,
    { phone: { direction: 'row' } },
  );
}
