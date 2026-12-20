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
    blurb: 'Names and roles in rows, no pictures.',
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
];
