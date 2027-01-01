// Work sections (docs/specs/030-site/section-library.md "Variants"): projects, case studies and things made.
import type { ArtKind, NodeProps, SiteNode } from '@livesites/design/site';
import {
  SLOTS,
  button,
  buttons,
  divider,
  grid,
  image,
  intro,
  row,
  section,
  stack,
  text,
} from '../section-kit';
import type { ItemContent, SectionContent } from '../section-content';
import type { SectionVariant } from '../section-variant';

const ART: readonly ArtKind[] = ['arches', 'peaks', 'grid', 'stripes', 'waves', 'sun'];
const pictureOf = (item: ItemContent, i: number) => item.image ?? { art: ART[i % ART.length]! };

// A lead project's big title steps down to Heading 3 on a phone, where a big type scale's longest word (a place's
// name, which no browser hyphenates) would not fit the column whole.
const title = (item: ItemContent, style: 'h2' | 'h3' = 'h3') =>
  text(
    SLOTS.itemTitle,
    item.title,
    style,
    {},
    style === 'h2' ? { phone: { textStyle: 'h3' } } : undefined,
  );
const meta = (item: ItemContent) =>
  text(SLOTS.itemMeta, item.meta, 'small', { color: { token: 'muted' } });
const blurb = (item: ItemContent, style: 'body' | 'small' = 'body') =>
  text(SLOTS.itemText, item.text, style, { color: { token: 'muted' }, measure: 52 });

// A project: every layout's item is made here, so each carries the project's link the same way (section-library.md "A
// project's link"), which the renderer draws.
const project = (item: ItemContent, props: NodeProps, parts: (SiteNode | null)[]) =>
  stack({ ...props, ...(item.link ? { link: item.link } : {}) }, parts, SLOTS.item);

// The heading on the left, the section's own button (if any) on the right.
const header = (c: SectionContent) =>
  row({ gap: 'xl', align: 'end', justify: 'between' }, [
    intro(c, { measure: 20 }),
    buttons([button(c.buttons?.[0], 'secondary')]),
  ]);

// A project as a ruled row: meta, a big title, a line and, if it has one, a small picture, which steps out below
// Desktop. Index Rows draws only a project's own picture (`item.image`): with none the row is words alone (a CV's
// jobs, a programme, a list of essays), never built-in art standing in.
const indexRow = (item: ItemContent, picture = item.image): SiteNode =>
  project(item, { gap: 'lg' }, [
    divider(),
    row(
      { gap: 'xl', align: 'start' },
      [
        stack({ grow: 1, gap: 'none' }, [meta(item)]),
        stack({ grow: 3, gap: 'none' }, [title(item, 'h2')]),
        stack({ grow: 2, gap: 'none' }, [blurb(item)]),
        image(picture, { grow: 1, aspect: '4/3' }, SLOTS.itemImage, {
          tablet: { hidden: true },
        }),
      ],
      undefined,
      { tablet: { gap: 'lg' } },
    ),
  ]);

