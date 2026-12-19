import { createIconsCategoryTab } from '@liveworkspace/workbench/components/palette/IconsCategoryTab';
import { PaletteCategoryBrowser } from '@/components/palette/PaletteCategoryBrowser';
import { IconGrid, iconBrowseGroups } from '@/components/palette/IconPickerTab';
import { TechGrid, techBrowseGroups } from '@/components/palette/TechPickerTab';
import { BrandGrid, brandBrowseGroups } from '@/components/palette/BrandPickerTab';
import { StickerGrid, stickerBrowseGroups } from '@/components/palette/StickerPickerTab';

// The palette's Icons category, every mark in one: the Icons, Tech, Brands and Stickers sides
// (docs/specs/008-canvas/canvas-and-palette.md "Icons category"), shared by the editors and bound to this one's
// catalogues and browse.
export const { IconsCategoryTab } = createIconsCategoryTab({
  PaletteCategoryBrowser,
  IconGrid,
  TechGrid,
  BrandGrid,
  StickerGrid,
  iconBrowseGroups,
  techBrowseGroups,
  brandBrowseGroups,
  stickerBrowseGroups,
  // The create path reads the drop mode (useElementCreation), so the Icons side offers Drop as Shape.
  dropAsShape: true,
});
