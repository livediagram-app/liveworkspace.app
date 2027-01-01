// Background videos on a published page (docs/specs/040-publishing/publishing.md "Videos"): each `<video>` the
// renderer drew from a link plays the site's own copy, served from `/_media/<sha>`; one the build has no copy of is
// left out, so its poster (the picture under it) shows instead. Pure.

import { hasBackdrop, type Site, type SiteNode } from '@livesites/design/site';
import { writeTag } from './html';
import { mediaPath, rootOf } from './pictures';
import { videoFiles } from './media/media';
import { elementRanges } from './tree';
import type { BuildAssets } from './types';

/** Every video file address a site plays, behind its sections and groups or on a press, each once, in the order met: what the api
 *  fetches before a build. */
export function videoAddresses(site: Site): string[] {
  const out = new Set<string>();
  const walk = (node: SiteNode) => {
    const p = node.props;
    if (hasBackdrop(p) && p.bgMedia === 'video' && p.bgVideo && !p.hidden)
      out.add(p.bgVideo.trim());
    for (const child of node.children ?? []) walk(child);
  };
  for (const section of site.sections) walk(rootOf(site, section));
  // And the ones a visitor plays (media/media.ts).
  for (const url of videoFiles(site).videos) out.add(url);
  return [...out];
}

export type RewrittenVideos = {
  html: string;
  /** The addresses a `<video>` named that the build had no copy of (each left out). */
  missing: string[];
};

/** Point every `<video>`'s source at the site's own copy, or leave the video out. */
export function rewriteVideos(html: string, assets: Pick<BuildAssets, 'videos'>): RewrittenVideos {
  if (!html.includes('<video')) return { html, missing: [] };
  const ranges = elementRanges(html);
  const missing: string[] = [];
  let out = '';
  let at = 0;
  for (const r of ranges) {
    if (r.tag.name !== 'video' || r.tag.start < at) continue;
    const source = ranges.find(
      (s) => s.tag.name === 'source' && s.tag.start > r.tag.start && s.tag.start < r.close,
    );
    const src = source?.tag.attrs.get('src') ?? '';
    const asset = src ? assets.videos?.[src] : undefined;
    out += html.slice(at, r.tag.start);
    if (!asset || !source) {
      if (src) missing.push(src);
      at = r.close;
      continue;
    }
    out +=
      html.slice(r.tag.start, source.tag.start) +
      writeTag('source', [
        ['src', mediaPath(asset.sha)],
        ['type', asset.contentType],
        ['media', source.tag.attrs.get('media') ?? null],
      ]);
    at = source.tag.end;
  }
  return { html: out + html.slice(at), missing };
}
