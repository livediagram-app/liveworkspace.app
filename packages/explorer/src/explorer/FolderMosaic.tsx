'use client';

// A folder card's content preview (liveplanner's FolderPreview, docs/specs/013-workspace/folder-content-previews.md):
// a centred 2x2 mosaic of up to four small sheets, the items the folder holds first (the same snapshot their own
// cards show, so nothing new is drawn), then its subfolders, and a "+N" tile when there is more inside than fits.
// A folder with nothing in it at all shows a muted outline and "Empty" (one-explorer.md "What a folder holds, at a
// glance"); a subfolder's tile wears the stacked glyph when it holds folders itself.

import { type Folder, type FolderPreview, type Item } from '@liveworkspace/index-client';
import { ItemIcon } from '../ui/icons';
import { useExplorer } from './context';
import { FolderEmpty, FolderGlyph } from './FolderInside';

// Four tiles: a 2x2 mosaic is the most a card-sized preview can show before each snapshot is too small to know.
const TILES = 4;

type Tile = { kind: 'item'; item: Item } | { kind: 'folder'; folder: Folder };

/** Items lead, subfolders fill the rest, four at most; overflowing, the last slot becomes "+N". */
export function folderTiles(
  preview: Pick<FolderPreview, 'items' | 'itemCount'>,
  subfolders: readonly Folder[],
): { tiles: Tile[]; hidden: number } {
  const total = preview.itemCount + subfolders.length;
  if (total === 0) return { tiles: [], hidden: 0 };
  const ordered: Tile[] = [
    ...preview.items.map((item): Tile => ({ kind: 'item', item })),
    ...subfolders.map((folder): Tile => ({ kind: 'folder', folder })),
  ];
  if (total <= TILES) return { tiles: ordered.slice(0, TILES), hidden: 0 };
  return { tiles: ordered.slice(0, TILES - 1), hidden: total - (TILES - 1) };
}

// Half the box each way whatever the count, so every folder uses the same tile scale across the grid; the wrap's
// centring puts one tile in the middle and two side by side without a per-count layout.
const TILE =
  'flex h-[calc(50%-0.25rem)] w-[calc(50%-0.25rem)] items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800';

export function FolderMosaic({
  preview,
  subfolders,
  reserve = false,
}: {
  preview: FolderPreview;
  subfolders: readonly Folder[];
  // The card's app badges sit at its bottom right: the tiles keep clear of them.
  reserve?: boolean;
}) {
  const pad = reserve ? 'px-3 pt-3 pb-10' : 'p-3';
  const { renderThumbnail, folders } = useExplorer();
  const { tiles, hidden } = folderTiles(preview, subfolders);
  if (tiles.length === 0 && hidden === 0) return <FolderEmpty />;
  return (
    <span
      data-folder-mosaic=""
      className={`flex h-full w-full flex-wrap content-center items-center justify-center gap-2 ${pad}`}
    >
      {tiles.map((tile) =>
        tile.kind === 'item' ? (
          <span key={`i:${tile.item.id}`} className={TILE}>
            {renderThumbnail?.(tile.item, 'card') ?? (
              <span className="text-slate-300 dark:text-slate-600 [&_svg]:h-5 [&_svg]:w-5">
                <ItemIcon />
              </span>
            )}
          </span>
        ) : (
          <span key={`f:${tile.folder.id}`} className={TILE}>
            <FolderGlyph
              size={20}
              inside={{
                folders: folders.childrenOf(tile.folder.id, tile.folder.teamId).length,
                empty: false,
              }}
            />
          </span>
        ),
      )}
      {hidden > 0 ? (
        <span className={`${TILE} text-xs font-medium text-slate-500 dark:text-slate-400`}>
          {`+${hidden}`}
        </span>
      ) : null}
    </span>
  );
}
