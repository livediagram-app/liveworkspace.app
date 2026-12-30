import { createShapesCategoryTab } from '@liveworkspace/workbench/components/palette/ShapesCategoryTab';
import { PaletteCategoryBrowser } from '@liveworkspace/document-editor/components/palette/PaletteCategoryBrowser';

// The palette's Shapes category as a gallery, its Basic, Flowchart and Other sides (no BPMN here)
// (docs/specs/008-canvas/canvas-and-palette.md "Shapes category"), shared by the editors and bound to this one's browse.
export const { ShapesCategoryTab } = createShapesCategoryTab({ PaletteCategoryBrowser });
