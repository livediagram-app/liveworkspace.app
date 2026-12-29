'use client';

// Gives the editor its Automations and draws the screen while it is open (docs/specs/013-workspace/automations.md
// "Where it is"; blueprint automations.md "Editor", "The door"): the platform's host with livesites's plumbing, its
// screen and its gate, and the open site the screen reads (SiteItemContext). The screen's code (the
// platform's dialog with the site's kit) and the gate's load the first time each opens
// (docs/specs/016-platform/web-performance.md), so a site whose Editor never opens them pays nothing for them;
// site-automations-lazy.test.ts keeps this file, the footer's row and the plumbing free of both.

import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';
import { AutomationsHost } from '@liveworkspace/automations-ui';
import { SiteItemContext } from './site-item';
import { SITE_AUTOMATIONS_PLUMBING } from './site-plumbing';
import type { SiteAutomations } from './use-site-automations';

const SiteAutomationsScreen = dynamic(
  () => import('./SiteAutomationsScreen').then((m) => m.SiteAutomationsScreen),
  { ssr: false },
);
const SiteAutomationsGate = dynamic(
  () => import('./SiteAutomationsGate').then((m) => m.SiteAutomationsGate),
  { ssr: false },
);

export function SiteAutomationsHost({
  scope,
  gate,
  signedIn,
  item,
  children,
}: SiteAutomations & { children: ReactNode }) {
  return (
    <SiteItemContext value={item}>
      <AutomationsHost
        plumbing={SITE_AUTOMATIONS_PLUMBING}
        scope={scope}
        gate={gate}
        signedIn={signedIn}
        Screen={SiteAutomationsScreen}
        Gate={SiteAutomationsGate}
      >
        {children}
      </AutomationsHost>
    </SiteItemContext>
  );
}
