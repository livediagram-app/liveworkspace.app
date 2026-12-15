// The host's last word on Home's hero, kept in this browser per app and person (Work Tracker 1833), so Home paints as
// the person left it before the host's setting is read. The Explorer writes it whenever it learns the setting; every
// other place that changes the setting (a Settings switch, an editor's synced preferences) calls rememberHeroHidden,
// so a banner turned back on is never painted hidden on the next load. No React here: Settings imports it without the
// Explorer.

const PREFIX = 'liveworkspace:explorer-hero-last:';

/** The host's setting as last read in this browser: '1' hidden, '0' shown. */
export const HERO_LAST_KEY = (app: string, viewer: string | null) =>
  `${PREFIX}${app}:${viewer ?? ''}`;

/**
 * Notes a change to whether Home's hero is hidden, made outside the Explorer. With `viewer` it writes that person's
 * value for `apps` (every app the browser remembers, when omitted); without one (a Settings page that doesn't know the
 * Explorer's id for the person) it updates every value this browser remembers for those apps, so none is left stale.
 */
export function rememberHeroHidden(
  hidden: boolean,
  { viewer, apps }: { viewer?: string | null; apps?: readonly string[] } = {},
): void {
  const value = hidden ? '1' : '0';
  try {
    if (viewer !== undefined && apps)
      for (const app of apps) localStorage.setItem(HERO_LAST_KEY(app, viewer), value);
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(PREFIX)) keys.push(key);
    }
    for (const key of keys) {
      const [app, ...rest] = key.slice(PREFIX.length).split(':');
      const who = rest.join(':');
      if (apps && !apps.includes(app!)) continue;
      if (viewer !== undefined && who !== (viewer ?? '')) continue;
      localStorage.setItem(key, value);
    }
  } catch {
    // A convenience only.
  }
}
