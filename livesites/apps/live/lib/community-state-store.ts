import { useSyncExternalStore } from 'react';
import type { CommunityPostState } from '@livesites/api-schema';
import { createListeners } from '@liveworkspace/workbench/lib/listeners';

// Whether each open site has a Community post, and in which state (docs/specs/025-community/community.md),
// as an external store (docs/specs/003-system-architecture/react-state-and-effects.md): seeded from the
// design fetch, updated by the Share dialog's Community section when the owner publishes or removes,
// and read by the header's visibility badge. A store rather than editor state so the badge follows a
// publish without threading it through the editor's state slices.

const states = new Map<string, CommunityPostState | null>();
const listeners = createListeners();

export function setCommunityState(siteId: string, state: CommunityPostState | null): void {
  if (states.get(siteId) === state) return;
  states.set(siteId, state);
  listeners.notify();
}

function getCommunityState(siteId: string | null): CommunityPostState | null {
  return siteId ? (states.get(siteId) ?? null) : null;
}

export function useCommunityState(siteId: string | null): CommunityPostState | null {
  return useSyncExternalStore(
    listeners.subscribe,
    () => getCommunityState(siteId),
    () => null,
  );
}
