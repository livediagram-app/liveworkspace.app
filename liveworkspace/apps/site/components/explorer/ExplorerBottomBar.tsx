'use client';

// The Explorer's bottom bar (liveworkspace/docs/specs/010-site/site.md "The Explorer", The bottom bar): stuck to the foot of the
// page, as the apps' own Explorers had it, its controls on the right: Search, Google Drive's sync icon (for whoever
// runs a space with a sync; drive.md "The Explorer's sync indicator"), Settings (a guest's too, on an app's
// address), Notifications (the bell) and Appearance. Search and Appearance have their names beside their icons on a
// wide screen, icons alone on a narrow one; Settings and the bell are icons alone at every width (Work Tracker 1674),
// named in their hover cards. Its hints are portalled and open upward.
// The toasts and the Drive reconnect notice stand on it (`--explorer-floor`, EXPLORER_FLOOR).

import { SearchIcon, SettingsIcon } from '@livediagram/ui';
import { SiteAppearanceToggle } from '@/lib/appearance/appearance-hooks';
import { HoverCard } from '@liveworkspace/ui';
import { ToastBell } from '@liveworkspace/ui/toast';
import { FeedbackButton } from '@liveworkspace/feedback/ui';
import { isFeedbackApp } from '@liveworkspace/feedback';
import { useMemo, type ComponentType } from 'react';
import { useSession } from '@/lib/session';
import { workspaceIdentity } from '@/lib/explorer/token';

/** The bar's height, which the page hands the Explorer as `--explorer-floor`. */
export const EXPLORER_FLOOR = '3rem';

// The apps' bottom-bar controls (livediagram's chrome-button CHROME_BTN), widened for their names on a wide screen.
const BTN =
  'relative touch-target ml-0.5 flex h-7 min-w-7 shrink-0 items-center justify-center gap-1.5 rounded-md md:px-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 sm:ml-1 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white';

// The control's name, beside its icon from `md` up; the icon alone (and its aria-label) below.
const LABEL = 'text-xs font-medium max-md:hidden';

// The person's email for Send Feedback's reply (an account's, or none) and their workspace token for its per-person
// budget (liveworkspace/docs/specs/007-community/feedback.md "Sending").
async function workspaceToken(): Promise<string | null> {
  const identity = await workspaceIdentity();
  return identity?.kind === 'account' ? identity.token : null;
}

function ExplorerFeedback({ appName }: { appName: string | null }) {
  const session = useSession();
  const email = session.state === 'in' ? session.email || null : null;
  const sender = useMemo(() => ({ email, getToken: workspaceToken }), [email]);
  return (
    <FeedbackButton
      app={appName && isFeedbackApp(appName) ? appName : 'liveworkspace'}
      sender={sender}
      className={BTN}
    />
  );
}

export function ExplorerBottomBar({
  appName,
  onOpenSearch,
  onPrepareSearch,
  settingsHref,
  onOpenSettings,
  onPrepareSettings,
  settingsKept = 'account',
  sync: Sync,
}: {
  // The app's name, for Settings' hover card; null for none.
  appName: string | null;
  onOpenSearch: () => void;
  // Pointed at: the panel's code is fetched ahead of the press.
  onPrepareSearch: () => void;
  // The account's settings page, for a person signed in: the button's way there before the panel's code loads.
  settingsHref: string | null;
  // The Settings panel, opened over the page (as the apps' Explorers did) rather than followed.
  onOpenSettings?: () => void;
  // Pointed at: the panel's code and the app's catalogue are fetched ahead of the press.
  onPrepareSettings?: () => void;
  // Where the settings are kept: the account's, or (a guest on an app's address) this browser.
  settingsKept?: 'account' | 'browser';
  // Google Drive's sync icon, drawn in the bar's control chrome left of Settings: the Explorer hands it over (its
  // `footer`), and it draws nothing for whoever runs no space with a sync.
  sync?: ComponentType<{ className: string }> | undefined;
}) {
  const settingsLabel = appName ? `${appName} Settings` : 'Settings';
  return (
    <div
      data-explorer-bottom-bar=""
      // The toast stack stands on it (liveworkspace/docs/specs/016-notifications/toasts.md "Placement").
      data-toast-floor=""
      className="sticky bottom-0 z-30 flex h-12 shrink-0 items-center justify-end gap-2 sm:gap-0 border-t border-slate-200 bg-white px-3 dark:border-slate-800 dark:bg-slate-900"
    >
      <HoverCard title="Search" description="Find items, folders, teams, help and settings.">
        <button
          type="button"
          onClick={onOpenSearch}
          onPointerEnter={onPrepareSearch}
          onFocus={onPrepareSearch}
          aria-label="Search"
          aria-keyshortcuts="Meta+K Control+K"
          className={BTN}
        >
          <SearchIcon size={14} />
          <span className={LABEL}>Search</span>
        </button>
      </HoverCard>
      {Sync ? <Sync className={BTN} /> : null}
      {onOpenSettings || settingsHref ? (
        <HoverCard
          title={settingsLabel}
          description={
            appName
              ? `Your ${appName} settings, kept ${settingsKept === 'browser' ? 'in this browser' : 'for your account'}.`
              : 'Your account’s settings, for every app.'
          }
        >
          {onOpenSettings ? (
            <button
              type="button"
              onClick={onOpenSettings}
              onPointerEnter={onPrepareSettings}
              onFocus={onPrepareSettings}
              aria-label={settingsLabel}
              aria-haspopup="dialog"
              data-explorer-settings=""
              className={BTN}
            >
              <SettingsIcon size={16} />
            </button>
          ) : (
            <a
              href={settingsHref ?? undefined}
              aria-label={settingsLabel}
              data-explorer-settings=""
              className={BTN}
            >
              <SettingsIcon size={16} />
            </a>
          )}
        </HoverCard>
      ) : null}
      {/* The notification list (liveworkspace/docs/specs/016-notifications/toasts.md): an icon alone, right of
          Settings; the Explorer's toasts collapse into it as they leave. */}
      {/* The bell and the light / dark switch, a pair (the owner, 2026-11-20). From `sm` up every control stands 4px from the
          next (its own `sm:ml-1`, the bar giving no gap), so the space after Settings is the space everywhere else
          (Work Tracker 1557). */}
      {/* Send Feedback (liveworkspace/docs/specs/007-community/feedback.md "Where it is"): a smiley alone, just left of
          the bell. */}
      <ExplorerFeedback appName={appName} />
      <span className="inline-flex shrink-0 items-center">
        <ToastBell className={BTN} />
        <SiteAppearanceToggle look="rail" labelFrom="md" className="ml-0.5 sm:ml-1" />
      </span>
    </div>
  );
}
