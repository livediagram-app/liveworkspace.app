'use client';

// What the bottom-right cluster's Configure tool opens (docs/specs/026-plan/configure.md "Where it opens"): the tab's
// one configurable surface (a Board tab's board, a Sheet tab's Sheet, a Form tab's form, a Dashboard tab's page)
// registers itself here while someone who may configure it has it on screen; the cluster reads it and offers its
// tool. None (an ordinary tab, a viewer), and the cluster shows no Configure tool.
import { useEffect, useSyncExternalStore } from 'react';

export type ConfigureKind = 'board' | 'sheet' | 'form' | 'dashboard';
export type ConfigureTarget = { kind: ConfigureKind; id: string };

let current: ConfigureTarget | null = null;
// Whether Configure is open over the target: the cluster's tool toggles it, as do the surface's own ways in (a form's
// Fix, Tab Style's rows).
let configuring = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const read = () => current;
const readConfiguring = () => configuring;

/** Registers the surface `id` of `kind` as the tab's to configure while `on`; clears it (and closes Configure) after. */
export function useRegisterConfigurable(kind: ConfigureKind, id: string, on: boolean): void {
  useEffect(() => {
    if (!on) return;
    current = { kind, id };
    emit();
    return () => {
      if (current?.id !== id || current.kind !== kind) return;
      current = null;
      configuring = false;
      emit();
    };
  }, [kind, id, on]);
}

/** The tab's surface Configure opens, or null. */
export function useConfigurableTarget(): ConfigureTarget | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

/** The Board tab's board Configure opens, or null. */
export function useConfigurableBoard(): string | null {
  const target = useConfigurableTarget();
  return target?.kind === 'board' ? target.id : null;
}

/** Opens or closes Configure over the tab's surface. */
export function setConfiguring(on: boolean): void {
  if (configuring === on) return;
  configuring = on;
  emit();
}

/** Whether Configure is open. */
export function useConfiguring(): boolean {
  return useSyncExternalStore(subscribe, readConfiguring, () => false);
}

/** Whether Configure is open over this surface. */
export function useConfiguringHere(kind: ConfigureKind, id: string): boolean {
  const target = useConfigurableTarget();
  return useConfiguring() && target?.kind === kind && target.id === id;
}

/** Whether the tab's surface is of `kind` (so a link may open its Configure rather than press a cog). */
export function configurableKind(): ConfigureKind | null {
  return current?.kind ?? null;
}
