'use client';

// The menu card's buttons, one copy for every editor's ToolbarExplorerButton
// (liveworkspace/docs/specs/011-workbench/phone-apps-drawer.md "The rule"). From the phone breakpoint up: the hamburger,
// which toggles the Explorer panel and wears the Inbox's count. On a phone: the app's logo alone in the hamburger's
// place, named Apps, which opens the Apps drawer with what the corner card held; a phone has no Explorer panel.
import { lazy, Suspense, useState, type Ref } from 'react';
import { BrandMark, type BrandApp } from '@liveworkspace/brand';
import { Glyph } from '@liveworkspace/ui';
import { inboxButtonLabel } from '@liveworkspace/explorer/inbox-notices';
import { workbench } from '../../../bindings';
import { useIsMobileViewport } from '../../../hooks/ui/useIsMobileViewport';
import type { EditorInbox } from '../useEditorInbox';
import { usePublishPhoneAppsDrawer } from './phone-apps-section';

// The drawer's code loads on the first press of the phone's logo (about 3 KB gzipped, measured), not with every editor's first
// paint: a desktop never opens it. The press starts the load on pointer-down, so it is in by the click.
const loadDrawer = () => import('./AppsDrawer');
const AppsDrawer = lazy(() => loadDrawer().then((m) => ({ default: m.AppsDrawer })));

const MENU_BTN =
  'relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-md transition';
const MENU_OPEN = 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-100';
const MENU_REST = 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800';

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
};

export function ExplorerMenuButtons({
  app,
  open,
  onToggle,
  buttonRef,
  itemId,
  inbox,
}: ExplorerMenuButtonsProps) {
  const phone = useIsMobileViewport();
  const toggle = (button: HTMLElement) => {
    if (!open) workbench.track('UI', 'Opened', 'ToolbarExplorer');
    onToggle(button);
  };
  if (!phone) {
    return (
      <button
        ref={buttonRef}
        type="button"
        aria-label={inbox ? inbox.label('Explorer') : 'Explorer'}
        aria-expanded={open}
        onClick={(e) => toggle(e.currentTarget)}
        className={`${MENU_BTN} ${open ? MENU_OPEN : MENU_REST}`}
      >
        <Glyph size={18} units={20} strokeLinejoin="miter">
          <path d="M4 6h12M4 10h12M4 14h12" />
        </Glyph>
        {inbox?.badge}
      </button>
    );
  }
  return <PhoneLogoButton app={app} itemId={itemId} inbox={inbox} />;
}

// The phone's logo, which is Apps (Work Tracker 2023): it opens the Apps drawer with what the corner card held, wears a
// red dot while the Inbox has unread items, and holds the drawer while open. A phone has no Explorer panel, so nothing
// here opens one; the drawer's Explorer tile goes to the Explorer page.
function PhoneLogoButton({
  app,
  itemId,
  inbox,
}: {
  app: BrandApp;
  itemId: string | null;
  inbox: EditorInbox | undefined;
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
        className={`${MENU_BTN} ${open ? MENU_OPEN : 'hover:bg-slate-100 active:bg-slate-100 dark:hover:bg-slate-800 dark:active:bg-slate-800'}`}
      >
        <BrandMark app={app} className="size-7" />
        {count ? (
          <span
            aria-hidden="true"
            data-unread-dot=""
            className="pointer-events-none absolute right-[14%] top-[14%] size-2 rounded-full bg-red-600 ring-2 ring-white dark:ring-slate-900"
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
