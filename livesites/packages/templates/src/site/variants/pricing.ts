// Pricing sections (docs/specs/030-site/section-library.md "Variants"): plans, fees and what each includes.
import type { NodeProps, SiteNode } from '@livesites/design/site';
import {
  SLOTS,
  button,
  buttons,
  divider,
  grid,
  intro,
  link,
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
    goodFor: 'Two to four plans to compare.',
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
                  // Heading 2 keeps a price whole in a third of the page in the biggest type scales.
                  text(SLOTS.itemMeta, item.meta, 'h2', { nowrap: true }),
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
    goodFor: 'A list of services, each with one price.',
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
                      { phone: { direction: 'column', gap: 'xs' } },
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
    goodFor: 'A few prices with a line of introduction.',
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
  {
    id: 'pricing.highlight',
    kind: 'pricing',
    label: 'Highlighted',
    blurb: 'Plans in a list, the one most choose opened up large.',
    goodFor: 'Plans where one is the clear choice.',
    build: (c) => {
      const items = c.items ?? [];
      const featured = featuredOf(items.length);
      return section({ gap: '3xl', width: 'normal' }, [
        intro(c, { align: 'center', measure: 22 }),
        stack(
          { gap: 'md' },
          items.map((item, i) =>
            i === featured
              ? // The plan most people choose, opened up: its price and button beside what it includes.
                row(
                  {
                    gap: '3xl',
                    align: 'center',
                    padding: '3xl',
                    background: { token: 'accent' },
                    color: { token: 'accent-ink' },
                    radius: 'theme',
                  },
                  [
                    stack({ gap: 'lg', grow: 1 }, [
                      stack({ gap: 'xs' }, [
                        text(SLOTS.itemTitle, item.title, 'h3'),
                        text(SLOTS.itemText, item.text, 'body'),
                      ]),
                      text(
                        SLOTS.itemMeta,
                        item.meta,
                        'display',
                        { nowrap: true },
                        {
                          phone: { textStyle: 'h1' },
                        },
                      ),
                      buttons([
                        button(
                          item.button,
                          'primary',
                          { background: { token: 'accent-ink' }, color: { token: 'accent' } },
                          SLOTS.itemButton,
                        ),
                      ]),
                    ]),
                    stack({ gap: 'none', grow: 1 }, [points(item, true, { gap: 'md' })]),
                  ],
                  SLOTS.item,
                  { tablet: { padding: '2xl', gap: 'xl' }, phone: { padding: 'xl' } },
                )
              : row(
                  {
                    gap: 'xl',
                    align: 'center',
                    padding: 'xl',
                    border: { token: 'muted' },
                    radius: 'theme',
                  },
                  [
                    stack({ gap: '2xs', grow: 3 }, [
                      text(SLOTS.itemTitle, item.title, 'h3'),
                      text(SLOTS.itemText, item.text, 'small', { color: { token: 'muted' } }),
                      points(
                        item,
                        false,
                        { direction: 'row', wrap: true, gap: 'md' },
                        {
                          phone: { direction: 'column', gap: 'xs' },
                        },
                      ),
                    ]),
                    text(SLOTS.itemMeta, item.meta, 'h2', { nowrap: true }),
                    button(item.button, 'secondary', {}, SLOTS.itemButton),
                  ],
                  SLOTS.item,
                  { tablet: { gap: 'lg' }, phone: { padding: 'lg', align: 'start' } },
                ),
          ),
          SLOTS.items,
        ),
        text(SLOTS.note, c.note, 'small', { color: { token: 'muted' }, textAlign: 'center' }),
      ]);
    },
  },
  {
    id: 'pricing.columns',
    kind: 'pricing',
    label: 'Ruled Columns',
    blurb: 'Plans in open columns under bars, prices set large.',
    goodFor: 'Two to four plans in a plain, open look.',
    build: (c) => {
      const items = c.items ?? [];
      const featured = featuredOf(items.length);
      return section({ gap: '3xl', width: 'wide' }, [
        intro(c, { measure: 22 }),
        grid(
          Math.max(1, Math.min(3, items.length)),
          { gap: '2xl', equalHeight: true },
          items.map((item, i) =>
            stack(
              { gap: 'xl' },
              [
                // Every plan under a bar of one weight, so their names and prices share a line: the plan most people
                // choose in the accent, the others in the surface colour.
                stack(
                  {
                    gap: 'none',
                    padding: '2xs',
                    background: { token: i === featured ? 'accent' : 'surface' },
                  },
                  [],
                  'Rule',
                ),
                stack({ gap: 'sm' }, [
                  text(
                    SLOTS.itemTitle,
                    item.title,
                    'h3',
                    i === featured ? { color: { token: 'accent' } } : {},
                  ),
                  text(SLOTS.itemMeta, item.meta, 'h1', { nowrap: true }),
                  text(SLOTS.itemText, item.text, 'body', {
                    color: { token: 'muted' },
                    measure: 36,
                  }),
                ]),
                points(item),
                button(item.button, i === featured ? 'primary' : 'secondary', {}, SLOTS.itemButton),
              ],
              SLOTS.item,
            ),
          ),
          SLOTS.items,
          { tablet: { columns: 1, gap: '2xl' } },
        ),
        text(SLOTS.note, c.note, 'small', { color: { token: 'muted' } }),
      ]);
    },
  },
  {
    id: 'pricing.menu',
    kind: 'pricing',
    label: 'Price List',
    blurb: 'A menu of prices, each on a rule with its points.',
    goodFor: 'A menu or a price list with details.',
    // One column, as a menu reads, until there are four or more: then two.
    build: (c) => {
      const two = (c.items?.length ?? 0) >= 4;
      return section({ gap: '3xl', width: two ? 'wide' : 'normal' }, [
        intro(c, { align: 'center', measure: 22 }),
        grid(
          two ? 2 : 1,
          { gap: '2xl' },
          (c.items ?? []).map((item) =>
            stack(
              { gap: 'sm' },
              [
                row(
                  { gap: 'lg', align: 'end', justify: 'between' },
                  [
                    text(SLOTS.itemTitle, item.title, 'h3', { grow: 1 }),
                    text(SLOTS.itemMeta, item.meta, 'h3', {
                      nowrap: true,
                      color: { token: 'accent' },
                    }),
                  ],
                  undefined,
                  { phone: { direction: 'row' } },
                ),
                divider(),
                text(SLOTS.itemText, item.text, 'body', { color: { token: 'muted' }, measure: 52 }),
                points(
                  item,
                  false,
                  { direction: 'row', wrap: true, gap: 'lg' },
                  { phone: { direction: 'column', gap: 'xs' } },
                ),
                link(item.button, { textStyle: 'small' }, SLOTS.itemButton),
              ],
              SLOTS.item,
            ),
          ),
          SLOTS.items,
          { tablet: { gap: 'xl' } },
        ),
        // The section's own buttons (book, see the full list), centred under the menu.
        buttons([button(c.buttons?.[0]), button(c.buttons?.[1], 'secondary')], {
          justify: 'center',
        }),
        text(SLOTS.note, c.note, 'small', { color: { token: 'muted' }, textAlign: 'center' }),
      ]);
    },
  },
];
