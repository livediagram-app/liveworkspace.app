'use client';

// The editors' panel's New <Kind> (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: a mini
// dashboard", Work Tracker 1915, owner: "add a New Canvas button to the left of Edit Widgets"): Home's New, so the item
// is made through the editor's own create path, with Home's place and defaults, and opens. It stands first in the
// header's slot, Open Explorer and Edit Widgets after it (PanelDashboard, Work Tracker 2042 and 2053), and is not there
// while the widgets are arranged or where the editor offers no New.

import { useEffect, useState } from 'react';
import { buttonClassName, Spinner } from '@liveworkspace/ui';
import { useExplorer } from '../explorer/context';
import { createAt, NewItemButton } from '../explorer/NewChoices';
import { PlusIcon } from '../ui/icons';
import type { Placement } from '../types';

/** How long New reads busy when the page has not left for the new item (the editors' create path is a page load). */
export const PANEL_NEW_BUSY_MS = 4000;

// The panel is no place of its own: New lands where Home's does.
const HOME_PLACE: Placement = { folderId: null, teamId: null };

// A small ghost button, as Open Explorer and Edit Widgets beside it, with a deeper wash while pressed.
const LOOK = buttonClassName({
  variant: 'ghost',
  size: 'sm',
  className: 'shrink-0 active:bg-slate-200/80 dark:active:bg-slate-700/80',
});

/** `touch`: a phone's sheet, where it is the plus alone, a 44 by 44 px target. */
export function PanelNew({ touch }: { touch: boolean }) {
  const { kind, onCreate } = useExplorer();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const timer = window.setTimeout(() => setBusy(false), PANEL_NEW_BUSY_MS);
    return () => window.clearTimeout(timer);
  }, [busy]);
  return (
    <NewItemButton
      label={`New ${kind.one}`}
      busy={busy}
      onCreate={(app, variant) => {
        setBusy(true);
        createAt(onCreate, HOME_PLACE)(app, variant);
      }}
      icon={busy ? <Spinner size={14} /> : <PlusIcon size={14} />}
      labelClassName={touch ? 'sr-only' : 'text-optical-line'}
      className={touch ? `${LOOK} min-h-11 min-w-11` : LOOK}
    />
  );
}
