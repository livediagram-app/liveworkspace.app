// Team sections (docs/specs/030-site/section-library.md "Variants"): the people behind the work.
import { SLOTS, divider, grid, image, intro, row, section, stack, text } from '../section-kit';
import type { ItemContent } from '../section-content';
import type { SectionVariant } from '../section-variant';

const portraitOf = (item: ItemContent) => item.image ?? { art: 'portrait' as const };
const name = (item: ItemContent, style: 'h3' | 'body' = 'h3') =>
  text(SLOTS.itemTitle, item.title, style);
const role = (item: ItemContent) =>
  text(SLOTS.itemMeta, item.meta, 'small', { color: { token: 'muted' } });
const bio = (item: ItemContent) =>
  text(SLOTS.itemText, item.text, 'small', { color: { token: 'muted' }, measure: 48 });

export const TEAM_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'team.grid',
    kind: 'team',
    label: 'Portraits',
    blurb: 'Portraits in a grid with names and roles.',
    goodFor: 'A whole team, each with a photo.',
    build: (c) =>
      section({ gap: '3xl', width: 'wide' }, [
        intro(c, { measure: 20 }),
        stack(
          {
            direction: 'grid',
            columns: Math.max(2, Math.min(4, c.items?.length ?? 0)),
            gap: 'xl',
            phoneLayout: 'two-up',
          },
          (c.items ?? []).map((item) =>
            stack(
              { gap: 'md' },
              [
                image(portraitOf(item), { aspect: '4/5' }, SLOTS.itemImage),
                stack({ gap: '2xs' }, [name(item), role(item), bio(item)]),
              ],
              SLOTS.item,
            ),
          ),
          SLOTS.items,
          { tablet: { columns: 4, gap: 'md' } },
        ),
      ]),
  },
  {
    id: 'team.list',
    kind: 'team',
    label: 'List',
    blurb: 'Names and roles in ruled rows, small round portraits.',
    goodFor: 'A long team where names matter more than photos.',
    build: (c) =>
      section({ gap: '2xl' }, [
        intro(c, { measure: 20 }),
        stack(
          { gap: 'lg' },
          [
            ...(c.items ?? []).flatMap((item) => [
              divider(),
              row(
                { gap: 'lg', align: 'center' },
                [
                  image(
                    portraitOf(item),
                    { grow: 1, aspect: '1/1', radius: 'pill' },
                    SLOTS.itemImage,
                  ),
                  row(
                    { gap: 'lg', align: 'center', grow: 14 },
                    [
                      stack({ gap: 'none', grow: 2 }, [name(item)]),
                      stack({ gap: 'none', grow: 1 }, [role(item)]),
                      item.text ? stack({ gap: 'none', grow: 2 }, [bio(item)]) : null,
                    ],
                    undefined,
                    { tablet: { grow: 10 }, phone: { gap: '2xs', grow: 4 } },
                  ),
                ],
                SLOTS.item,
                { phone: { direction: 'row', gap: 'md' } },
              ),
            ]),
            divider(),
          ],
          SLOTS.items,
        ),
      ]),
  },
  {
    id: 'team.cards',
    kind: 'team',
    label: 'Cards',
    blurb: 'Each person in a card, portrait beside their words.',
    goodFor: 'A few people with a short biography each.',
    build: (c) =>
      section({ gap: '3xl', width: 'wide' }, [
        intro(c, { align: 'center', measure: 20 }),
        grid(
          2,
          { gap: 'lg' },
          (c.items ?? []).map((item) =>
            row(
              { gap: 'none', align: 'stretch', background: { token: 'surface' }, radius: 'theme' },
              [
                image(
                  portraitOf(item),
                  { grow: 2, aspect: '1/1', radius: 'none' },
                  SLOTS.itemImage,
                ),
                stack(
                  { gap: 'xs', grow: 3, padding: 'xl', justify: 'center' },
                  [name(item), role(item), bio(item)],
                  undefined,
                  {
                    tablet: { padding: 'lg' },
                  },
                ),
              ],
              SLOTS.item,
              { phone: { direction: 'row' } },
            ),
          ),
          SLOTS.items,
          { tablet: { gap: 'md' } },
        ),
      ]),
  },
  {
    id: 'team.circles',
    kind: 'team',
    label: 'Circles',
    blurb: 'Round portraits, names centred underneath.',
    goodFor: 'A friendly small team.',
    build: (c) =>
      section({ gap: '3xl', width: 'wide' }, [
        intro(c, { align: 'center', measure: 20 }),
        stack(
          {
            direction: 'grid',
            columns: Math.max(2, Math.min(4, c.items?.length ?? 0)),
            gap: '2xl',
            phoneLayout: 'two-up',
          },
          (c.items ?? []).map((item) =>
            stack(
              { gap: 'lg', align: 'center' },
              [
                image(portraitOf(item), { aspect: '1/1', radius: 'pill' }, SLOTS.itemImage),
                stack({ gap: '2xs', align: 'center' }, [
                  text(
                    SLOTS.itemTitle,
                    item.title,
                    'h3',
                    { textAlign: 'center' },
                    { tablet: { textStyle: 'lead' }, phone: { textStyle: 'body' } },
                  ),
                  text(SLOTS.itemMeta, item.meta, 'small', {
                    color: { token: 'muted' },
                    textAlign: 'center',
                  }),
                  text(SLOTS.itemText, item.text, 'small', {
                    color: { token: 'muted' },
                    textAlign: 'center',
                    measure: 36,
                  }),
                ]),
              ],
              SLOTS.item,
            ),
          ),
          SLOTS.items,
          { tablet: { columns: 4, gap: 'lg' }, phone: { gap: 'lg' } },
        ),
      ]),
  },
  {
    id: 'team.split',
    kind: 'team',
    label: 'Side Intro',
    blurb: 'An intro on the left, portraits two across beside it.',
    goodFor: 'A small team with a paragraph about them.',
    build: (c) =>
      section({ width: 'wide' }, [
        row(
          { gap: '4xl', align: 'start' },
          [
            stack({ gap: 'xl', grow: 2 }, [intro(c, { measure: 16 })]),
            stack(
              { direction: 'grid', columns: 2, gap: 'xl', grow: 3, phoneLayout: 'two-up' },
              (c.items ?? []).map((item) =>
                stack(
                  { gap: 'md' },
                  [
                    image(portraitOf(item), { aspect: '1/1' }, SLOTS.itemImage),
                    stack({ gap: '2xs' }, [name(item), role(item), bio(item)]),
                  ],
                  SLOTS.item,
                ),
              ),
              SLOTS.items,
              { phone: { gap: 'md' } },
            ),
          ],
          undefined,
          { tablet: { direction: 'column', gap: '2xl' } },
        ),
      ]),
  },
  {
    id: 'team.feature',
    kind: 'team',
    label: 'Lead and List',
    blurb: 'One person large, the rest listed beside them.',
    goodFor: 'A founder or a lead, with the team beside them.',
    build: (c) => {
      const [lead, ...rest] = c.items ?? [];
      return section({ gap: '3xl', width: 'wide' }, [
        intro(c, { measure: 20 }),
        // The list sits at the foot of the lead's portrait, level with their name.
        row(
          { gap: '4xl', align: 'stretch' },
          [
            lead
              ? stack(
                  { gap: 'md', grow: 2 },
                  [
                    image(portraitOf(lead), { aspect: '4/5' }, SLOTS.itemImage, {
                      phone: { aspect: '1/1' },
                    }),
                    stack({ gap: '2xs' }, [
                      text(SLOTS.itemTitle, lead.title, 'h2'),
                      role(lead),
                      bio(lead),
                    ]),
                  ],
                  SLOTS.item,
                )
              : null,
            rest.length
              ? stack({ gap: 'lg', grow: 3, justify: 'end' }, [
                  ...rest.flatMap((item) => [
                    divider(),
                    row(
                      { gap: 'lg', align: 'center' },
                      [
                        image(
                          portraitOf(item),
                          { imageWidth: 88, aspect: '1/1', radius: 'pill' },
                          SLOTS.itemImage,
                          {
                            phone: { imageWidth: 56 },
                          },
                        ),
                        stack({ gap: '2xs', grow: 1 }, [name(item), role(item), bio(item)]),
                      ],
                      SLOTS.item,
                      { phone: { direction: 'row', gap: 'md' } },
                    ),
                  ]),
                  divider(),
                ])
              : null,
          ],
          SLOTS.items,
          { tablet: { gap: '2xl' } },
        ),
      ]);
    },
  },
];
