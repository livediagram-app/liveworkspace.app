import { createTechPickerTab } from '@liveworkspace/workbench/components/palette/TechPickerTab';
import { TECH_ICON_DND_MIME } from '@/lib/dnd-mime';
import { IconButton } from '@/components/palette/palette-controls';
import { TechIconArt } from '@liveworkspace/workbench/components/primitives/tech-icon-glyph';

// The Icons category's Tech side (docs/specs/010-palette/technology-icons.md): its grid and groups, shared by the
// editors and bound to this one's controls. A Tech mark drags with the coloured-mark type, so it drops as its own
// element and never folds into a shape as a line-art icon does.
export const { TechGrid, techBrowseGroups } = createTechPickerTab({
  dndMime: TECH_ICON_DND_MIME,
  IconButton,
  TechIconArt,
});
