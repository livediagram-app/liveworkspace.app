import { createBrandPickerTab } from '@liveworkspace/workbench/components/palette/BrandPickerTab';
import { TECH_ICON_DND_MIME } from '@/lib/dnd-mime';
import { IconButton } from '@/components/palette/palette-controls';
import { TechIconArt } from '@liveworkspace/workbench/components/primitives/tech-icon-glyph';

// The Icons category's Brands side (docs/specs/010-palette/brand-icons.md): its grid and groups, shared by the editors
// and bound to this one's controls. A Brands mark drags with the coloured-mark type, as a Tech mark does, so it drops
// as its own element.
export const { BrandGrid, brandBrowseGroups } = createBrandPickerTab({
  dndMime: TECH_ICON_DND_MIME,
  IconButton,
  TechIconArt,
});
