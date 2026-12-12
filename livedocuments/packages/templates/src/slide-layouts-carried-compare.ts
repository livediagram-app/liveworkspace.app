// Slide copies of infographic layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Work Tracker 1728): the
// slide catalogue's own builders for its Detail layouts, copied from the infographic ones they began as so each
// mode owns its layouts and a change to one never moves the other. Each stays until its category's card rebuilds it.
import type { Element } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';

function comparison(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Before and after', 'What changed when we switched.');
  const gap = u * 6;
  const colW = (W - gap) / 2;
  const verdictH = u * 18;
  const rowsTop = head.top + u * 18;
  // The rows share the column down to the verdict, their type growing with the room.
  const rowH = (H - verdictH - u * 6 - rowsTop) / 3;
  const icon = Math.min(u * 10, rowH * 0.6);
  const lineSize = rowH > u * 24 ? 'lg' : 'md';
  const column = (x: number, title: string, iconId: string, lines: string[]) => [
    k.shape('square', x, head.top, colW, u * 12, {
      label: title,
      textBold: true,
      textSize: 'lg',
      borderRadius: 'md',
    }),
    ...lines.flatMap((line, i) => {
      const y = rowsTop + i * rowH;
      return [
        k.shape('icon', x, y, icon, icon, { iconId }),
        k.text(x + icon + u * 4, y, colW - icon - u * 4, rowH - u * 2, line, {
          textSize: lineSize,
        }),
      ];
    }),
  ];
  return [
    ...head.els,
    ...column(0, 'Before', 'clock', [
      'Hours of manual work',
      'Data in five places',
      'Answers next week',
    ]),
    ...column(colW + gap, 'After', 'check-circle', [
      'Done in minutes',
      'One source of truth',
      'Answers right now',
    ]),
    k.callout(0, H - verdictH, W, verdictH, {
      pageTitle: 'The verdict',
      label: 'Sum up the difference in one sentence.',
      textSize: 'md',
    }),
  ];
}

export const slideComparison = (b: LayoutBox): Element[] => comparison(kit(b));
