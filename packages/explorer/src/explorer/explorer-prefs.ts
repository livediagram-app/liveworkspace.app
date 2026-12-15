// This browser's own Explorer choice, where the host does not control it: Home's hero hidden, kept per app in
// localStorage (a convenience only). And the host's last word on it, kept per app and person, so a reload paints
// Home as the person left it before the host's setting is read (Work Tracker 1833: a hidden hero showed for a frame,
// then folded away, shifting the page).

import { useCallback, useEffect, useState } from 'react';
import type { App } from '@liveworkspace/index-client';
import { useBrowserValue } from '../ui/useChanged';

const HERO_KEY = (app: App) => `liveworkspace:explorer-hero-hidden:${app}`;
/** The host's setting as last read in this browser: '1' hidden, '0' shown. */
export const HERO_LAST_KEY = (app: App, viewer: string | null) =>
  `liveworkspace:explorer-hero-last:${app}:${viewer ?? ''}`;

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    // No storage: the defaults.
    return null;
  }
}

function store(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // A convenience only.
  }
}

/**
 * Whether Home's hero is hidden: the host's setting, or this browser's own choice.
 *
 * A host that reads its setting after the Explorer mounts (liveworkspace.app reads an account's synced settings once
 * the person is known) passes `controlled` undefined until then. Meanwhile the setting as this browser last read it
 * stands in, so the first paint already matches it and nothing folds away under the person. The Explorer only mounts
 * in the browser (every host waits for the person first); should a host render it on the server, the read is the
 * server's default there and in hydration, so the markup always agrees (useBrowserValue).
 */
export function useHeroHidden(
  app: App,
  controlled?: boolean,
  onHide?: () => void,
  viewer: string | null = null,
) {
  // This browser's choice, read once the page is in the browser; hiding it here wins, for this app.
  const kept = useBrowserValue(() => stored(HERO_KEY(app)) === '1', false);
  const lastKey = HERO_LAST_KEY(app, viewer);
  const last = useBrowserValue(() => stored(lastKey), null);
  const [hiddenFor, setHiddenFor] = useState<App | null>(null);
  // The host's word, kept for the next load once it has said.
  useEffect(() => {
    if (controlled !== undefined) store(lastKey, controlled ? '1' : '0');
  }, [controlled, lastKey]);
  const remembered = last === '1' ? true : last === '0' ? false : undefined;
  const own = hiddenFor === app || (remembered ?? kept);
  const hide = useCallback(() => {
    if (controlled === undefined) {
      setHiddenFor(app);
      store(HERO_KEY(app), '1');
    }
    onHide?.();
  }, [app, controlled, onHide]);
  return [controlled ?? own, hide] as const;
}
