'use client';

// What the footer's Tools and the bottom-right pinned bar share (liveworkspace/docs/specs/004-index/footer-tools-menu.md
// "Pinning a tool"; blueprint FM13). They sit in different trees (the tab bar, the canvas's corner), so they meet in
// module stores, as the Tools door does: the tools Tools offers here (each menu publishes its own list), the mode whose
// pins show, and what Tools has open, so a pinned button shows pressed while Tools is open at its tool from it.
import { useEffect, useId, useSyncExternalStore } from 'react';
import type { ChromeToolsItem } from './ChromeToolsMenu';
import { PINNED_TOOLS_ALL } from './tool-pins';

function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next: T) => {
      if (next === value) return;
      value = next;
      for (const l of listeners) l();
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}

// ---- The tools offered here ----

const offered = new Map<string, readonly ChromeToolsItem[]>();
const offeredStore = createStore<readonly ChromeToolsItem[]>([]);

function emitOffered() {
  // One per id, the first menu's: an editor has one Tools, but a frame may mount two for a moment.
  const seen = new Set<string>();
  const out: ChromeToolsItem[] = [];
  for (const list of offered.values())
    for (const item of list) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
  const now = offeredStore.get();
  // The same tools, the same objects: nothing for the bar to draw again.
  if (now.length === out.length && now.every((item, i) => item === out[i])) return;
  offeredStore.set(out);
}

/** A Tools menu's tools, offered to the pinned bar while it is mounted. */
export function usePublishOfferedTools(items: readonly ChromeToolsItem[]): void {
  const key = useId();
  useEffect(() => {
    offered.set(key, items);
    emitOffered();
  }, [key, items]);
  useEffect(
    () => () => {
      offered.delete(key);
      emitOffered();
    },
    [key],
  );
}

const NO_TOOLS: readonly ChromeToolsItem[] = [];
/** Every tool Tools offers here, in Tools' order. */
export function useOfferedTools(): readonly ChromeToolsItem[] {
  return useSyncExternalStore(offeredStore.subscribe, offeredStore.get, () => NO_TOOLS);
}

// ---- The mode whose pins show ----

const modes = new Map<string, string>();
const modeStore = createStore<string>(PINNED_TOOLS_ALL);

/** Shows `mode`'s pins while the caller is mounted (livediagram's Diagram, Draw or Workshop); null keeps `all`. */
export function usePublishToolsMode(mode: string | null | undefined): void {
  const key = useId();
  useEffect(() => {
    if (mode) modes.set(key, mode);
    else modes.delete(key);
    modeStore.set([...modes.values()].at(-1) ?? PINNED_TOOLS_ALL);
    return () => {
      modes.delete(key);
      modeStore.set([...modes.values()].at(-1) ?? PINNED_TOOLS_ALL);
    };
  }, [key, mode]);
}

/** The mode whose pins show: `all` unless the editor names one. */
export function useToolsMode(): string {
  return useSyncExternalStore(modeStore.subscribe, modeStore.get, () => PINNED_TOOLS_ALL);
}

// ---- What Tools has open ----

/** Tools' state, for the bar: the tool open in it and the button it hangs from, and how to close it. */
export type ToolsOpenState = { id: string | null; from: HTMLElement | null; close: () => void };
const CLOSED: ToolsOpenState = { id: null, from: null, close: () => {} };
const openStore = createStore<ToolsOpenState>(CLOSED);

/** Tools says what it has open (null id: closed, or on its home screen). */
export function setToolsOpenState(next: ToolsOpenState | null): void {
  const value = next ?? CLOSED;
  const now = openStore.get();
  if (now.id === value.id && now.from === value.from && now.close === value.close) return;
  openStore.set(value);
}

export function useToolsOpenState(): ToolsOpenState {
  return useSyncExternalStore(openStore.subscribe, openStore.get, () => CLOSED);
}

/** Test seam. */
export function __resetToolsBarStore(): void {
  offered.clear();
  offeredStore.set([]);
  modes.clear();
  modeStore.set(PINNED_TOOLS_ALL);
  openStore.set(CLOSED);
}
