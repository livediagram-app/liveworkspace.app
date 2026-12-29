// The Concept Graphic section's drawer (docs/specs/030-site/section-library.md "Concept graphics"): the canvas element
// a graphic is (createShape, then its variant), at its size on a page, with the section's rows, filled in the theme's
// accent and drawn on the page's background by the canvas export's headless renderer. Kept apart from the site
// renderer (./concept-graphic.ts), which is handed it (setConceptDrawer), so the editor loads the canvas's drawing code
// only once a page shows a graphic: `@livesites/design/concept-draw`.
import type { ShapeElement, Tab } from '../index';
import { createShape } from '../shape-factory';
import { applyShapeVariant } from '../shape-variants';
import { renderElementsToSvg } from '../svg-render';
import { mix } from './colour';
import { drawnRows, conceptGraphicCentre, type ConceptDraw } from './concept-graphic';

// No room round the drawing: the section's own spacing is its margin.
const PADDING = 4;
// The renderer paints its paper first; the picture is laid on the section's own background instead.
const PAPER = /^(<svg[^>]*>\s*)<rect [^>]*\/>/;

/** A graphic as an SVG document, `graphic.width` by `graphic.height` plus a hairline of room. */
export function drawConcept({ graphic, concept, palette }: ConceptDraw): string {
  const made = applyShapeVariant(createShape(graphic.shape, 0, 0), graphic.variant);
  const el: ShapeElement = {
    ...made,
    id: 'concept',
    width: graphic.width,
    height: graphic.height,
    // Its rows step from the accent (the first) toward a soft tint of it (the last), as the canvas's ramp runs.
    strokeColor: palette.accent,
    fillColor: mix(palette.accent, palette.background, 0.82),
    conceptRows: drawnRows(graphic, concept),
    ...(conceptGraphicCentre(graphic) ? { label: concept.label ?? '' } : {}),
  };
  const tab: Tab = { id: 'concept', name: '', elements: [el] };
  return renderElementsToSvg(tab, { padding: PADDING, background: palette.background }).replace(
    PAPER,
    '$1',
  );
}
