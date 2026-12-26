'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import { PLATFORM_SITE, workspaceOriginFor } from '@liveworkspace/sites';

const noChange = () => () => {};
const originHere = () => workspaceOriginFor(window.location.host);
const originOnServer = () => PLATFORM_SITE.url;

/** liveworkspace.app's origin from this page: staging's on a staging address, else PLATFORM_SITE's. The served HTML
 *  names PLATFORM_SITE's, as it is one static file for every address. */
export const usePlatformOrigin = () => useSyncExternalStore(noChange, originHere, originOnServer);

/** A link to a page of liveworkspace.app in this page's own environment. `path` starts with `/`, or is empty for the
 *  home page. */
export function PlatformLink({
  path,
  className,
  label,
  children,
}: {
  path: string;
  className?: string;
  label?: string;
  children: ReactNode;
}) {
  return (
    <a href={`${usePlatformOrigin()}${path}`} aria-label={label} className={className}>
      {children}
    </a>
  );
}
