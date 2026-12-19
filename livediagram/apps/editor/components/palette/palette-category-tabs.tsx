'use client';

// The palette's category tabs for one editor mode: each category of the mode's layout
// (palette-layouts) with the body it swaps in. Lifted out of the old CommandPalette, which was 562 lines with this inline as
// its largest single expression.
//
// A function rather than a const because Icons is a SEARCHABLE catalogue (its Icons, Tech, Brands
// and Stickers sides) whose body needs its query, results and add-handlers. The rest need only the
// shared pendingDraw + tile actions, so Icons' arrive as their own small bundle instead of loose
// parameters.
//
// Order IS layout: the category picker renders the dropdown straight from the layout's order,
// grouping by `group` under the CATEGORY_BANDS headings.

import { PaletteLibraryTab } from './PaletteLibraryTab';
import type { ShapeLibraryItem } from '@livediagram/api-schema';
import { IconsCategoryTab } from '@/components/palette/IconsCategoryTab';
import {
  PaletteCollaborateTab,
  PaletteDataTab,
  PaletteMediaTab,
  PaletteDrawTab,
  PaletteBuildTab,
  PaletteWriteTab,
  PaletteEventStormingTab,
  PaletteShapesTab,
  PaletteComponentsTab,
} from '@/components/palette/palette-create-tabs';
import { PaletteDiagramsTab } from '@/components/palette/DiagramsCategoryTab';
import type { ComponentProps } from 'react';
import type { PendingDraw } from '@/lib/draw-mode';
import { PaletteTileGrid, type PaletteTileActions } from '@/components/palette/PaletteTileGrid';
import type { ResolvedPaletteCategory } from './palette-layouts';
import type { EsBoardControls } from '@/components/palette/EventStormingBoardRows';

// Deps are named exactly as the tab bodies' own props, and typed off those
// components, so the array below is verbatim from where it used to live and
// cannot drift from what each body actually accepts.
type IconDeps = Pick<
  ComponentProps<typeof IconsCategoryTab>,
  'addIcon' | 'addTechIcon' | 'addSticker' | 'iconResults' | 'stickerResults' | 'loading'
> & {
  // The Icons category's one query, over its four catalogues.
  iconQuery: string;
  setIconQuery: (q: string) => void;
};

export function paletteCategoryTabs(
  deps: {
    // The mode's palette layout, resolved (paletteCategoriesFor).
    categories: ResolvedPaletteCategory[];
    pendingDraw: PendingDraw | null | undefined;
    tileActions: PaletteTileActions;
    // Board-level switches for the Event Storming category (docs/specs/021-event-storming/event-storming.md),
    // supplied only when the active tab IS one of those boards.
    esBoardControls?: EsBoardControls;
    // Places a shape from My shapes (docs/specs/013-workspace/shape-libraries.md).
    insertLibraryShape: (item: ShapeLibraryItem) => void;
  } & IconDeps,
) {
  const {
    categories,
    pendingDraw,
    tileActions,
    esBoardControls,
    insertLibraryShape,
    addIcon,
    iconQuery,
    setIconQuery,
    iconResults,
    loading: iconCatalogsLoadedInverse,
    addSticker,
    stickerResults,
    addTechIcon,
  } = deps;
  // The Icons body takes `loading`; the caller holds the loaded flag.
  const iconCatalogsLoaded = !iconCatalogsLoadedInverse;
  // The body each category of the mode's layout swaps in. Which categories, in what order, under
  // what name and holding which tiles is the layout's call (palette-layouts, resolved by the
  // caller); a body decides only how its tiles are presented. A category with no body of its own
  // (Popular, or one a layout adds) is a plain tile grid.
  const tab = { pendingDraw, actions: tileActions };
  const bodyFor = (c: ResolvedPaletteCategory): React.ReactNode => {
    const tiles = c.tiles ?? [];
    switch (c.id) {
      case 'my-shapes':
        // The Library (liveworkspace/docs/specs/006-media/libraries.md), My shapes within it.
        return <PaletteLibraryTab onInsert={insertLibraryShape} />;
      case 'icons':
        return (
          <IconsCategoryTab
            addIcon={addIcon}
            addTechIcon={addTechIcon}
            addSticker={addSticker}
            query={iconQuery}
            setQuery={setIconQuery}
            iconResults={iconResults}
            stickerResults={stickerResults}
            loading={!iconCatalogsLoaded}
          />
        );
      case 'shapes':
        return <PaletteShapesTab {...tab} tiles={tiles} />;
      // A gallery of previews (DiagramsCategoryTab, Work Tracker 1922): each card shows what it places.
      case 'concepts':
        return <PaletteDiagramsTab {...tab} tiles={tiles} />;
      case 'build':
        return <PaletteBuildTab {...tab} tiles={tiles} />;
      case 'write':
        return <PaletteWriteTab {...tab} tiles={tiles} />;
      case 'draw':
        return <PaletteDrawTab {...tab} tiles={tiles} />;
      case 'event-storming':
        return <PaletteEventStormingTab {...tab} tiles={tiles} board={esBoardControls} />;
      case 'media':
        return <PaletteMediaTab {...tab} tiles={tiles} />;
      case 'components':
        return <PaletteComponentsTab {...tab} tiles={tiles} />;
      case 'data':
        return <PaletteDataTab {...tab} tiles={tiles} />;
      case 'collab-ask':
      case 'collab-tools':
      case 'collab-record':
      case 'collab-react':
      case 'collab-mode':
      case 'collab-navigate':
        return <PaletteCollaborateTab {...tab} tiles={tiles} />;
      default:
        return <PaletteTileGrid {...tab} tiles={tiles} />;
    }
  };
  return categories.map((c) => ({ ...c, content: bodyFor(c) }));
}
