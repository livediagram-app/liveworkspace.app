'use client';

// The quiet banner while Google refuses the stored grant (liveworkspace/docs/specs/005-drive/drive.md "Tokens"), from its own
// chunk: it shows only after a Drive read says so.
import { useState } from 'react';
import { ToastCard, ToastNotice } from '@liveworkspace/ui/toast';
import { driveConnectUrl, withCloudSyncOpen } from '@liveworkspace/drive/client';
import { useBrowserValue } from '../ui/useChanged';

// Closed for this browser tab's session: the connection still needs reconnecting, and Cloud Sync still says so.
const DISMISS_KEY = 'liveworkspace:drive-reconnect-banner-dismissed';

function readDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

/** The quiet banner while Google refuses the stored grant (liveworkspace/docs/specs/005-drive/drive.md "Tokens"): bottom-left,
 *  dismissible for the session. Nothing is deleted meanwhile. */
export function DriveReconnectBanner({
  workspaceOrigin,
  settingsParam = 'profile',
}: {
  workspaceOrigin: string;
  // How this page's Settings deep link names Account > Profile, to come back with Cloud Sync open.
  settingsParam?: string;
}) {
  // Read after the first paint, so a prerendered page and the browser agree.
  const stored = useBrowserValue(readDismissed, true);
  const [closed, setDismissed] = useState(false);
  if (stored || closed) return null;
  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // A convenience only.
    }
    setDismissed(true);
  };
  // A notice in the toast stack, bottom centre, where every toast sits (toasts.md "One place for everything that pops
  // up"), not a card of its own in the corner.
  return (
    <ToastNotice hold={false}>
      <ToastCard
        tone="warning"
        data-drive-reconnect=""
        message="Google Drive sync is paused."
        actions={[
          {
            label: 'Reconnect',
            // Drawn only after the first paint (dismissed until then), so the page's own address is known here.
            href: driveConnectUrl(
              workspaceOrigin,
              withCloudSyncOpen(window.location.href, settingsParam),
            ),
            primary: true,
          },
        ]}
        onClose={dismiss}
      />
    </ToastNotice>
  );
}
