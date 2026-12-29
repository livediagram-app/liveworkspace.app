// Page designs (liveworkspace/docs/specs/011-workbench/page-designs.md): the catalogue, the stored design and its
// tuning, the drawing, and a design as a picture of its own. Product-neutral and pure: livedocuments' pages and
// livesites' section backgrounds each work out the palette a design draws in and where it shows. The families' drawers
// stay private to `render.ts`.
export * from './catalogue';
export * from './tuning';
export * from './render';
export * from './image';
export { PAGE_MARGIN_FRACTION } from './draw-kit';
export type { DesignLayer, DesignPalette, DesignPlate, LayerMotion } from './draw-kit';
