'use client';

// The Explorer's links on this site (ExplorerShell): its own addresses move inside the page through the client router,
// each carrying `?from=<app>` on so a reload of a later page stays in that app (keepFrom, Work Tracker 1681); anything
// else (an item in its app, which on an app's address is this same origin) is a full page load, never this site's
// client router, which has no such page.

import Link from 'next/link';
import type { LinkComponent } from '@liveworkspace/explorer';
import type { AppName } from '@liveworkspace/sites';
import { keepFrom } from '@/lib/explorer/keep-from';

/** The path of one of the Explorer's own addresses on this origin (`/explorer…`, its query and hash kept), or null. */
export function explorerPath(href: string): string | null {
  const own = href.startsWith('/') || href.startsWith(window.location.origin);
  const path = href.startsWith('/') ? href : href.replace(/^https?:\/\/[^/]+/, '');
  return own && /^\/explorer(?:[/?#]|$)/.test(path) ? path : null;
}

/** The Explorer's link component, keeping `kept` (keptApp) on every move inside it. */
export const linkKeeping = (kept: AppName | null): LinkComponent =>
  function ExplorerLink(props) {
    const path = explorerPath(props.href);
    return path === null ? <a {...props} /> : <Link {...props} href={keepFrom(path, kept)} />;
  };
