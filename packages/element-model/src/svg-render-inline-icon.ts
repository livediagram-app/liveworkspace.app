// A shape's inline icon in an export (docs/specs/008-canvas/canvas-and-palette.md "Icons inside shapes"): the glyph a box
// wears beside (or above / below) its label, as the canvas lays it out in ShapeInlineIconLayout. The canvas drew it
// and every export left it out, so a flowchart template's cart and card glyphs, and an agent's preview, came out
// bare. The metrics are shared with the canvas so the two agree on where the icon is.

import { labelFontPx } from '@liveworkspace/model-core/label-font';
import { SHAPE_MARKER_FILL, type ShapeMarker } from '@liveworkspace/model-core/shape-marker';
import { labelMeasure, r2, wrapLabel, xmlEscape } from './svg-render-primitives';
import type { ExportIconArt } from './export-shape';
import { exportRunMeasure, wrapExportRuns, type ExportLabel } from './svg-render-labels';
import { svgIconShape } from './svg-render-image-icon';
import type { IconPosition, ShapeElement, TextSize } from './element';

/**
 * The inline icon layout's sizes, shared with the canvas (ShapeInlineIconLayout) and the element indicators'
 * content estimate (docs/specs/008-canvas/element-indicators.md) so all agree on where the icon is.
 */
export function inlineIconMetrics(
  // Its `textScale` (a shape a page re-fit scaled, docs/specs/007-editor/pages-mode.md "Sizes") scales a fixed size,
  // so the glyph, which follows the label, shrinks with the words.
  element: { width: number; height: number; textScale?: number },
  label: string,
  textSize: TextSize,
): { fontSize: number; iconSize: number; elementIconSize: number } {
  // Fixed sizes are the label's own; 'scale' has no fixed px, so a reasonable size follows the box.
  const fontSize =
    textSize === 'scale'
      ? Math.max(12, Math.min(element.height * 0.26, 26))
      : labelFontPx(textSize) * (element.textScale ?? 1);
  // Element-proportional size: a fraction of the shorter side, clamped so it's neither a speck nor dominant. The
  // ceiling, and the size itself for an icon with no label.
  const elementIconSize = Math.max(
    16,
    Math.min(Math.min(element.width, element.height) * 0.32, 48),
  );
  // With a label the glyph follows the label's size, still capped by the box so it can't overflow a small shape.
  const iconSize = label.trim()
    ? Math.max(16, Math.min(fontSize * 1.6, elementIconSize))
    : elementIconSize;
  return { fontSize, iconSize, elementIconSize };
}

/** The gap between the inline icon and its label. */
export function inlineIconGap(iconSize: number, row: boolean): number {
  return row ? Math.max(8, Math.round(iconSize * 0.32)) : Math.round(iconSize * 0.2);
}

// A status marker's fixed sizes (px); 'scale' follows the label's font size instead.
const MARKER_FIXED_PX: Record<string, number> = { sm: 12, md: 18, lg: 26 };

/** A status marker's size and its gap to the label (docs/specs/009-elements/shape-markers.md), shared with the canvas. */
export function inlineMarkerMetrics(
  markerSize: string | undefined,
  { fontSize, elementIconSize }: { fontSize: number; elementIconSize: number },
): { size: number; gap: number } {
  const size =
    MARKER_FIXED_PX[markerSize ?? 'scale'] ??
    Math.max(10, Math.min(fontSize * 1.1, elementIconSize));
  return { size, gap: Math.max(4, Math.round(size * 0.4)) };
}

// The marker as ShapeMarkerGlyph draws it, its 24-unit glyph placed at a point.
function svgShapeMarker(
  marker: ShapeMarker,
  x: number,
  y: number,
  size: number,
  color: string,
): string {
  const fill = SHAPE_MARKER_FILL[marker];
  const ink = xmlEscape(color);
  const square = '<rect x="3.5" y="3.5" width="17" height="17" rx="4"';
  const glyph = fill
    ? `<circle cx="12" cy="12" r="8" fill="${fill}"/>`
    : marker === 'checkbox-unchecked'
      ? `${square} fill="none" stroke="${ink}" stroke-width="2.5"/>`
      : `${square} fill="${ink}" stroke="${ink}" stroke-width="2.5"/>` +
        '<path d="M7.5 12.5 L10.5 15.5 L16.5 8.5" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>';
  return `<g transform="translate(${r2(x)} ${r2(y)}) scale(${size / 24})">${glyph}</g>`;
}

// The line height a wrapped export label sets at, as svgWrappedLabel does.
const LINE_EM = 1.2;

