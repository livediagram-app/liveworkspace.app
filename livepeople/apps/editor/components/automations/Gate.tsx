'use client';

import type { AutomationsGate } from '@liveworkspace/automations-ui/AutomationsHost';
import { AutomationsSyncGate } from '@liveworkspace/automations-ui/AutomationsSyncGate';
import { authHrefWithReturn } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { moveFailure } from '@/lib/offline/move';

export const Gate = ({ gate, onClose }: { gate: AutomationsGate; onClose: () => void }) => (
  <AutomationsSyncGate
    gate={gate}
    onClose={onClose}
    app="livepeople"
    signIn={(returnTo) => authHrefWithReturn('/sign-in/', returnTo)}
    describeFailure={moveFailure}
  />
);
