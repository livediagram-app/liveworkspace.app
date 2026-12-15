// Show Home Banner changed in Settings (Work Tracker 1833): the Explorer keeps the setting as last read in this browser
// so Home paints as the person left it, so a change made here updates that too. Otherwise a banner turned back on would
// paint hidden on the next load and then unfold, shifting Home.
import { rememberHeroHidden } from '@liveworkspace/explorer/hero-memory';
import type { StoredValue } from '@liveworkspace/settings/catalogue';

/** Notes a Settings change to `homeBanner` (stored true or false); any other key is left alone. */
export function noteHomeBanner(key: string, stored: StoredValue): void {
  if (key === 'homeBanner') rememberHeroHidden(stored === false);
}
