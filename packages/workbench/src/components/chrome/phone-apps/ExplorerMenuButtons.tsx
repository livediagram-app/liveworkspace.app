'use client';

// The menu card's buttons, one copy for every editor's ToolbarExplorerButton
// (liveworkspace/docs/specs/011-workbench/phone-apps-drawer.md "The rule"). From the phone breakpoint up: the app's logo,
// which toggles the Explorer panel and wears the Inbox's count (Work Tracker 2042, owner 2026-12-29: "remove the
// hamburger menu and make it so the logo click on desktop opens the explorer panel rather than the explorer page
// navigation"); the panel's header has Open Explorer for the whole Explorer. On a phone: the logo alone, named Apps,
// which opens the Apps drawer with what the corner card held; a phone has no Explorer panel.
import { lazy, Suspense, useState, type Ref } from 'react';
import { Brand, BrandMark, type BrandApp } from '@liveworkspace/brand';
import { inboxButtonLabel } from '@liveworkspace/explorer/inbox-notices';
import { workbench } from '../../../bindings';
import { useIsMobileViewport } from '../../../hooks/ui/useIsMobileViewport';
import { MENU_BARE_WORDMARK } from '../menu-card-form';
import type { EditorInbox } from '../useEditorInbox';
import { usePublishPhoneAppsDrawer } from './phone-apps-section';

// The drawer's code loads on the first press of the phone's logo (about 3 KB gzipped, measured), not with every editor's first
// paint: a desktop never opens it. The press starts the load on pointer-down, so it is in by the click.
const loadDrawer = () => import('./AppsDrawer');
const AppsDrawer = lazy(() => loadDrawer().then((m) => ({ default: m.AppsDrawer })));

const MENU_BTN =
  'relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-md transition';
const PHONE_LOGO_WORDED =
  'relative flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-md px-2 transition';
const MENU_OPEN = 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-100';
// The logo as a button: the mark and, where there is room, the wordmark, on the menu button's own height and washes.
// Whatever follows it in the menu box (a tab's name, the mode switch) stands 8px clear of its wash, the strip's own gap
// (the row's 4px and 4px more), so neither the wordmark nor the hover and open wash ever touches it (Work Tracker 2052,
// owner 2026-12-29: "we need a little spacing after the liveplanner logo between it and the tab name, they touch").
// Only while that sibling holds something: an empty name slot leaves the box's padding even.
const LOGO_BTN =
  'relative flex h-9 shrink-0 cursor-pointer items-center rounded-md px-1.5 transition touch-target [&:has(+*:not(:empty))]:mr-1';
const LOGO_REST =
  'hover:bg-slate-100 active:bg-slate-200/80 dark:hover:bg-slate-800 dark:active:bg-slate-700/80';

export type ExplorerMenuButtonsProps = {
  app: BrandApp;
  // The Explorer panel is open (the button's pressed look and `aria-expanded`). Never on a phone.
  open: boolean;
  // Given the button itself, which the panel's popover anchors to. Not called on a phone, which has no panel.
  onToggle: (button: HTMLElement) => void;
  // The button that opens the panel: the Rename command opens it from there (useRenameCurrentRequest).
  buttonRef?: Ref<HTMLButtonElement> | undefined;
  // The open item, for the drawer's Explorer tile.
  itemId: string | null;
  // The app's Inbox (useEditorInbox); absent where it keeps none (livehuddle).
  inbox?: EditorInbox | undefined;
  // The wordmark's classes beside the mark (`hidden lg:inline`: the mark alone on a narrow window).
  wordmarkClassName?: string | undefined;
  // On a phone, the wordmark beside the mark in the same button, with these classes (livemanage, whose top row has the
  // room; phone-apps-drawer.md "The rule", 1). Absent, the mark alone. The button is then 44px tall.
  phoneWordmarkClassName?: string | undefined;
};

export function ExplorerMenuButtons({
  app,
  open,
  onToggle,
  buttonRef,
  itemId,
  inbox,
  wordmarkClassName = 'hidden lg:inline',
  phoneWordmarkClassName,
}: ExplorerMenuButtonsProps) {
  const phone = useIsMobileViewport();
  const toggle = (button: HTMLElement) => {
    if (!open) workbench.track('UI', 'Opened', 'ToolbarExplorer');
    onToggle(button);
  };
  if (!phone) {
    return (
      // Named for what it opens, the panel's own title. `data-dock-button`: the panel's outside-click check skips it,
      // so a press while the panel is open closes it through the toggle rather than closing and reopening it.
      <button
        ref={buttonRef}
        type="button"
        data-explorer-logo=""
        data-dock-button=""
        aria-label={inbox ? inbox.label('Explorer') : 'Explorer'}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={(e) => toggle(e.currentTarget)}
        className={`${LOGO_BTN} ${open ? MENU_OPEN : LOGO_REST}`}
      >
        <Brand
          app={app}
          size="sm"
          wordmarkClassName={`${wordmarkClassName} ${MENU_BARE_WORDMARK}`}
        />
        {inbox?.badge}
      </button>
    );
  }
  return (
    <PhoneLogoButton
      app={app}
      itemId={itemId}
      inbox={inbox}
      wordmarkClassName={phoneWordmarkClassName}
    />
  );
}

// The phone's logo, which is Apps (Work Tracker 2023): it opens the Apps drawer with what the corner card held, wears a
// red dot while the Inbox has unread items, and holds the drawer while open. A phone has no Explorer panel, so nothing
// here opens one; the drawer's Explorer tile goes to the Explorer page.
function PhoneLogoButton({
  app,
  itemId,
  inbox,
  wordmarkClassName,
}: {
  app: BrandApp;
  itemId: string | null;
  inbox: EditorInbox | undefined;
  wordmarkClassName: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  // Its drawer takes what the phone's top row and strip give up (the selection mode, Work Tracker 1989).
  usePublishPhoneAppsDrawer(true);
  const count = inbox?.count;
  return (
    <>
      <button
        type="button"
        aria-label={inboxButtonLabel('Apps', count)}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-phone-logo=""
        data-phone-apps-button=""
        onPointerDown={() => void loadDrawer()}
        onClick={() => {
          if (!open) workbench.track('UI', 'Opened', 'PhoneApps');
          setOpen(!open);
        }}
        className={`${wordmarkClassName === undefined ? MENU_BTN : PHONE_LOGO_WORDED} ${open ? MENU_OPEN : 'hover:bg-slate-100 active:bg-slate-100 dark:hover:bg-slate-800 dark:active:bg-slate-800'}`}
      >
        {wordmarkClassName === undefined ? (
          <BrandMark app={app} className="size-7" />
        ) : (
          // The mark at the phone's own size, so it looks the same with the word or without.
          <Brand
            app={app}
            size="sm"
            className="[&>:first-child]:size-7"
            wordmarkClassName={wordmarkClassName}
          />
        )}
        {count ? (
          <span
            aria-hidden="true"
            data-unread-dot=""
            className={`pointer-events-none absolute ${wordmarkClassName === undefined ? 'right-[14%] top-[14%]' : 'left-[30px] top-[7px]'} size-2 rounded-full bg-red-600 ring-2 ring-white dark:ring-slate-900`}
          />
        ) : null}
      </button>
      {open ? (
        <Suspense fallback={null}>
          <AppsDrawer
            app={app}
            itemId={itemId}
            inboxCount={count}
            hasInbox={!!inbox}
            onClose={() => setOpen(false)}
          />
        </Suspense>
      ) : null}
    </>
  );
}
