// What a page is painted with (docs/specs/007-editor/pages-mode.md
// "Backgrounds"): the preset catalogue and the CSS of a fill. The export paints a background onto its
// own canvas (export-page).
import {
  PAGE_GRADIENT_ANGLE,
  pageImageTone,
  type PageFill,
  PAGE_GRADIENT_PRESETS,
  type GradientPreset,
} from '@liveknowledge/document';

// The background edit itself is the document's, shared with the agents' page changes.
export { sameFill, withBackgroundPatch } from '@liveknowledge/document';

// The named gradients a page's background and its cover offer (packages/document page-cover.ts).
export { PAGE_GRADIENT_PRESETS };

// The plain paper as the canvas shows it (a sheet with no fill: white, or slate in dark mode), for
// what draws a page as it looks on screen (the Map, the Contents and Slides pictures). An export
// prints it white.
export const CANVAS_PAPER: Readonly<Record<'light' | 'dark', string>> = {
  light: '#ffffff',
  dark: '#0f172a',
};

export const gradientFill = (p: Pick<GradientPreset, 'from' | 'to'>): PageFill => ({
  kind: 'gradient',
  from: p.from,
  to: p.to,
  angle: PAGE_GRADIENT_ANGLE,
});

/** The CSS `background` of a fill: a colour, a linear gradient, or a picture's tone under its
 *  overlay (a swatch's stand-in for it). */
export function fillCss(fill: PageFill): string {
  if (fill.kind === 'solid') return fill.color;
  if (fill.kind === 'image') return pageImageTone(fill);
  return `linear-gradient(${fill.angle}deg, ${fill.from}, ${fill.to})`;
}

// The theme's own gradients are the document's (page-theme-fills), shared with every path that
// makes a page.
export { themeBackgroundPresets, type ThemeBackgroundPreset } from '@liveknowledge/document';
