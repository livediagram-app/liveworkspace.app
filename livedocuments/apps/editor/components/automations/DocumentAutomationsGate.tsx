'use client';

// The gate before the Automations screen: the platform's (liveworkspace/docs/specs/018-automations/automations.md "Who
// may do what"), the shared Sync and Sign In screens. An item kept Offline syncs first; a guest on a stored item signs
// in first, back to it with the screen open (`?automations=1`). Loaded with its own chunk the first time.

import { AutomationsSyncGate } from '@liveworkspace/automations-ui/AutomationsSyncGate';
import type { AutomationsGate } from '@liveworkspace/automations-ui/AutomationsHost';
import { authHrefWithReturn } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { syncFailureMessage } from '@/lib/offline/offline-convert';

const signIn = (returnTo: string) => authHrefWithReturn('/sign-in/', returnTo);

export function DocumentAutomationsGate({
  gate,
  onClose,
}: {
  gate: AutomationsGate;
  onClose: () => void;
}) {
  return (
    <AutomationsSyncGate
      gate={gate}
      onClose={onClose}
      app="livedocuments"
      signIn={signIn}
      describeFailure={syncFailureMessage}
    />
  );
}