export const WORK_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'work.grid',
    kind: 'work',
    label: 'Grid',
    blurb: 'Projects as pictures in a grid.',
    goodFor: 'Projects shown by their pictures.',
    build: (c) =>
      section({ gap: '3xl', width: 'wide' }, [
        header(c),
        grid(
          2,
          { gap: '2xl' },
          (c.items ?? []).map((item, i) =>
            project(item, { gap: 'md' }, [
              image(pictureOf(item, i), { aspect: '4/3' }, SLOTS.itemImage),
              stack({ gap: 'xs' }, [meta(item), title(item), blurb(item)]),
            ]),
          ),
          SLOTS.items,
          { tablet: { gap: 'xl' } },
        ),
      ]),
  },
  {
    id: 'work.index',
    kind: 'work',
    label: 'Index Rows',
    blurb: 'Projects as rows, one under another.',
    goodFor: 'A long list of projects, read by name.',
    build: (c) =>
      section({ gap: '3xl', width: 'wide' }, [
        header(c),
        stack(
          { gap: 'xl' },
          [...(c.items ?? []).map((item) => indexRow(item)), divider()],
          SLOTS.items,
        ),
      ]),
  },
  {
    id: 'work.feature',
    kind: 'work',
    label: 'Feature',
    blurb: 'One project large, the next two smaller.',
    goodFor: 'Three projects, the first the best.',
    build: (c) => {
      const items = c.items ?? [];
      const [lead, ...others] = items;
      const side = others.slice(0, 2);
      const rest = others.slice(2);
      const small = (item: ItemContent, i: number) =>
        project(item, { gap: 'sm' }, [
          image(pictureOf(item, i), { aspect: '16/9' }, SLOTS.itemImage),
          stack({ gap: '2xs' }, [title(item), meta(item)]),
          blurb(item, 'small'),
        ]);
      return section({ gap: '3xl', width: 'wide' }, [
        header(c),
        stack(
          { gap: '3xl' },
          [
            lead
              ? row(
                  { gap: 'xl', align: 'start' },
                  [
                    project(lead, { gap: 'md', grow: 3 }, [
                      image(pictureOf(lead, 0), { aspect: '5/4' }, SLOTS.itemImage, {
                        phone: { aspect: '4/3' },
                      }),
                      stack({ gap: 'xs' }, [title(lead, 'h2'), meta(lead)]),
                      blurb(lead),
                    ]),
                    // At Tablet a side column is too narrow for a heading's words in a big type scale: the side
                    // projects go under the lead, two up, and stack again on a phone.
                    side.length
                      ? stack(
                          { gap: 'xl', grow: 2 },
                          side.map((item, i) => small(item, i + 1)),
                          undefined,
                          {
                            tablet: { direction: 'row', gap: 'lg', equalHeight: true },
                            phone: { direction: 'column', gap: 'xl' },
                          },
                        )
                      : null,
                  ],
                  undefined,
                  { tablet: { gap: 'xl', direction: 'column' } },
                )
              : null,
            rest.length
              ? stack({ gap: 'xl' }, [
                  ...rest.map((item, i) => indexRow(item, pictureOf(item, i + 3))),
                  divider(),
                ])
              : null,
          ],
          SLOTS.items,
        ),
      ]);
    },
  },
  {
    id: 'work.carousel',
    kind: 'work',
    label: 'Swipe Row',
    blurb: 'Projects in a row you swipe sideways.',
    goodFor: 'More projects than a page should stack.',
    build: (c) =>
      section({ gap: '2xl', width: 'wide' }, [
        header(c),
        // Up to four across at Desktop (more wrap to a new row), two at Tablet, a row to swipe on a phone.
        grid(
          Math.max(1, Math.min(4, c.items?.length ?? 0)),
          { gap: 'lg', align: 'start', phoneLayout: 'swipe' },
          (c.items ?? []).map((item, i) =>
            project(item, { gap: 'md' }, [
              image(pictureOf(item, i), { aspect: '3/4' }, SLOTS.itemImage, {
                tablet: { aspect: '4/3' },
                phone: { aspect: '4/5' },
              }),
              stack({ gap: '2xs' }, [title(item), meta(item)]),
              blurb(item, 'small'),
            ]),
          ),
          SLOTS.items,
          { tablet: { columns: 2, gap: 'xl' } },
        ),
      ]),
  },
  {
    id: 'work.cases',
    kind: 'work',
    label: 'Case Studies',
    blurb: 'Each project a picture joined to its story on a panel.',
    goodFor: 'Two to four projects, each with its story told.',
    // Each project one tinted panel: the picture flush to one edge, its meta, title and story padded beside it, the
    // sides turning panel by panel. On a phone the picture heads the panel.
    build: (c) =>
      section({ gap: '3xl', width: 'wide' }, [
        header(c),
        stack(
          { gap: 'lg' },
          (c.items ?? []).map((item, i) =>
            project(
              item,
              {
                direction: 'row',
                gap: 'none',
                align: 'stretch',
                background: { token: 'surface' },
                radius: 'theme',
                ...(i % 2 ? { reverse: true } : {}),
              },
              [
                image(
                  pictureOf(item, i),
                  { grow: 4, aspect: '4/3', radius: 'none' },
                  SLOTS.itemImage,
                ),
                stack(
                  { gap: 'lg', grow: 3, padding: '3xl', justify: 'center' },
                  [
                    text(SLOTS.itemMeta, item.meta, 'eyebrow', { color: { token: 'accent' } }),
                    title(item, 'h2'),
                    text(SLOTS.itemText, item.text, 'lead', {
                      color: { token: 'muted' },
                      measure: 40,
                    }),
                  ],
                  undefined,
                  { tablet: { padding: '2xl' }, phone: { padding: 'xl', gap: 'md' } },
                ),
              ],
            ),
          ),
          SLOTS.items,
          { phone: { gap: 'md' } },
        ),
      ]),
  },
  {
    id: 'work.showcase',
    kind: 'work',
    label: 'Showcase',
    blurb: 'Projects one under another, each on the full width.',
    goodFor: 'A few projects, each with a picture worth seeing large.',
    build: (c) =>
      section({ gap: '3xl', width: 'wide' }, [
        header(c),
        stack(
          { gap: '4xl' },
          (c.items ?? []).map((item, i) =>
            project(item, { gap: 'lg' }, [
              image(pictureOf(item, i), { aspect: '21/9' }, SLOTS.itemImage, {
                tablet: { aspect: '16/9' },
                phone: { aspect: '4/3' },
              }),
              row(
                { gap: 'xl', align: 'start', justify: 'between' },
                [
                  stack({ gap: 'xs', grow: 1 }, [title(item, 'h2'), meta(item)]),
                  stack({ gap: 'none', grow: 1 }, [
                    text(SLOTS.itemText, item.text, 'lead', {
                      color: { token: 'muted' },
                      measure: 44,
                    }),
                  ]),
                ],
                undefined,
                { tablet: { gap: 'lg' } },
              ),
            ]),
          ),
          SLOTS.items,
          { phone: { gap: '2xl' } },
        ),
      ]),
  },
];
