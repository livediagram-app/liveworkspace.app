// Which apps, in the address (liveworkspace/docs/specs/004-index/one-explorer.md "Which apps, several at once"):
// `?apps=livediagram,liveplanner`, on every page of the Explorer while some are chosen.

import type { App } from '@liveworkspace/index-client';

export const APPS_PARAM = 'apps';

/** An Explorer page's address with the chosen apps in it; as it is for All Apps. */
export function withApps(href: string, apps: readonly App[] | null): string {
  if (!apps || apps.length === 0) return href;
  return `${href}${href.includes('?') ? '&' : '?'}${APPS_PARAM}=${apps.join(',')}`;
}
