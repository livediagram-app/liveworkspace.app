import { createBrandPickerTab } from '@liveworkspace/workbench/components/palette/BrandPickerTab';
import { TECH_ICON_DND_MIME } from '@/lib/dnd-mime';
import { IconButton } from '@/components/palette/palette-controls';
import { TechIconArt } from '@liveworkspace/workbench/components/primitives/tech-icon-glyph';
import { PaletteCategoryBrowser } from '@/components/palette/PaletteCategoryBrowser';

// The palette's Brands tab (docs/specs/010-palette/brand-icons.md), shared by the editors and bound to this one's
// controls. A Brands mark drags with the coloured-mark type, so it drops as its own element and never folds into a
// shape as a line-art icon does.
export const { BrandPickerTab, brandBrowseGroups } = createBrandPickerTab({
  dndMime: TECH_ICON_DND_MIME,
  IconButton,
  TechIconArt,
  PaletteCategoryBrowser,
});
