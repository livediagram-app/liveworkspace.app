// Who may put a file in its space's Archive, see it there and bring it back (liveworkspace/docs/specs/004-index/
// one-explorer-contracts.md "Archived"): one rule each, here alone. The index asks them of the access it worked out; the
// Explorer's menus and panes, of the item it was sent; the MCP's and the CLI's words are WHO_ARCHIVES, and the index
// answers their calls.

/** How someone reaches a file: their level, and whether only through a share link (never a member of its space). */
export type ArchiveReach = { level: 'view' | 'participate' | 'edit'; viaLink: boolean };

/** Seeing what is in a space's Archive: anyone in the space. (Nobody else reaches it at all: archiving ends its links.) */
export const maySeeArchived = ({ viaLink }: ArchiveReach): boolean => !viaLink;

/** Archiving a file: anyone in its space who may edit it, as with the Trash. */
export const mayArchive = (reach: ArchiveReach): boolean =>
  maySeeArchived(reach) && reach.level === 'edit';

/** Bringing one back: whoever may archive it. */
export const mayBringBack = mayArchive;

/** The rule in words, for what an agent or a terminal reads. */
export const WHO_ARCHIVES = 'Anyone in its space who can edit it can archive it and bring it back';

// The index's Item, as far as the rules read it (@liveworkspace/index-client).
type Reached = {
  access: ArchiveReach['level'];
  sharedVia: string | null;
  trashedAt: number | null;
  archivedAt?: number | null;
};
const reachOf = (item: Reached): ArchiveReach => ({
  level: item.access,
  viaLink: Boolean(item.sharedVia),
});

/** Whether the Explorer offers to archive this item: allowed, and live. */
export const canArchiveItem = (item: Reached): boolean =>
  mayArchive(reachOf(item)) && !item.archivedAt && item.trashedAt === null;

/** Whether it offers to bring this item back: allowed, and archived, out of the Trash. */
export const canBringBackItem = (item: Reached): boolean =>
  mayBringBack(reachOf(item)) && Boolean(item.archivedAt) && item.trashedAt === null;
