// A build's manifest (blueprint site-build.md "The output"): its routes, each page's weight, the fingerprints the
// changes count compares, the pictures and fonts it serves, and connected content's versions.
import type { Site } from '@livesites/design/site';
import type { DrawnPage } from './draw';
import { fingerprints } from './fingerprint';
import { byteLength } from './hash';
import { estimatedBytes } from './pictures';
import type { BuildFile, BuildInput, BuildManifest, PageWeight } from './types';

export function manifestOf(
  input: BuildInput,
  parts: {
    routes: string[];
    weights: PageWeight[];
    drawn: readonly DrawnPage[];
    files: readonly BuildFile[];
    skipped: string[];
    versions: Record<string, string>;
  },
): BuildManifest {
  const site: Site = input.site;
  const usedShas = new Set<string>();
  for (const d of parts.drawn) for (const p of d.pictures) usedShas.add(p.sha);
  for (const address of [
    site.settings.socialImage,
    site.settings.favicon,
    ...site.pages.map((p) => p.seo?.image),
  ])
    if (address) {
      const asset = input.assets.images[address];
      if (asset) usedShas.add(asset.sha);
    }
  const assetsBySha = new Map(Object.values(input.assets.images).map((a) => [a.sha, a] as const));
  const images = [...usedShas].sort();
  const frames = [...new Set(parts.drawn.flatMap((d) => d.frames))].sort();
  return {
    buildVersion: 1,
    routes: parts.routes,
    pages: parts.weights,
    fingerprints: fingerprints(site),
    images,
    fonts: input.assets.fonts.map((f) => f.sha),
    skipped: parts.skipped,
    ...(Object.keys(parts.versions).length ? { connected: parts.versions } : {}),
    ...(frames.length ? { frames } : {}),
    totalBytes: parts.files.reduce((sum, f) => sum + byteLength(f.body), 0),
    imageBytesOriginal: images.reduce((sum, sha) => sum + (assetsBySha.get(sha)?.bytes ?? 0), 0),
    imageBytesServed: images.reduce((sum, sha) => {
      const a = assetsBySha.get(sha);
      return sum + (a ? estimatedBytes(a, 768) : 0);
    }, 0),
  };
}
