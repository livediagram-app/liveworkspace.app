'use client';

// Whether My Work's Usage tab shows (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs", Work Tracker
// 1633): the person's own summary once the subscription service has answered, 'loading' until then, and null where
// usage can't be shown (Pro off, signed out, the service unreachable). It reads the subscription the page already
// holds: no request of its own.

import type { PersonalSubscription } from '@liveworkspace/subscription';
import { proOn, useSubscription } from '@liveworkspace/subscription-ui';

export type OwnUsage = PersonalSubscription | 'loading' | null;

export function useOwnUsage(): OwnUsage {
  const load = useSubscription();
  if (!proOn()) return null;
  if (load.status === 'loading') return 'loading';
  return load.status === 'ready' ? load.me.personal : null;
}
