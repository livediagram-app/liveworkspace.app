'use client';
// A guest's press of a way into describing with AI (docs/specs/030-site/site-ai.md "A guest"): the platform's one Sign
// In screen (liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md), naming what asked, in place of the
// field, so nobody types a description only to be told it needs an account. Sign In comes back to this very site (the
// screen's own return path); Not Now closes it. One screen at a time, drawn by the one door the site's panels mount
// (DescribeSignInDoor), so a way in inside a menu or a phone's sheet can step aside for it. Its code loads only once a
// guest presses.
import dynamic from 'next/dynamic';
import { useCallback, useSyncExternalStore } from 'react';
import { useDeferredAuth } from '@liveworkspace/workbench/components/providers/deferred-auth';

const GateDialog = dynamic(
  () => import('@liveworkspace/workbench/components/gate/GateDialog').then((m) => m.GateDialog),
  { ssr: false },
);

/** What asked, as the screen names it. */
export type DescribeWay = 'Describe a Section' | 'Describe a Site' | 'Build with AI';

type Asked = { way: DescribeWay; onNotNow: (() => void) | undefined };

let asked: Asked | null = null;
const listeners = new Set<() => void>();
const set = (next: Asked | null) => {
  asked = next;
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Whether this session is a guest's: only once sign-in has answered, so an account's press is never gated while the
 *  page opens (the api's refusal is the backstop meanwhile). */
export function useDescribeGuest(): boolean {
  const { authLoaded, isSignedIn } = useDeferredAuth();
  return authLoaded && !isSignedIn;
}

/** A way in's gate: `guest`, and `ask`, true when it opened the screen (so the press does nothing else). */
export type DescribeGate = { guest: boolean; ask: () => boolean };

/** The gate for `way`. `onNotNow`: after Not Now (or the close), the way in's host putting back what stepped aside. */
export function useDescribeSignIn(way: DescribeWay, onNotNow?: () => void): DescribeGate {
  const guest = useDescribeGuest();
  const ask = useCallback(() => {
    if (!guest) return false;
    set({ way, onNotNow });
    return true;
  }, [guest, way, onNotNow]);
  return { guest, ask };
}

/** Where the asked screen draws: mounted once, with the site's panels. */
export function DescribeSignInDoor() {
  const ask = useSyncExternalStore(
    subscribe,
    () => asked,
    () => null,
  );
  const guest = useDescribeGuest();
  if (!ask || !guest) return null;
  return (
    <GateDialog
      kind="sign_in"
      app="livesites"
      tool={ask.way}
      onClose={() => {
        set(null);
        ask.onNotNow?.();
      }}
    />
  );
}

/** Tests: no screen asked. */
export function resetDescribeSignInForTests(): void {
  asked = null;
}
