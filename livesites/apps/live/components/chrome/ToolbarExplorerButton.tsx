'use client';

import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { ExplorerMenuButtons } from '@liveworkspace/workbench/components/chrome/phone-apps/ExplorerMenuButtons';
import type { Ref } from 'react';

import { BetaBadge } from '@livesites/ui';
import { useEditorInbox } from '@liveworkspace/workbench/components/chrome/useEditorInbox';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { ToolbarMenuCard } from '@liveworkspace/workbench/components/chrome/ToolbarMenuCard';
import { SiteNameButton } from '@/components/site/chrome/SiteNameButton';

// The Toolbar layout's menu button (docs/specs/007-editor/toolbar-layout.md), top-left of the canvas where
// the Explorer panel would float. It toggles that same Explorer panel open as
// a popover hanging under it, through the dock's popover path (it hands
// itself to the toggle as the anchor), so it is the real Explorer, not a
// second menu that could drift from it.
//
// `data-dock-button` is what MovablePanel's outside-click check skips, so
// pressing this button while the Explorer is open closes it via the toggle
// rather than closing it on pointer-down and reopening it on click.
//
// `inline`: in the strip's row, as a phone puts it (ToolbarMenuCard).
// The Inbox's count rides the button, and a new Inbox row shows as a notice under the corner card while the
// editor is open (liveworkspace/docs/specs/004-index/inbox-notices.md, docs/specs/013-workspace/inbox-notices.md).
export function ToolbarExplorerButton({
  open,
  onToggle,
  buttonRef,
  inline = false,
  joinedWidth,
  siteName = false,
}: {
  open: boolean;
  inline?: boolean;
  // Heading Pages mode's docked Contents sidebar, or a site's Pages sidebar (ToolbarMenuCard).
  joinedWidth?: number;
  // A site's name beside the logo (site-editor.md "The chrome"), the logo then its mark alone.
  siteName?: boolean;
  // Given the button itself, which the popover anchors to.
  onToggle: (button: HTMLElement) => void;
  // The button itself: the Rename command opens the panel from it (useRenameCurrentRequest).
  buttonRef?: Ref<HTMLButtonElement>;
}) {
  // The open site: the logo opens the Explorer on the place that holds it (at its root with no editor around it).
  const itemId = useOptionalEditorContext()?.siteId ?? null;
  const inbox = useEditorInbox('livesites');
  const phone = useIsMobileViewport();
  // The logo, which opens the Explorer panel, or on a phone the logo as Apps (phone-apps-drawer.md).
  const button = (
    <ExplorerMenuButtons
      app="livesites"
      open={open}
      onToggle={onToggle}
      buttonRef={buttonRef}
      itemId={itemId}
      inbox={inbox}
      // Heading the Contents sidebar the wordmark stays, the sidebar being as wide as ever; beside the site's name it
      // gives way to it.
      wordmarkClassName={siteName ? 'hidden' : 'hidden lg:inline [[data-menu-joined]_&]:inline'}
    />
  );
  return (
    <>
      <ToolbarMenuCard
        inline={inline}
        dockButton
        tourId="dock-explorer"
        {...(joinedWidth === undefined ? {} : { joinedWidth })}
      >
        {/* No hover card: it got in the way of switching apps, and the aria-label names it. */}
        {button}
        {phone ? null : (
          <span className="flex min-w-0 items-center gap-1 pr-1">
            <BetaBadge />
            {siteName ? <SiteNameButton /> : null}
          </span>
        )}
      </ToolbarMenuCard>
      {inbox.notices}
    </>
  );
}
