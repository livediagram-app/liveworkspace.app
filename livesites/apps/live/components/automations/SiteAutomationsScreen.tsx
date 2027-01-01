'use client';

// The Automations screen as livesites draws it (docs/specs/013-workspace/automations.md "The screen"): the
// platform's dialog with the site's kit. Loaded with its own chunk the first time the screen opens
// (SiteAutomationsHost).

import { useCallback } from 'react';
import type { AutomationsTarget } from '@liveworkspace/automations-ui/AutomationsContext';
import { AutomationsDialog } from '@liveworkspace/automations-ui/AutomationsDialog';
import type { AutomationsScreenProps } from '@liveworkspace/automations-ui/AutomationsHost';
import { AutomationsKitProvider } from '@liveworkspace/automations-ui/kit-context';
import { openTimed } from '@/components/timed/timed-store';
import { SITE_AUTOMATIONS_KIT } from './site-kit';

export function SiteAutomationsScreen(props: AutomationsScreenProps) {
  const { onTarget, onClose } = props;
  // Closed for the Holidays has a window of its own, with the page in it (timed-changes.md).
  const go = useCallback(
    (next: AutomationsTarget) => {
      if (next.view !== 'rule' || next.template !== 'holidays') return onTarget(next);
      onClose();
      openTimed({ kind: 'form', form: 'holidays' });
    },
    [onTarget, onClose],
  );
  return (
    <AutomationsKitProvider kit={SITE_AUTOMATIONS_KIT}>
      <AutomationsDialog {...props} onTarget={go} />
    </AutomationsKitProvider>
  );
}
