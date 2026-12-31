'use client';
// The favicon as it is published (docs/specs/040-publishing/publishing.md "SEO and social"): the site's own picture cut
// square, or the automatic one, drawn by the build itself, so what shows here is what a browser tab gets.
import { useMemo } from 'react';
import type { Site } from '@livesites/design/site';
import { initialFaviconSvg, siteNameOf } from '@livesites/site-build';
import { ShownPicture } from './PictureChoices';

export function InitialFavicon({ site }: { site: Site }) {
  const { palette } = site.theme;
  const name = siteNameOf(site);
  const src = useMemo(
    () =>
      `data:image/svg+xml,${encodeURIComponent(
        initialFaviconSvg(name, palette.accent, palette['accent-ink']),
      )}`,
    [name, palette],
  );
  return <img src={src} alt="" draggable={false} className="block size-full" />;
}

export function FaviconImage({ site, ownerId }: { site: Site; ownerId: string | null }) {
  const { favicon } = site.settings;
  return favicon ? (
    <ShownPicture ownerId={ownerId} src={favicon} />
  ) : (
    <InitialFavicon site={site} />
  );
}
