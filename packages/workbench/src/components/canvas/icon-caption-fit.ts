// An icon element's caption on the canvas (docs/specs/010-palette/technology-icons.md "The caption reads in whole
// words"): laid out in whole words with the one helper every export uses (fitIconCaption), so "Confluence" steps down
// a size rather than breaking into "Confluenc" / "e", and the canvas and the export break a caption at the same words.
import { iconCaptionBand } from '@liveworkspace/model-core/icon-size';
import { labelFontPx } from '@liveworkspace/model-core/label-font';
import { hasRichFormatting, type TextRun } from '@liveworkspace/model-core/rich-text';
import type { TextSize } from '@liveworkspace/model-core/basics';
import {
  fitIconCaption,
  laneTitleMeasure,
} from '@liveworkspace/element-model/svg-render-primitives';

type CaptionedIcon = {
  x: number;
  y: number;
  width: number;
  height: number;
  textAlignX?: 'left' | 'center' | 'right';
  textAlignY?: 'top' | 'middle' | 'bottom';
  textBold?: boolean;
  textItalic?: boolean;
  richText?: TextRun[];
};

/** How a caption is shown: its laid-out text and px (null when it is drawn as typed), and the class for its band. */
export type IconCaptionFit = { text: string; px: number } | null;

// Laid-out captions by (caption, font, room): an icon re-renders on every drag and select, and measuring is the costly
// part. Bounded, oldest out first.
const CAP = 256;
const laidOut = new Map<string, { text: string; px: number }>();

/** Test hook: empties the laid-out caption cache. */
export function clearIconCaptionCache(): void {
  laidOut.clear();
}

function pageMeasure(bold: boolean, italic: boolean, fontFamily: string | undefined) {
  const family =
    fontFamily ??
    ((typeof document !== 'undefined' && getComputedStyle(document.body).fontFamily) || undefined);
  return (px: number) => laneTitleMeasure(px, bold, italic, family);
}

/**
 * A plain caption at rest, laid out in whole words in its band's room (the band less the label's padding each side).
 * Null while it is typed, at the Scale size (which fits the box itself), or when it carries formatting (its runs are
 * drawn by the rich label, kept whole by `iconCaptionBandClass`).
 */
export function iconCaptionFit(
  el: CaptionedIcon,
  label: string,
  textSize: TextSize,
  padding: number,
  isEditing: boolean,
  fontFamily: string | undefined,
  measureAt?: (px: number) => (s: string) => number,
): IconCaptionFit {
  if (isEditing || textSize === 'scale' || !label.trim() || hasRichFormatting(el.richText)) {
    return null;
  }
  const room = Math.max(0, iconCaptionBand(el).width - 2 * padding);
  const px = labelFontPx(textSize);
  const bold = !!el.textBold;
  const italic = !!el.textItalic;
  // Only the page's own measure is cached; a measure handed in (a test's) always lays out afresh.
  const key = measureAt
    ? null
    : `${room}\u0000${px}\u0000${bold ? 1 : 0}${italic ? 1 : 0}\u0000${fontFamily ?? ''}\u0000${label}`;
  const hit = key === null ? undefined : laidOut.get(key);
  if (hit) return hit;
  const fit = fitIconCaption(label, room, px, measureAt ?? pageMeasure(bold, italic, fontFamily));
  const result = { text: fit.lines.join('\n'), px: fit.px };
  if (key !== null) {
    if (laidOut.size >= CAP) laidOut.delete(laidOut.keys().next().value as string);
    laidOut.set(key, result);
  }
  return result;
}

/** The caption band's class: a laid-out caption keeps its lines as given; any other keeps its words whole. */
export function iconCaptionBandClass(band: string, fit: IconCaptionFit): string {
  return `${band} ${fit ? '[&>div>div]:whitespace-pre' : '[&_*]:[overflow-wrap:normal]'}`;
}

/** The size a caption draws at: its own preset unless the fit stepped it down to an exact px. */
export function iconCaptionTextSize(fit: IconCaptionFit, textSize: TextSize): TextSize {
  return fit && fit.px !== labelFontPx(textSize) ? fit.px : textSize;
}
