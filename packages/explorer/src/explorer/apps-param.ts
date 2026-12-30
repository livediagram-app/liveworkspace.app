// Which apps, in the address (liveworkspace/docs/specs/004-index/one-explorer.md "Which apps, several at once"):
// `?apps=livediagram,liveplanner`, on every page of the Explorer while some are chosen.

import type { App } from '@liveworkspace/index-client';
import { EXPLORER_APPS_PARAM } from '@liveworkspace/sites';

// The one name, shared with the apps' own pages, whose Explorer links name their app in it (Work Tracker 2051).
export const APPS_PARAM = EXPLORER_APPS_PARAM;

/** An Explorer page's address with the chosen apps in it; as it is for All Apps. */
export function withApps(href: string, apps: readonly App[] | null): string {
  if (!apps || apps.length === 0) return href;
  return `${href}${href.includes('?') ? '&' : '?'}${APPS_PARAM}=${apps.join(',')}`;
}
