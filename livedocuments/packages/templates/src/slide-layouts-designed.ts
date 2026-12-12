// More designed slides (docs/specs/007-editor/pages-mode.md "Slide layouts"): the arrangements a
// slide app offers that the other category files lack, filed in Closing. Several set a picture or a panel to the slide's own edges (a full bleed). Pure builders
// on the slide kit, in units of the slide's height, so a 16:9 and a 4:3 slide both fit.
import type { Element } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { columns, slideHeading, slideType } from './slide-layout-kit';

/** Three people side by side: a round photo, a name, a role and a line on each. */
export function teamThreeSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = slideHeading(k, 'Meet the team');
  const people = [
    ['Alex Morgan', 'Product', 'Turns questions into plans.'],
    ['Jordan Lee', 'Design', 'Makes the complex feel simple.'],
    ['Priya Shah', 'Engineering', 'Ships it, and keeps it running.'],
  ] as const;
  const cols = columns(W, people.length, u * 8);
  // As large as the column holds, the whole group (photo, name, role and line) centred down the
  // room under the title.
  const d = Math.min(u * 44, cols[0]!.size * 0.82);
  const groupH = d + u * 27;
  const y = head.top + Math.max(0, (H - head.top - groupH) / 2);
  const center = { textAlignX: 'center' } as const;
  return [
    ...head.els,
    ...cols.flatMap(({ at, size }, i) => {
      const [name, role, line] = people[i]!;
      return [
        { ...k.image(at + (size - d) / 2, y, d, d), borderRadius: 'full' as const },
        k.text(at, y + d + u * 4, size, u * 8, name, {
          ...slideType(k, 4.6),
          ...center,
          textBold: true,
        }),
        k.text(at, y + d + u * 12, size, u * 6, role, { ...slideType(k, 3.4), ...center }),
        k.text(at, y + d + u * 19, size, u * 8, line, {
          ...slideType(k, 3.2),
          ...center,
        }),
      ];
    }),
  ];
}
