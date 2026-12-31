// A Features item's words (docs/specs/030-site/section-library.md "A feature's subtitle and detail"): its title and its
// text, with the subtitle under the title and the detail (dates, a price) where the section's Details Sit says. An
// item with neither is the title over the text and nothing else, exactly as one was before they existed.
import type { FeatureDetails, NodeProps, SiteNode } from '@livesites/design/site';
import { SLOTS, row, stack, text } from '../section-kit';
import type { ItemContent, SectionContent } from '../section-content';

type Style = NonNullable<NodeProps['textStyle']>;

export type FeatureWords = {
  /** The group's own props (its gap, its share of a row). */
  group: NodeProps;
  title: { style: Style; props?: NodeProps };
  text: { style: Style; props?: NodeProps };
  /** The item stands on the accent: its quiet words keep the ink it is in. */
  onAccent?: boolean;
  /** Where its column is too narrow for a detail Beside the title, which drops under it: from Tablet, or (four across)
   *  at every size. A phone's always does. */
  narrow?: 'tablet' | 'always';
  /** Its column has room for one of the details' own (Side List alone; the rest set them above instead). */
  column?: boolean;
};

/** The most letters a detail Beside its title is kept on one line at ("2018 to 2022"). */
const SHORT_DETAIL = 16;

/** The detail an item draws: none where it is kept hidden, which only a person or an agent's words bring out. */
export const detailOf = (item: ItemContent) => (item.metaHidden ? undefined : item.meta);

export function featureWords(c: SectionContent, item: ItemContent, w: FeatureWords): SiteNode {
  const quiet: NodeProps = w.onAccent ? {} : { color: { token: 'muted' } };
  const detail = detailOf(item);
  const sits: FeatureDetails = c.look?.details ?? 'above';
  const inColumn = sits === 'column' && !!w.column && (c.items ?? []).some(detailOf);
  const short = !!detail && detail.length <= SHORT_DETAIL;
  const meta = text(SLOTS.itemMeta, detail, 'small', {
    ...quiet,
    ...(sits === 'beside' && w.narrow !== 'always' && short ? { nowrap: true } : {}),
  });
  const title = text(SLOTS.itemTitle, item.title, w.title.style, w.title.props);
  const under = [
    text(
      SLOTS.itemSubtitle,
      item.subtitle,
      'body',
      w.text.props?.measure ? { measure: w.text.props.measure } : {},
    ),
    text(SLOTS.itemText, item.text, w.text.style, w.text.props),
  ];
  if (inColumn) {
    const { grow, ...group } = w.group;
    // The details line up down the section; an item with none keeps the column's room, so its words stay in line.
    return row(
      { gap: 'lg', align: 'baseline', ...(grow ? { grow } : {}) },
      [
        stack(
          { gap: 'none', grow: 1 },
          [meta],
          undefined,
          meta ? undefined : { phone: { hidden: true } },
        ),
        stack({ ...group, grow: 3 }, [title, ...under]),
      ],
      undefined,
      { phone: { gap: group.gap ?? 'xs' } },
    );
  }
  if (sits === 'beside' && meta && title && w.narrow === 'always')
    return stack(w.group, [stack({ gap: '2xs' }, [title, meta]), ...under]);
  if (sits === 'beside' && meta && title)
    return stack(w.group, [
      row(
        { gap: 'md', align: 'baseline', justify: 'between' },
        [title, meta],
        undefined,
        w.narrow
          ? { tablet: { direction: 'column', align: 'start', gap: '2xs' } }
          : { phone: { gap: '2xs' } },
      ),
      ...under,
    ]);
  return stack(w.group, [meta, title, ...under]);
}
