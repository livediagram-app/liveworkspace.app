// Pricing sections (docs/specs/030-site/section-library.md "Variants"): plans, fees and what each includes.
import type { NodeProps, SiteNode } from '@livesite/design/site';
import {
  SLOTS,
  button,
  divider,
  grid,
  intro,
  node,
  row,
  section,
  stack,
  text,
} from '../section-kit';
import type { ItemContent } from '../section-content';
import type { SectionVariant } from '../section-variant';

// A plan's points, each a tick and a line. `onAccent` drops the muted and accent colours for the accent card's ink.
const points = (
  item: ItemContent,
  onAccent = false,
  props: NodeProps = {},
  overrides?: SiteNode['overrides'],
) =>
  item.points?.length
    ? stack(
        { gap: 'sm', ...props },
        item.points.map((p) =>
          row(
            { gap: 'sm', align: 'center' },
            [
              node('icon', undefined, {
                icon: 'check',
                ...(onAccent ? { color: { token: 'accent-ink' } } : {}),
              }),
              text(SLOTS.itemPoint, p, 'small'),
            ],
            undefined,
            { phone: { direction: 'row' } },
          ),
        ),
        'Points',
        overrides,
      )
    : null;

const muted = (onAccent: boolean): NodeProps => (onAccent ? {} : { color: { token: 'muted' } });

// The plan most people choose: the middle of three or more, else none.
const featuredOf = (n: number) => (n >= 3 ? Math.floor((n - 1) / 2) : -1);

export const PRICING_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'pricing.cards',
    kind: 'pricing',
    label: 'Cards',
    blurb: 'Each plan in a card, side by side.',
    build: (c) => {
      const items = c.items ?? [];
      const featured = featuredOf(items.length);
      return section({ gap: '3xl', width: 'wide' }, [
        intro(c, { align: 'center', measure: 22 }),
        grid(
          Math.max(1, Math.min(3, items.length)),
          { gap: 'lg' },
          items.map((item, i) => {
            const on = i === featured;
            return stack(
              {
                gap: 'xl',
                padding: '2xl',
                radius: 'theme',
                align: 'stretch',
                background: { token: on ? 'accent' : 'surface' },
                ...(on ? { color: { token: 'accent-ink' } } : {}),
              },
              [
                stack({ gap: 'sm' }, [
                  text(SLOTS.itemTitle, item.title, 'h3'),
                  text(SLOTS.itemMeta, item.meta, 'h1', { nowrap: true }),
                  text(SLOTS.itemText, item.text, 'small', muted(on)),
                ]),
                points(item, on),
                button(
                  item.button,
                  on ? 'primary' : 'secondary',
                  on ? { background: { token: 'accent-ink' }, color: { token: 'accent' } } : {},
                  SLOTS.itemButton,
                ),
              ],
              SLOTS.item,
              { tablet: { padding: 'lg', gap: 'lg' } },
            );
          }),
          SLOTS.items,
          { tablet: { gap: 'md' } },
        ),
        text(SLOTS.note, c.note, 'small', { color: { token: 'muted' }, textAlign: 'center' }),
      ]);
    },
  },
  {
    id: 'pricing.table',
    kind: 'pricing',
    label: 'Rows',
    blurb: 'Plans as rows, price at the right.',
    build: (c) =>
      section({ gap: '3xl' }, [
        intro(c, { measure: 22 }),
        stack(
          { gap: 'xl' },
          [
            ...(c.items ?? []).flatMap((item) => [
              divider(),
              row(
                { gap: '2xl', align: 'center' },
                [
                  stack({ gap: 'md', grow: 3 }, [
                    stack({ gap: '2xs' }, [
                      text(SLOTS.itemTitle, item.title, 'h3'),
                      text(SLOTS.itemText, item.text, 'body', { color: { token: 'muted' } }),
                    ]),
                    points(
                      item,
                      false,
                      { direction: 'row', wrap: true, gap: 'lg' },
                      { phone: { direction: 'row', gap: 'md' } },
                    ),
                  ]),
                  text(SLOTS.itemMeta, item.meta, 'h2', { nowrap: true }),
                  button(item.button, 'secondary', {}, SLOTS.itemButton),
                ],
                SLOTS.item,
                { tablet: { gap: 'xl' } },
              ),
            ]),
            divider(),
          ],
          SLOTS.items,
        ),
        text(SLOTS.note, c.note, 'small', { color: { token: 'muted' } }),
      ]),
  },
  {
    id: 'pricing.simple',
    kind: 'pricing',
    label: 'Split',
    blurb: 'An intro beside the plans, listed with prices.',
    build: (c) =>
      section({ width: 'wide' }, [
        row(
          { gap: '4xl', align: 'start' },
          [
            stack({ gap: 'xl', grow: 2 }, [
              intro(c, { measure: 16 }),
              text(SLOTS.note, c.note, 'small', { color: { token: 'muted' }, measure: 40 }),
            ]),
            stack(
              { gap: 'md', grow: 3 },
              (c.items ?? []).map((item) =>
                stack(
                  { gap: 'lg', padding: 'xl', radius: 'theme', border: { token: 'muted' } },
                  [
                    row({ gap: 'md', align: 'start', justify: 'between' }, [
                      stack({ gap: '2xs' }, [
                        text(SLOTS.itemTitle, item.title, 'h3'),
                        text(SLOTS.itemText, item.text, 'small', { color: { token: 'muted' } }),
                      ]),
                      text(SLOTS.itemMeta, item.meta, 'h2', { nowrap: true }),
                    ]),
                    row({ gap: 'lg', align: 'end', justify: 'between', wrap: true }, [
                      points(item),
                      button(item.button, 'primary', {}, SLOTS.itemButton),
                    ]),
                  ],
                  SLOTS.item,
                  { phone: { padding: 'lg' } },
                ),
              ),
              SLOTS.items,
            ),
          ],
          undefined,
          { tablet: { direction: 'column', gap: '2xl' } },
        ),
      ]),
  },
];
