// The weight and CSS font a label is set in (livedocuments docs/specs/020-import-export/export-fidelity.md "A label is
// set at the canvas's weight", Work Tracker 1769): one definition the canvas's numbers, every export and a layout's
// line count share, so a line breaks on the same words in each. The canvas sets a box's one-line label in its medium
// weight (`labelTypographyClass`, 500), a bold one at 700 (`labelTextStyleCss`) and a sticky's writing at the regular
// weight; a text's own weight (`fontWeight`, wordmark type) wins over all three.
import { EXPORT_DEFAULT_FONT } from './svg-render-labels';

export const LABEL_REGULAR_WEIGHT = 400;
export const LABEL_MEDIUM_WEIGHT = 500;
export const LABEL_BOLD_WEIGHT = 700;

/** The weight the canvas sets a label in: its own, else bold's, else a sticky's regular or a box's medium. */
export function labelWeight(
  el: { textBold?: boolean; fontWeight?: number },
  multiline = false,
): number {
  if (el.fontWeight) return el.fontWeight;
  if (el.textBold) return LABEL_BOLD_WEIGHT;
  return multiline ? LABEL_REGULAR_WEIGHT : LABEL_MEDIUM_WEIGHT;
}

/** The CSS font a label is measured and painted in: weight, style, size and face (the UI sans when unset). */
export function labelCssFont(font: {
  weight: number;
  italic?: boolean;
  px: number;
  family?: string;
}): string {
  return `${font.weight} ${font.italic ? 'italic ' : ''}${font.px}px ${font.family ?? EXPORT_DEFAULT_FONT}`;
}
