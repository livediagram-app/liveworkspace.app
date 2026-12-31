// Embed sections (docs/specs/030-site/video-and-embeds.md "Layouts"): another website or a live file from our own
// apps, eight ways. The embed is a picture in its embed mode; its cover, bar and card are the renderer's.
import type { NodeProps, SiteNode } from '@livesites/design/site';
import {
  SLOTS,
  button,
  buttons,
  grid,
  image,
  intro,
  link,
  row,
  section,
  stack,
  text,
  type ImageContent,
} from '../section-kit';
import type { SectionContent } from '../section-content';
import type { SectionVariant } from '../section-variant';
import { mediaItems, wordItems } from '../section-media';

const muted = { color: { token: 'muted' } } as const;
const onAccent = { color: { token: 'accent-ink' } } as const;

const embed = (
  img: ImageContent | undefined,
  props: NodeProps = {},
  slot: string = SLOTS.image,
  overrides?: SiteNode['overrides'],
) =>
  image(
    { art: 'grid', ...img, media: 'embed' },
    { aspect: '16/9', radius: 'theme', ...props },
    slot,
    overrides,
  );

const twoButtons = (c: SectionContent, props: NodeProps = {}) =>
  buttons([button(c.buttons?.[0]), link(c.buttons?.[1], { variant: 'ghost' })], props);

export const EMBED_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'embed.wide',
    kind: 'embed',
    label: 'Full Width',
    blurb: 'Words above, the embed across the page.',
    goodFor: 'A wide thing to use or read: a map, a board or a dashboard.',
    build: (c) =>
      section({ gap: '2xl', width: 'wide' }, [
        intro(c, { measure: 22 }),
        embed(c.image),
        twoButtons(c),
      ]),
  },
  {
    id: 'embed.beside',
    kind: 'embed',
    label: 'Beside Words',
    blurb: 'Words and buttons on the left, the embed on the right.',
    goodFor: 'An embed that needs explaining beside it.',
    build: (c) =>
      section({ width: 'wide' }, [
        row(
          { gap: '3xl', align: 'center' },
          [
            stack({ gap: 'lg', align: 'start', grow: 1 }, [
              intro(c, { measure: 18 }),
              twoButtons(c),
            ]),
            embed(c.image, { grow: 1.5, aspect: '4/3' }),
          ],
          undefined,
          { tablet: { gap: 'xl' } },
        ),
      ]),
  },
  {
    id: 'embed.window',
    kind: 'embed',
    label: 'Browser Window',
    blurb: 'In a drawn browser window, on a tinted band.',
    goodFor: 'Showing another website or an app as a product shot.',
    build: (c) =>
      section({ gap: '2xl', width: 'wide', background: { token: 'surface' }, align: 'center' }, [
        intro(c, { align: 'center', measure: 22 }),
        embed(c.image, { mediaLook: 'window' }),
        twoButtons(c, { justify: 'center' }),
      ]),
  },
  {
    id: 'embed.panel',
    kind: 'embed',
    label: 'Accent Panel',
    blurb: 'An accent panel: words, three steps and the embed.',
    goodFor: 'An embed with a few steps on how to use it.',
    build: (c) =>
      section({ width: 'wide' }, [
        row(
          {
            gap: '2xl',
            align: 'stretch',
            padding: '2xl',
            radius: 'theme',
            background: { token: 'accent' },
            ...onAccent,
          },
          [
            stack({ gap: 'xl', grow: 1, justify: 'between' }, [
              stack({ gap: 'md', align: 'start' }, [
                text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', onAccent),
                text(SLOTS.heading, c.heading, 'h2', { measure: 16 }),
                text(SLOTS.body, c.body, 'body', { measure: 40 }),
                buttons([
                  button(c.buttons?.[0], 'primary', {
                    background: { token: 'accent-ink' },
                    color: { token: 'accent' },
                  }),
                  link(c.buttons?.[1], { variant: 'ghost', ...onAccent }),
                ]),
              ]),
              stack(
                { gap: 'md' },
                wordItems(c).map((item, i) =>
                  row(
                    { gap: 'md', align: 'start' },
                    [
                      text('Number', String(i + 1), 'body', { nowrap: true }),
                      stack({ gap: '2xs', grow: 1 }, [
                        text(SLOTS.itemTitle, item.title, 'body'),
                        text(SLOTS.itemText, item.text, 'small'),
                      ]),
                    ],
                    SLOTS.item,
                    { phone: { direction: 'row' } },
                  ),
                ),
                SLOTS.items,
              ),
            ]),
            embed(c.image, { grow: 1.4, aspect: '4/3' }),
          ],
          undefined,
          { tablet: { padding: 'xl', gap: 'xl' }, phone: { padding: 'md' } },
        ),
      ]),
  },
  {
    id: 'embed.tabs',
    kind: 'embed',
    label: 'Tabs',
    blurb: 'Several embeds, one shown at a time.',
    goodFor: 'A few related files or sites, seen one at a time.',
    build: (c) =>
      section({ gap: 'xl', width: 'wide', align: 'center' }, [
        intro(c, { align: 'center', measure: 22 }),
        stack(
          { gap: 'lg', align: 'stretch' },
          mediaItems(c).map((item) =>
            stack(
              { gap: 'sm' },
              [
                text(SLOTS.itemTitle, item.title, 'body', { textAlign: 'center' }),
                embed(item.image, {}, SLOTS.itemImage),
                text(SLOTS.itemText, item.text, 'small', { ...muted, textAlign: 'center' }),
              ],
              SLOTS.item,
            ),
          ),
          SLOTS.items,
        ),
      ]),
  },
  {
    id: 'embed.cover',
    kind: 'embed',
    label: 'Cover',
    blurb: 'A softened cover with one button; it opens in place.',
    goodFor: 'A heavy embed that should load only when asked for.',
    build: (c) =>
      section({ gap: '2xl', width: 'normal', align: 'center' }, [
        intro(c, { align: 'center', measure: 22 }),
        embed(c.image, { mediaLook: 'cover' }),
        twoButtons(c, { justify: 'center' }),
      ]),
  },
  {
    id: 'embed.shelf',
    kind: 'embed',
    label: 'File Shelf',
    blurb: 'Live files as cards; each opens large.',
    goodFor: 'Several live files to browse.',
    build: (c) =>
      section({ gap: '2xl', width: 'wide' }, [
        intro(c, { measure: 22 }),
        grid(
          3,
          { gap: 'lg', equalHeight: true },
          mediaItems(c).map((item) =>
            stack(
              { gap: 'sm', align: 'start' },
              [
                embed(item.image, { mediaLook: 'card', aspect: '16/9' }, SLOTS.itemImage),
                text(SLOTS.itemTitle, item.title, 'h3'),
                text(SLOTS.itemText, item.text, 'body', muted),
                button(item.button ?? { text: 'Open Live' }, 'ghost', {}, SLOTS.itemButton),
              ],
              SLOTS.item,
            ),
          ),
          SLOTS.items,
        ),
      ]),
  },
  {
    id: 'embed.column',
    kind: 'embed',
    label: 'Reading Column',
    blurb: 'One narrow column, for a form or a booking page.',
    goodFor: 'A form or a booking page.',
    build: (c) =>
      section({ gap: 'xl', width: 'narrow', align: 'center' }, [
        intro(c, { align: 'center', measure: 22 }),
        embed(c.image, { mediaLook: 'column', aspect: '3/4' }),
        twoButtons(c, { justify: 'center' }),
      ]),
  },
];
