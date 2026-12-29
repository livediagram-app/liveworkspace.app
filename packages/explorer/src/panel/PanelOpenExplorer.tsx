'use client';

// The editors' panel's Open Explorer (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: a mini
// dashboard", Work Tracker 2042, owner 2026-12-29: "Add Open Explorer between New Plan and Edit Widgets"): the panel
// header's way to the whole Explorer now the editor's logo opens the panel instead. It stands after New <Kind>, drawn as
// New is, and is a link, so a middle-click or Cmd-click opens it in a tab of its own. It goes to the one Explorer, on
// liveworkspace.app, on the place that holds the open item (@liveworkspace/account-menu explorerItemHrefHere), never to
// an Explorer of the product's own.

import { buttonClassName } from '@liveworkspace/ui';
import { ExplorerIcon, explorerItemHrefHere } from '@liveworkspace/account-menu/explorer-item';

// New <Kind>'s look beside it (a small ghost button), with the same pressed wash.
const LOOK = buttonClassName({
  variant: 'ghost',
  size: 'sm',
  className: 'shrink-0 active:bg-slate-200/80 dark:active:bg-slate-700/80',
});

/** `touch`: a phone's sheet, where it is the icon alone, a 44 by 44 px target, still named in full. */
export function PanelOpenExplorer({
  itemId,
  touch,
}: {
  /** The open item: the Explorer opens on the place that holds it. */
  itemId: string | null;
  touch: boolean;
}) {
  return (
    <a
      href={explorerItemHrefHere(itemId)}
      data-panel-open-explorer=""
      className={touch ? `${LOOK} min-h-11 min-w-11` : LOOK}
    >
      <ExplorerIcon className="size-3.5 shrink-0" />
      <span className={touch ? 'sr-only' : 'text-optical-line'}>Open Explorer</span>
    </a>
  );
}
