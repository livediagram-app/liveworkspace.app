'use client';

// The Sign In screen a tool in Tools asks for (liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md "From
// Tools"): a tool that needs an account and draws its own view (Draw with AI, Ask AI, Edit with AI) opens no view while
// signed out; its press opens this, the full modal, and Tools closes behind it (Thomas, 2026-12-18). One at a time.
import { useSyncExternalStore } from 'react';
import type { AppName } from '@liveworkspace/sites';
import { GateDialog } from './GateDialog';

type GateAsk = { app: AppName; tool: string };

let asked: GateAsk | null = null;
const listeners = new Set<() => void>();
const set = (next: GateAsk | null) => {
  asked = next;
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Opens the Sign In screen for `tool`. */
export function openSignInGate(ask: GateAsk): void {
  set(ask);
}

/** Where the asked screen draws: mounted once, beside the footer's Tools. */
export function GateDoor() {
  const ask = useSyncExternalStore(
    subscribe,
    () => asked,
    () => null,
  );
  if (!ask) return null;
  return <GateDialog kind="sign_in" app={ask.app} tool={ask.tool} onClose={() => set(null)} />;
}
