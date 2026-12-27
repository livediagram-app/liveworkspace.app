// Whether the open item can be sent from now, for what draws a Send button (liveworkspace/docs/specs/004-index/
// send-to-plan.md "Its entries follow the session"). The answers live in module state the one host sets (the source,
// the page, a drafter), and a bar is often drawn before the host is up, so a button reads them through this hook: it
// appears once the host is up and goes when the session can no longer send. Calling `canSendHere()` in a render is not
// enough: nothing draws the bar again, and the React Compiler keeps the first answer for as long as the bar is up.
import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** An entry's state changed: each button asks its question again. */
export function tellSendReady(): void {
  for (const l of [...listeners]) l();
}

const never = () => false;

/** `ask` (canSendHere, canSendToHere, canSendDiagramHere...) as it stands now, kept current. */
export const useSendReady = (ask: () => boolean): boolean =>
  useSyncExternalStore(subscribe, ask, never);
