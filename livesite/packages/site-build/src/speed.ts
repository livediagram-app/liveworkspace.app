// Speed checks (docs/specs/040-publishing/publishing.md "Speed checks", blueprint site-build.md "Speed"): what each
// page weighs, measured from the build, and the Core Web Vitals estimated from that for a mid-range phone on 4G. The
// estimates are labelled as such wherever they are shown. Pure.

import type { PageWeight, Rating, Vitals } from './types';

/** The model's phone and network (blueprint DEFAULTS P7). */
export const RTT_MS = 150;
export const THROUGHPUT_BYTES_PER_S = 1_600_000 / 8;
export const EDGE_TTFB_MS = 100;
export const CPU_SLOWDOWN = 4;
/** Text compresses to about this share on the wire (gzip or Brotli at the edge). */
export const TEXT_COMPRESSION = 0.3;
const RENDER_MS = 50;

/** Core Web Vitals thresholds: good at or under the first, poor over the second. */
export const THRESHOLDS = {
  lcp: [2500, 4000],
  cls: [0.1, 0.25],
  inp: [200, 500],
} as const;

export function rate(value: number, [good, poor]: readonly [number, number]): Rating {
  return value <= good ? 'good' : value <= poor ? 'needs-work' : 'poor';
}

export type CriticalPath = {
  htmlBytes: number;
  cssBytes: number;
  /** The preloaded heading font, 0 when none. */
  fontBytes: number;
  /** The LCP picture at a phone's width, 0 when the LCP element is text. */
  lcpImageBytes: number;
  jsBytes: number;
  /** Pictures above the fold without a size (0 for every build: each `<img>` gets its size). */
  unsizedAboveFold: number;
};

/** The estimate for one page. */
export function estimateVitals(path: CriticalPath): Vitals {
  const wire =
    (path.htmlBytes + path.cssBytes + path.jsBytes) * TEXT_COMPRESSION +
    path.fontBytes +
    path.lcpImageBytes;
  // TTFB, then the HTML; CSS and the preloads start in parallel one round trip later.
  const lcpMs = Math.round(
    EDGE_TTFB_MS + RTT_MS + RTT_MS + (wire / THROUGHPUT_BYTES_PER_S) * 1000 + RENDER_MS,
  );
  const cls = Math.round(path.unsizedAboveFold * 0.05 * 100) / 100;
  const inpMs = Math.round(40 + (path.jsBytes / 1000) * CPU_SLOWDOWN);
  return {
    lcpMs,
    cls,
    inpMs,
    ratings: {
      lcp: rate(lcpMs, THRESHOLDS.lcp),
      cls: rate(cls, THRESHOLDS.cls),
      inp: rate(inpMs, THRESHOLDS.inp),
    },
    estimated: true,
  };
}

/** A size in the panel's words: "412 KB", "1.8 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

/** What to change on a page whose estimate is not good, in its words. */
export function fixesFor(
  page: Pick<PageWeight, 'route' | 'htmlBytes' | 'cssBytes' | 'lcp' | 'vitals'>,
  lcpImageBytes: number,
): string[] {
  const where = page.route === '/' ? 'the home page' : page.route;
  const fixes: string[] = [];
  if (page.vitals.ratings.lcp !== 'good') {
    if (page.lcp.kind === 'image' && lcpImageBytes > 150_000)
      fixes.push(
        `The main picture on ${where} is ${formatBytes(lcpImageBytes)} at a phone's width. Use a smaller picture or crop it.`,
      );
    if (page.htmlBytes > 150_000)
      fixes.push(
        `${where === 'the home page' ? 'The home page' : where} is long (${formatBytes(page.htmlBytes)} of HTML). Move some sections to their own page.`,
      );
    if (fixes.length === 0)
      fixes.push(
        `${where === 'the home page' ? 'The home page' : where} loads a lot before it shows. Use fewer, smaller pictures near the top.`,
      );
  }
  if (page.vitals.ratings.cls !== 'good')
    fixes.push(`A picture near the top of ${where} has no size, so the page moves as it loads.`);
  return fixes;
}
