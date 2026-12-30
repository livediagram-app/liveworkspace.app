'use client';

// The Automations screen as livesites draws it (docs/specs/013-workspace/automations.md "The screen"): the
// platform's dialog with the site's kit. Loaded with its own chunk the first time the screen opens
// (SiteAutomationsHost).

import { AutomationsDialog } from '@liveworkspace/automations-ui/AutomationsDialog';
import type { AutomationsScreenProps } from '@liveworkspace/automations-ui/AutomationsHost';
import { AutomationsKitProvider } from '@liveworkspace/automations-ui/kit-context';
import { SITE_AUTOMATIONS_KIT } from './site-kit';

export function SiteAutomationsScreen(props: AutomationsScreenProps) {
  return (
    <AutomationsKitProvider kit={SITE_AUTOMATIONS_KIT}>
      <AutomationsDialog {...props} />
    </AutomationsKitProvider>
  );
}
