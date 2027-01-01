// Contact sections (docs/specs/030-site/section-library.md "Contact"): where to find the studio, and a form to write.
import type { NodeProps, SiteNode } from '@livesites/design/site';
import {
  SLOTS,
  button,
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
import type { SectionVariant } from '../section-variant';
import type { ItemContent, SectionContent } from '../section-content';

const KINDS = ['text', 'email', 'textarea', 'select'] as const;
type FieldKind = (typeof KINDS)[number];
const kindOf = (meta: string | undefined): FieldKind => KINDS.find((k) => k === meta) ?? 'text';

const field = (f: ItemContent): SiteNode =>
  node('field', SLOTS.field, {
    text: f.title || 'Field',
    fieldKind: kindOf(f.meta),
    ...(f.text ? { placeholder: f.text } : {}),
    grow: 1,
  });

// Short fields side by side in pairs, a message box across the whole form; the order is kept.
function fieldRows(fields: ItemContent[]): SiteNode[] {
  const out: SiteNode[] = [];
  let pair: SiteNode[] = [];
  const flush = () => {
    if (pair.length === 1) out.push(pair[0]!);
    if (pair.length > 1) out.push(row({ gap: 'md' }, pair, 'Fields'));
    pair = [];
  };
  for (const f of fields) {
    if (kindOf(f.meta) === 'textarea') {
      flush();
      out.push(field(f));
    } else {
      pair.push(field(f));
      if (pair.length === 2) flush();
    }
  }
  flush();
  return out;
}

/** The form: its fields, then a full-width send button. Nothing when it has neither. */
export function form(
  c: SectionContent,
  props: NodeProps,
  paired: boolean,
  overrides?: SiteNode['overrides'],
): SiteNode | null {
  const fields = c.fields ?? [];
  const send = button(c.buttons?.[0] ?? (fields.length ? { text: 'Send' } : undefined));
  if (!fields.length && !send) return null;
  return stack(
    { gap: 'lg', align: 'stretch', ...props },
    [...(paired ? fieldRows(fields) : fields.map(field)), send],
    'Form',
    overrides,
  );
}

// A detail: an icon in a soft disc, its label over its value.
export const detail = (item: ItemContent, onSurface = false) =>
  row(
    { gap: 'md', align: 'start' },
    [
      icon(item.icon, {
        padding: 'sm',
        radius: 'pill',
        background: { token: onSurface ? 'background' : 'surface' },
      }),
      stack({ gap: '2xs' }, [
        text(SLOTS.itemTitle, item.title, 'eyebrow', { color: { token: 'muted' } }),
        text(SLOTS.itemText, item.text, 'lead'),
      ]),
    ],
    SLOTS.item,
    { phone: { direction: 'row' } },
  );

export const CONTACT_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'contact.split',
    kind: 'contact',
    label: 'Details and Form',
    blurb: 'Address and hours beside a message form.',
    goodFor: 'Most contact pages: details and a form together.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide' }, [
        row(
          { gap: '4xl', align: 'start' },
          [
            stack({ gap: '2xl', grow: 1 }, [
              intro(c, { measure: 16 }),
              stack(
                { gap: 'lg' },
                (c.items ?? []).map((item) => detail(item)),
                SLOTS.items,
              ),
              text(SLOTS.note, c.note, 'small', { color: { token: 'muted' } }),
            ]),
            form(
              c,
              { grow: 1, padding: '2xl', background: { token: 'surface' }, radius: 'theme' },
              true,
              { phone: { padding: 'lg' } },
            ),
          ],
          undefined,
          { tablet: { direction: 'column', gap: '2xl' } },
        ),
      ]),
  },
  {
    id: 'contact.form',
    kind: 'contact',
    label: 'Form',
    blurb: 'A message form, centred on its own.',
    goodFor: 'One form with nothing beside it.',
    build: (c) =>
      section({ spacing: 'normal', width: 'narrow', align: 'center', gap: '2xl' }, [
        intro(c, { align: 'center', measure: 18 }),
        form(c, {}, true),
        c.items?.length
          ? row(
              { gap: '2xl', justify: 'center', wrap: true },
              c.items.map((item) =>
                stack(
                  { gap: '2xs', align: 'center' },
                  [
                    text(SLOTS.itemTitle, item.title, 'eyebrow', { color: { token: 'muted' } }),
                    text(SLOTS.itemText, item.text, 'body'),
                  ],
                  SLOTS.item,
                ),
              ),
              SLOTS.items,
              { phone: { gap: 'lg' } },
            )
          : null,
        text(SLOTS.note, c.note, 'small', { color: { token: 'muted' }, textAlign: 'center' }),
      ]),
  },
  {
    id: 'contact.details',
    kind: 'contact',
    label: 'Details',
    blurb: 'Ways to get in touch as cards, under a picture.',
    goodFor: 'Several ways to get in touch and no form.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide', gap: '2xl' }, [
        row(
          { gap: '3xl', align: 'center' },
          [
            stack({ gap: 'xl', grow: 1 }, [
              intro(c, { measure: 14 }),
              c.buttons?.[0] ? row({ gap: 'sm' }, [button(c.buttons[0])], 'Buttons') : null,
            ]),
            image(c.image ?? { art: 'arches' }, { grow: 1, aspect: '4/3' }),
          ],
          undefined,
          { tablet: { gap: '2xl' } },
        ),
        grid(
          3,
          { gap: 'md' },
          (c.items ?? []).map((item) =>
            stack(
              { gap: 'lg', padding: 'xl', background: { token: 'surface' }, radius: 'theme' },
              [
                icon(item.icon, {
                  padding: 'sm',
                  radius: 'pill',
                  background: { token: 'background' },
                }),
                stack({ gap: '2xs' }, [
                  text(SLOTS.itemTitle, item.title, 'eyebrow', { color: { token: 'muted' } }),
                  text(SLOTS.itemText, item.text, 'body'),
                ]),
              ],
              SLOTS.item,
              { tablet: { padding: 'lg', gap: 'md' } },
            ),
          ),
          SLOTS.items,
        ),
        text(SLOTS.note, c.note, 'small', { color: { token: 'muted' } }),
      ]),
  },
  {
    id: 'contact.panel',
    kind: 'contact',
    label: 'Accent Panel',
    blurb: 'Details on an accent panel joined to the form.',
    goodFor: 'A form that should stand out, with the details beside it.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide' }, [
        row(
          { gap: 'none', align: 'stretch', radius: 'theme', background: { token: 'surface' } },
          [
            stack(
              {
                gap: '2xl',
                grow: 2,
                padding: '3xl',
                justify: 'between',
                background: { token: 'accent' },
                color: { token: 'accent-ink' },
              },
              [
                stack({ gap: 'md' }, [
                  text(SLOTS.eyebrow, c.eyebrow, 'eyebrow'),
                  text(SLOTS.heading, c.heading, 'h2', { measure: 16 }),
                  text(SLOTS.body, c.body, 'body', { measure: 40 }),
                ]),
                // The details in the panel's ink: a plain icon, the label over the value.
                stack(
                  { gap: 'lg' },
                  (c.items ?? []).map((item) =>
                    row(
                      { gap: 'md', align: 'start' },
                      [
                        icon(item.icon, { color: { token: 'accent-ink' } }),
                        stack({ gap: '2xs' }, [
                          text(SLOTS.itemTitle, item.title, 'eyebrow'),
                          text(SLOTS.itemText, item.text, 'body'),
                        ]),
                      ],
                      SLOTS.item,
                      { phone: { direction: 'row' } },
                    ),
                  ),
                  SLOTS.items,
                ),
                text(SLOTS.note, c.note, 'small'),
              ],
              undefined,
              { tablet: { padding: '2xl' }, phone: { padding: 'xl' } },
            ),
            form(c, { grow: 3, padding: '3xl', justify: 'center' }, true, {
              tablet: { padding: '2xl' },
              phone: { padding: 'xl' },
            }),
          ],
          undefined,
          { tablet: { direction: 'column' } },
        ),
      ]),
  },
  {
    id: 'contact.picture',
    kind: 'contact',
    label: 'With Picture',
    blurb: 'A tall picture beside the form and the details.',
    goodFor: 'A place people visit, shown beside the form.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide' }, [
        row(
          { gap: '4xl', align: 'stretch' },
          [
            image(c.image ?? { art: 'grid' }, { grow: 1, aspect: '3/4' }, SLOTS.image, {
              tablet: { hidden: true },
            }),
            stack({ gap: '2xl', grow: 1, justify: 'center' }, [
              intro(c, { measure: 18 }),
              form(c, {}, true),
              c.items?.length
                ? row(
                    { gap: 'xl', wrap: true },
                    c.items.map((item) =>
                      stack(
                        { gap: '2xs' },
                        [
                          text(SLOTS.itemTitle, item.title, 'eyebrow', {
                            color: { token: 'muted' },
                          }),
                          text(SLOTS.itemText, item.text, 'small'),
                        ],
                        SLOTS.item,
                      ),
                    ),
                    SLOTS.items,
                    { phone: { direction: 'column', gap: 'md' } },
                  )
                : null,
              text(SLOTS.note, c.note, 'small', { color: { token: 'muted' } }),
            ]),
          ],
          undefined,
          { tablet: { gap: '2xl' } },
        ),
      ]),
  },
  {
    id: 'contact.directory',
    kind: 'contact',
    label: 'Directory',
    blurb: 'Each way to reach you on its own line, set large.',
    goodFor: 'A few addresses, numbers or teams, and no form.',
    build: (c) =>
      section({ spacing: 'normal', width: 'wide', gap: '3xl' }, [
        intro(c, { measure: 18 }),
        stack(
          { gap: 'xl' },
          [
            ...(c.items ?? []).flatMap((item) => [
              divider(),
              row(
                { gap: '2xl', align: 'center' },
                [
                  row(
                    { gap: 'md', align: 'center', grow: 1 },
                    [
                      icon(item.icon, {
                        padding: 'sm',
                        radius: 'pill',
                        background: { token: 'surface' },
                      }),
                      text(SLOTS.itemTitle, item.title, 'eyebrow', { color: { token: 'muted' } }),
                    ],
                    undefined,
                    { phone: { direction: 'row' } },
                  ),
                  // Stepping down at Tablet and Phone, so an email address keeps its line.
                  stack({ gap: 'none', grow: 3 }, [
                    text(
                      SLOTS.itemText,
                      item.text,
                      'h2',
                      {},
                      { tablet: { textStyle: 'h3' }, phone: { textStyle: 'lead' } },
                    ),
                  ]),
                ],
                SLOTS.item,
                { phone: { gap: 'sm' } },
              ),
            ]),
            divider(),
          ],
          SLOTS.items,
        ),
        text(SLOTS.note, c.note, 'small', { color: { token: 'muted' } }),
      ]),
  },
];
