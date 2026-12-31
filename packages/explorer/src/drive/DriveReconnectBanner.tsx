'use client';

// The quiet notice while Google refuses a grant the person gave (liveworkspace/docs/specs/005-drive/drive.md "Tokens"),
// from its own chunk: it shows only after a Drive read says so, and only to the one who can reconnect it.
import { useState } from 'react';
import { ToastCard, ToastNotice } from '@liveworkspace/ui/toast';
import { useBrowserValue } from '../ui/useChanged';
import { useExplorer } from '../explorer/context';
import { driveCardView } from './drive-card-view';

// Closed for this browser tab's session: the sync still needs reconnecting, and the space's card still says so.
const DISMISS_KEY = 'liveworkspace:drive-reconnect-banner-dismissed';

function readDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

/** The notice in the toast stack, bottom centre, where every toast sits (toasts.md "One place for everything that pops
 *  up"), dismissible for the session. Reconnect opens the space's Google Drive card. Nothing is deleted meanwhile. */
export function DriveReconnectBanner({ space }: { space: string }) {
  const { navigate, viewerId } = useExplorer();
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
  return (
    <ToastNotice hold={false}>
      <ToastCard
        tone="warning"
        data-drive-reconnect=""
        message="Google Drive sync is paused."
        actions={[
          {
            label: 'Reconnect',
            onSelect: () => navigate(driveCardView(space, viewerId)),
            primary: true,
          },
        ]}
        onClose={dismiss}
      />
    </ToastNotice>
  );
}