// The icon's and the status marker's markup, and the label moved aside for them: one group of icon, marker and text,
// aligned in the box as the label alone would be. The marker hugs the text whichever side the icon keeps. Without a
// label the icon and marker sit alone where the label would have.
export function inlineIconLayout(
  el: ShapeElement & { marker?: ShapeMarker; markerSize?: string },
  label: ExportLabel | null,
  art: ExportIconArt | undefined,
  stroke: string,
  textSize: TextSize,
): { icon: string; label: ExportLabel | null } {
  const position: IconPosition = el.iconPosition ?? 'left';
  const row = !art || position === 'left' || position === 'right';
  const iconFirst = position === 'left' || position === 'above';
  const metrics = inlineIconMetrics(el, label?.text ?? '', textSize);
  const iconSize = art ? metrics.iconSize : 0;
  const gap = art ? inlineIconGap(iconSize, row) : 0;
  const mark = el.marker ? inlineMarkerMetrics(el.markerSize, metrics) : { size: 0, gap: 0 };
  // What the marker takes before the text.
  const lead = mark.size + mark.gap;
  const drawIcon = (x: number, y: number) =>
    art
      ? svgIconShape({ ...el, x, y, width: iconSize, height: iconSize, label: '' }, art, stroke)
      : '';
  // Centred on `y`, as the canvas centres it on the text.
  const drawMark = (x: number, y: number) =>
    el.marker ? svgShapeMarker(el.marker, x, y - mark.size / 2, mark.size, stroke) : '';
  if (!label) {
    const [cx, cy] = [el.x + el.width / 2, el.y + el.height / 2];
    const between = mark.size ? gap : 0;
    const start = -(iconSize + between + mark.size) / 2;
    const iconAt = iconFirst ? start : start + mark.size + between;
    const markAt = (iconFirst ? start + iconSize + between : start) + mark.size / 2;
    return {
      icon: row
        ? drawIcon(cx + iconAt, cy - iconSize / 2) + drawMark(cx + markAt - mark.size / 2, cy)
        : drawIcon(cx - iconSize / 2, cy + iconAt) + drawMark(cx - mark.size / 2, cy + markAt),
      label,
    };
  }
  const measure = labelMeasure(
    label.size,
    label.bold,
    label.italic,
    label.fontFamily,
    label.weight,
  );
  // Left / centre / right: where a group of `w` starts, as the label alone would be aligned.
  const startX = (w: number) =>
    label.anchor === 'start' ? label.x : label.anchor === 'end' ? label.x - w : label.x - w / 2;
  // A rich label measured as it is drawn, each run in its own size and weight, and a pixel spare: measured as
  // plain text at the base size, a person card's role, its longest line, came out a hair over and broke in two.
  const lineWidths = (room: number) =>
    label.runs
      ? wrapExportRuns(label.runs, room, label.fontFamily).map((line) =>
          line.reduce((w, run) => w + exportRunMeasure(run, label.fontFamily)(run.text), 0),
        )
      : wrapLabel(label.text, room, measure, true).map(measure);
  // The text set in a column of its own width, its lines aligned in it as the label's are.
  const textAt = (x: number, w: number): ExportLabel => ({
    ...label,
    x: label.anchor === 'start' ? x : label.anchor === 'end' ? x + w : x + w / 2,
    maxWidth: w,
  });
  if (row) {
    const room = Math.max(8, label.maxWidth - iconSize - gap - lead);
    const widths = lineWidths(room);
    const textW = Math.min(room, Math.max(...widths) + 1);
    const x0 = startX(iconSize + gap + lead + textW);
    const iconX = iconFirst ? x0 : x0 + lead + textW + gap;
    const contentX = iconFirst ? x0 + iconSize + gap : x0;
    // `y` is the block's centre, or its first or last line when hung from the top or bottom: the icon sits on it.
    const hang = ((widths.length - 1) * label.size * LINE_EM) / 2;
    const middle =
      label.valign === 'top'
        ? label.y + hang
        : label.valign === 'bottom'
          ? label.y - hang
          : label.y;
    return {
      icon: drawIcon(iconX, label.y - iconSize / 2) + drawMark(contentX, middle),
      label: textAt(contentX + lead, textW),
    };
  }
  const widths = lineWidths(Math.max(8, label.maxWidth - lead));
  const textH = widths.length * label.size * LINE_EM;
  const groupH = iconSize + gap + textH;
  // The group centred where the label's block was, or hung from its top / bottom.
  const top =
    label.valign === 'top'
      ? label.y - label.size / 2
      : label.valign === 'bottom'
        ? label.y + label.size / 2 - groupH
        : label.y - groupH / 2;
  const iconY = iconFirst ? top : top + textH + gap;
  const textMid = iconFirst ? top + iconSize + gap + textH / 2 : top + textH / 2;
  const icon = drawIcon(startX(iconSize), iconY);
  if (!el.marker) return { icon, label: { ...label, y: textMid, valign: 'middle' } };
  const textW = Math.min(Math.max(8, label.maxWidth - lead), Math.max(...widths) + 1);
  const contentX = startX(lead + textW);
  return {
    icon: icon + drawMark(contentX, textMid),
    label: { ...textAt(contentX + lead, textW), y: textMid, valign: 'middle' },
  };
}
