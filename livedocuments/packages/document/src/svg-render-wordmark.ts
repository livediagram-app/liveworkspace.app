// Wordmark type in an export (docs/specs/006-document/document-structure.md "Text type"): a text
// element's tracking, weight and case, flat or along its arc, written into the same SVG the PNG and
// PDF exports rasterise (boxedNeedsSvgRaster), so every format matches the canvas.
import type { TextElement } from './element-types';
import { PADDING_PX } from './index';
import { defaultPadding } from './colors';
import {
  svgFontFamilyAttr,
  svgRichWrappedLabel,
  svgWrappedLabel,
  wordmarkWeight,
  type ExportLabel,
  type WordmarkAttrs,
} from '@liveworkspace/element-model/svg-render-labels';
import {
  labelMeasure,
  r2,
  wrapLabel,
  xmlEscape,
} from '@liveworkspace/element-model/svg-render-primitives';
import { textEffectIdPrefix } from '@liveworkspace/element-model/svg-render-text-effects';
import {
  arcGeometry,
  arcText,
  resolvedFontWeight,
  wordmarkDisplayText,
} from '@liveworkspace/element-model/wordmark';

/** A width measure that counts tracking: each glyph is followed by `letterSpacing` em. */
export function trackedMeasure(
  measure: (s: string) => number,
  letterSpacing: number | undefined,
  size: number,
): (s: string) => number {
  if (!letterSpacing) return measure;
  return (s) => measure(s) + letterSpacing * size * [...s].length;
}

/** The label of a text element carrying wordmark type, as SVG. */
export function svgWordmarkLabel(el: TextElement, label: ExportLabel): string {
  const weight = wordmarkWeight(el, label);
  const attrs: WordmarkAttrs = {
    letterSpacing: el.letterSpacing,
    weight,
    basePx: label.size,
  };
  if (el.textArc) return svgArcLabel(el, label);
  if (label.runs) {
    const runs = label.runs.map((r) => ({ ...r, text: wordmarkDisplayText(r.text, el.textCase) }));
    return svgRichWrappedLabel(
      runs,
      label.x,
      label.y,
      label.anchor,
      label.maxWidth,
      label.valign,
      label.fontFamily,
      attrs,
      textEffectIdPrefix(el.id),
    );
  }
  const text = wordmarkDisplayText(label.text, el.textCase);
  const measure = trackedMeasure(
    labelMeasure(label.size, false, label.italic, label.fontFamily, weight),
    el.letterSpacing,
    label.size,
  );
  return svgWrappedLabel(
    wrapLabel(text, label.maxWidth, measure, true),
    label.x,
    label.y,
    label.anchor,
    label.color,
    label.size,
    label.bold,
    label.italic,
    label.valign,
    label.fontFamily,
    attrs,
  );
}

// Underline and strikethrough, as the canvas draws them on a label (arched text included).
function decoration(el: { textUnderline?: boolean; textStrikethrough?: boolean }): string {
  const parts = [el.textUnderline ? 'underline' : '', el.textStrikethrough ? 'line-through' : '']
    .filter(Boolean)
    .join(' ');
  return parts ? ` text-decoration="${parts}"` : '';
}

/** A label's SVG with the element's underline and strikethrough on its text (docs/specs/020-import-export/
 *  export-fidelity.md "The rule"): every export drew the words plain. Arched text carries its own. */
export function withLabelDecoration(
  svg: string,
  el: { textUnderline?: boolean; textStrikethrough?: boolean },
): string {
  const attr = decoration(el);
  return attr && !svg.includes(' text-decoration=') ? svg.replace('<text ', `<text${attr} `) : svg;
}

// Arched text: one line, centred on the arc's midpoint, along a path drawn in the element's box.
function svgArcLabel(el: TextElement, label: ExportLabel): string {
  const pad = PADDING_PX[el.padding ?? defaultPadding(el)];
  const { d } = arcGeometry(
    { width: el.width, height: el.height, padding: pad },
    el.textArc!,
    label.size,
  );
  const id = xmlEscape(`lvd-arc-${el.id}`);
  const text = wordmarkDisplayText(arcText(label.text), el.textCase);
  const spacing = el.letterSpacing ? ` letter-spacing="${r2(el.letterSpacing * label.size)}"` : '';
  return (
    `<g transform="translate(${r2(el.x)} ${r2(el.y)})">` +
    `<defs><path id="${id}" d="${d}" fill="none"/></defs>` +
    `<text${svgFontFamilyAttr(label.fontFamily)} font-size="${label.size}"` +
    ` font-weight="${resolvedFontWeight(el)}"${label.italic ? ' font-style="italic"' : ''}` +
    `${decoration(el)}${spacing} fill="${xmlEscape(label.color)}">` +
    `<textPath href="#${id}" startOffset="50%" text-anchor="middle">${xmlEscape(text)}</textPath>` +
    `</text></g>`
  );
}
