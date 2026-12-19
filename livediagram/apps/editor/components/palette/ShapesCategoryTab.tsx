import { createShapesCategoryTab } from '@liveworkspace/workbench/components/palette/ShapesCategoryTab';
import { PaletteCategoryBrowser } from '@/components/palette/PaletteCategoryBrowser';

// The palette's Shapes category as a gallery, its sides the common notations (Basic to Other)
// (docs/specs/008-canvas/canvas-and-palette.md "Shapes category"), shared by the editors and bound to this one's browse.
export const { ShapesCategoryTab } = createShapesCategoryTab({ PaletteCategoryBrowser });
