'use client';

// The shared automations, on one person's file.
import { AutomationsHost } from '@liveworkspace/automations-ui';
import { automationsScopeFor } from '@liveworkspace/automations-ui/automations-gate';
import { useAutomationsGate } from '@liveworkspace/automations-ui/use-automations-gate';
import dynamic from 'next/dynamic';
import { useMemo, type ReactNode } from 'react';
import { useOfflineMoves } from '@/hooks/persistence/useOfflineMoves';
import { usePersonPage } from '../person/context';
import { PLUMBING } from './plumbing';

const Screen = dynamic(() => import('./Screen').then((m) => m.Screen), { ssr: false });
const Gate = dynamic(() => import('./Gate').then((m) => m.Gate), { ssr: false });

export function PersonAutomations({ children }: { children: ReactNode }) {
  const { person, as, offline, draft } = usePersonPage();
  const { syncToCloud } = useOfflineMoves();
  const { id: ownerId } = as.who;
  const shareCode = as.shareCode ?? null;
  const signedIn = ownerId !== '';
  const scopeInput = useMemo(
    () => ({ ownerId, itemId: person.id, shareCode, tabId: null }),
    [ownerId, person.id, shareCode],
  );
  const level = person.level === 'owner' ? 'edit' : person.level;
  const asked = {
    level,
    structureReadOnly: level !== 'edit',
    offline,
    hydrated: !draft,
    embed: false,
    signedIn,
    authLoaded: true,
    scope: scopeInput,
  };
  const scope = useMemo(
    () =>
      automationsScopeFor({
        level,
        structureReadOnly: level !== 'edit',
        offline,
        hydrated: !draft,
        embed: false,
        signedIn,
        authLoaded: true,
        viewer: ownerId || null,
        scope: scopeInput,
      }),
    [level, offline, draft, signedIn, ownerId, scopeInput],
  );
  const badges = useMemo(
    () => [...(signedIn ? [] : ['Sign In']), ...(offline ? ['Sync Person'] : [])],
    [signedIn, offline],
  );
  const gate = useAutomationsGate({
    ...asked,
    ready: true,
    sync: () => syncToCloud({ id: person.id, name: person.name }),
    badges,
  });
  return (
    <AutomationsHost
      plumbing={PLUMBING}
      scope={scope}
      gate={gate}
      signedIn={signedIn}
      Screen={Screen}
      Gate={Gate}
    >
      {children}
    </AutomationsHost>
  );
}
