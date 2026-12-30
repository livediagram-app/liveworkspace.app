'use client';

import { ExplorerMenuButtons } from '@liveworkspace/workbench/components/chrome/phone-apps/ExplorerMenuButtons';
import type { Ref } from 'react';
import { useEditorInbox } from '@liveworkspace/workbench/components/chrome/useEditorInbox';
import { PHONE_TOP_ROW_CARD } from '@liveworkspace/workbench/components/chrome/phone-toolbar-items';
import { useOptionalEditorContext } from '@/app/project/[id]/EditorContext';
import { useUiScale } from '@liveworkspace/workbench/components/providers/ui-scale';
import { toSurfacePx, uiScaleStyle } from '@liveworkspace/workbench/lib/ui-scale';
import { MenuNameSlot } from '@/components/plan/menu-name-slot';
import { BAND_BLEND, BAND_FLUSH, BAND_TINT } from './toolbar-surface';
import { PHONE_TOOLBAR_ITEMS } from './phone-toolbar-items';

// The Toolbar layout's menu button (docs/specs/007-editor/toolbar-layout.md), top-left of the canvas where
// the Explorer panel would float: the app's logo (Work Tracker 2042; the hamburger beside it is gone). It toggles that
// same Explorer panel open as
// a popover hanging under it, through the dock's popover path (it hands
// itself to the toggle as the anchor), so it is the real Explorer, not a
// second menu that could drift from it.
//
// `data-dock-button` is what MovablePanel's outside-click check skips, so
// pressing this button while the Explorer is open closes it via the toggle
// rather than closing it on pointer-down and reopening it on click.
//
// `inline` drops the corner positioning so the strip's row can hold it in its
// own card at the far left, beside the strip, which is where a phone puts it.
// The Inbox's count rides the button, and a new Inbox row shows as a notice under the corner card while the
// editor is open (liveworkspace/docs/specs/004-index/inbox-notices.md, docs/specs/013-workspace/inbox-notices.md).
export function ToolbarExplorerButton({
  open,
  onToggle,
  buttonRef,
  inline = false,
}: {
  open: boolean;
  inline?: boolean;
  // Given the button itself, which the popover anchors to.
  onToggle: (button: HTMLElement) => void;
  // The button itself: the Rename command opens the panel from it (useRenameCurrentRequest).
  buttonRef?: Ref<HTMLButtonElement>;
}) {
  // Drawn at the UI scale (docs/specs/007-editor/ui-scale.md), still 12px from
  // the corner. Inline it sits in the strip, which is scaled already.
  const scale = useUiScale('toolbar');
  const scaled = !inline && scale !== 1;
  // The open plan, for the phone's Apps drawer's Explorer tile.
  const projectId = useOptionalEditorContext()?.projectId ?? null;
  const inbox = useEditorInbox('liveplanner');
  // The logo, which opens the Explorer panel, or on a phone the logo as Apps (phone-apps-drawer.md).
  const button = (
    <ExplorerMenuButtons
      app="liveplanner"
      open={open}
      onToggle={onToggle}
      buttonRef={buttonRef}
      itemId={projectId}
      inbox={inbox}
    />
  );
  const card = (
    <div
      data-dock-button=""
      // Chrome, not canvas: the canvas's capture-phase gestures skip a press inside a floating
      // panel. Without it, a press here with a Draw pen in hand started a stroke instead.
      data-floating-panel=""
      data-tour-id="dock-explorer"
      data-toolbar-menu=""
      style={
        scaled
          ? { ...uiScaleStyle(scale), top: toSurfacePx(12, scale), left: toSurfacePx(12, scale) }
          : undefined
      }
      className={
        inline
          ? 'flex items-center gap-1'
          : `pointer-events-auto absolute left-3 top-3 phone:left-1.5 z-[var(--z-toolbar)] flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-md shadow-slate-900/5 dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/40 ${BAND_TINT} ${BAND_BLEND} ${BAND_FLUSH} ${PHONE_TOOLBAR_ITEMS} ${PHONE_TOP_ROW_CARD}`
      }
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {/* No hover card: it got in the way of switching apps, and the aria-label names it. */}
      {button}
      {/* A maximised or tab-filling element's name, while its header holds the top row (menu-name-slot), and a
          Dashboard's name: beside the menu at every width, a phone's too (owner, 2026-11-17). */}
      {inline ? null : <MenuNameSlot />}
    </div>
  );
  return (
    <>
      {card}
      {inbox.notices}
    </>
  );
}
