import { createTechPickerTab } from '@/components/palette/tech-picker-tab-factory';
import { TECH_ICON_DND_MIME } from '@/lib/dnd-mime';
import { IconButton } from '@/components/palette/palette-controls';
import { TechIconArt } from '@liveworkspace/workbench/components/primitives/tech-icon-glyph';
import { PaletteCategoryBrowser } from '@/components/palette/PaletteCategoryBrowser';

// The palette's Technology tab (docs/specs/010-palette/technology-icons.md), made by tech-picker-tab-factory.tsx and bound to this
// one's controls.
export const { TechPickerTab, techBrowseGroups } = createTechPickerTab({
  dndMime: TECH_ICON_DND_MIME,
  IconButton,
  TechIconArt,
  PaletteCategoryBrowser,
});
