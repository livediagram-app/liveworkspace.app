'use client';

// An app's own sections at the top of the phone's Apps drawer (liveworkspace/docs/specs/011-workbench/phone-apps-drawer.md
// "The app's section"): controls the phone's top row no longer holds, such as livediagram's editor mode switch and the
// palette's selection mode (Work Tracker 1989). Each publishes under its own key and order while on a phone, and the
// open drawer draws them under its header, lowest order first. One editor runs per page, so one section per key; the
// last to publish a key wins and its unpublish clears only its own.

import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

/** Where a section goes: its key (one section per key) and its place, lowest first. */
export type PhoneAppsSlot = { key: string; order: number };
const APP_SLOT: PhoneAppsSlot = { key: 'app', order: 0 };

const sections = new Map<string, { node: ReactNode; order: number }>();
const NONE: readonly ReactNode[] = [];
let snapshot: readonly ReactNode[] = NONE;
const listeners = new Set<() => void>();
const tell = () => {
  snapshot = sections.size
    ? [...sections.values()].sort((a, b) => a.order - b.order).map((s) => s.node)
    : NONE;
  for (const l of [...listeners]) l();
};

/** Publishes `node` as a drawer section at `slot` while `active`, and clears it when inactive or unmounted. */
export function usePhoneAppsSection(
  node: ReactNode,
  active: boolean,
  slot: PhoneAppsSlot = APP_SLOT,
): void {
  const { key, order } = slot;
  useLayoutEffect(() => {
    if (!active || !node) return undefined;
    sections.set(key, { node, order });
    tell();
    return () => {
      if (sections.get(key)?.node !== node) return;
      sections.delete(key);
      tell();
    };
  }, [node, active, key, order]);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const read = () => snapshot;
const readServer = () => NONE;

/** The sections the drawer draws now, in order. */
export function usePhoneAppsSectionNodes(): readonly ReactNode[] {
  return useSyncExternalStore(subscribe, read, readServer);
}

// Whether a phone's Apps button is on screen, so a control can move into its drawer: counted, as a split view may
// draw two editors' menu cards at once.
let drawers = 0;
const drawerListeners = new Set<() => void>();
const tellDrawers = () => {
  for (const l of [...drawerListeners]) l();
};

/** Says an Apps drawer is offered while `active` (the phone's Apps button, mounted). */
export function usePublishPhoneAppsDrawer(active: boolean): void {
  useEffect(() => {
    if (!active) return undefined;
    drawers += 1;
    tellDrawers();
    return () => {
      drawers -= 1;
      tellDrawers();
    };
  }, [active]);
}

const subscribeDrawers = (l: () => void) => {
  drawerListeners.add(l);
  return () => {
    drawerListeners.delete(l);
  };
};

/** Whether a phone's Apps drawer is offered on this page now. */
export function usePhoneAppsDrawerOffered(): boolean {
  return useSyncExternalStore(
    subscribeDrawers,
    () => drawers > 0,
    () => false,
  );
}

// The open drawer's Close, for a section control that acts: it closes the drawer first, as a tile does, so a press
// behaves the same whether or not the app's top row redraws around it (a Draw tab moves livediagram's menu card).
const CloseContext = createContext<() => void>(() => undefined);
/** Gives the section the drawer's Close (AppsDrawer wraps the section in it). */
export const PhoneAppsSectionClose = CloseContext.Provider;
/** Closes the Apps drawer the section is drawn in (a no-op outside one). */
export function useClosePhoneApps(): () => void {
  return useContext(CloseContext);
}

/** Clears the sections and the drawer count between tests. */
export function resetPhoneAppsSectionForTests(): void {
  sections.clear();
  drawers = 0;
  tell();
  tellDrawers();
}
