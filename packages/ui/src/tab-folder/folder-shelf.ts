// A tab folder's shelf and chip (liveworkspace/docs/specs/006-document/tab-folders.md "Tab bar rendering"), shared by
// the editors' footer tab folders (workbench's TabFolderGroup) and a space's Assets folder in the Explorer's tab row
// (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"). Each is coloured by two CSS variables set on the
// folder (`folderInks`): `--tf`, its light-mode ink, and `--tfd`, its dark-mode one.

import type { CSSProperties } from 'react';

/** The CSS variables a folder's chip and shelf read (`--tf` light, `--tfd` dark). */
export function folderInks(light: string, dark: string): CSSProperties {
  return { '--tf': light, '--tfd': dark } as CSSProperties;
}

// The folder's shelf: a faint tint of its colour behind the chip and its tabs, rounded on top like a tab and standing
// on the bottom edge like them. Always there, so a folder reads as one container whether it is open or shut. It is a
// layer under the group in the tab strip's own stack (the group itself makes none), so the open tab's sliding card
// passes over it.
export const FOLDER_SHELF_CLASS =
  'relative before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-t-[10px] before:bg-[color-mix(in_srgb,var(--tf)_10%,transparent)] dark:before:bg-[color-mix(in_srgb,var(--tfd)_8%,transparent)]';

// The chip, the folder's header: the shelf's first cell, the tabs' own height and padding, its stacked folder glyph and
// name in the folder's ink (AA on the shelf in both appearances), with the tabs' inset wash, in the folder's tint,
// on hover. No box of its own: the shelf is its container. Holding the open tab it can't be shut (`aria-disabled`), so
// it drops the pointer and the wash.
export const FOLDER_CHIP_CLASS =
  'relative isolate flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-t-[10px] pr-2.5 pl-3 text-[13px] font-semibold whitespace-nowrap touch-target-y text-[color-mix(in_srgb,var(--tf)_72%,black)] dark:text-[var(--tfd)] after:pointer-events-none after:absolute after:inset-x-1 after:inset-y-1.5 after:-z-10 after:rounded-lg after:bg-[color-mix(in_srgb,var(--tf)_14%,transparent)] after:opacity-0 after:transition-opacity after:duration-150 hover:after:opacity-100 dark:after:bg-[color-mix(in_srgb,var(--tfd)_12%,transparent)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500 motion-reduce:after:transition-none aria-disabled:cursor-default aria-disabled:after:hidden';
