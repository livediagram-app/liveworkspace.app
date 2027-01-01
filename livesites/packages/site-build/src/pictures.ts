// Pictures on a published page (docs/specs/040-publishing/publishing.md "Pictures", blueprint site-build.md
// "Pictures"): every `<img>` the renderer drew from an uploaded picture becomes a sized, responsive picture served
// from the site's own address, the hero eager and first, the rest lazy. Pure.

import type { PictureShape } from '@livesites/api-schema/publish';
import {
  FILE_PATH,
  framedTree,
  hasBackdrop,
  isMedia,
  type FramedNode,
  type Site,
  type SiteNode,
  type SiteSection,
} from '@livesites/design/site';
import { esc, writeTag, type Tag } from './html';
import type { Range } from './tree';
import type { BuildAssets, ImageAsset } from './types';

/** The widths every picture is offered in (blueprint DEFAULTS P4). */
export const PICTURE_WIDTHS = [480, 768, 1080, 1440, 1920] as const;
/** The width the `src` names when the browser reads no `srcset` (DEFAULTS P5). */
const SRC_WIDTH = 1080;
/** The width a phone loads, for the page-weight estimate. */
export const PHONE_PICTURE_WIDTH = 768;

/** Where a picture is served: its original, one width of it, or a shape (a favicon's, a shared link's). */
export function mediaPath(sha: string, width?: number | PictureShape): string {
  return width === undefined ? `/_media/${sha}` : `/_media/${sha}/${width}`;
}

/** The widths a picture is offered in: never wider than its original; its own width when it is under the smallest. */
export function widthsFor(asset: Pick<ImageAsset, 'width'>): number[] {
  const fits = PICTURE_WIDTHS.filter((w) => w <= asset.width);
  return fits.length > 0 ? fits : [Math.max(1, Math.round(asset.width))];
}

/** Every picture address a site's nodes name (`src`, and the site's and pages' social pictures and favicon), each
 *  once, in the order met: what the api fetches before a build. */
export function pictureAddresses(site: Site): string[] {
  const out = new Set<string>();
  const add = (src: string | undefined) => {
    if (src && !src.startsWith('data:')) out.add(src);
  };
  const walk = (node: SiteNode) => {
    // A link's `src` is its logo (a header's, left of the site name).
    // A video's or an embed's still is its source's, unless it is the person's own (media/media.ts stillAddresses).
    const still = isMedia(node.props)
      ? node.props.media === 'video'
        ? node.props.video
        : node.props.embed
      : null;
    if ((node.type === 'image' && (!still || still.own)) || node.type === 'link') {
      add(node.props.src);
      add(node.overrides?.tablet?.src);
      add(node.overrides?.phone?.src);
    }
    // A section's or group's background picture, or its video's poster (render-backdrop.ts).
    if (hasBackdrop(node.props)) add(node.props.bgSrc);
    for (const child of node.children ?? []) walk(child);
  };
  for (const section of site.sections) walk(rootOf(site, section));
  add(site.settings.socialImage);
  add(site.settings.favicon);
  for (const page of site.pages) add(page.seo?.image);
  return [...out];
}

/** A section's tree as it is drawn: its component's, when it shows one. */
export function rootOf(site: Site, section: SiteSection): SiteNode {
  if (!section.componentId) return section.root;
  return site.components?.find((c) => c.id === section.componentId)?.root ?? section.root;
}

// --- sizes --------------------------------------------------------------------------------------------------------

/** How wide each content width runs at Desktop, in CSS px; `full` runs the whole window. */
const CONTENT_PX: Record<string, number | null> = {
  narrow: 720,
  normal: 1120,
  wide: 1280,
  full: null,
};

type Share = { desktop: number; tablet: number; phone: number };

function childShare(node: SiteNode, child: SiteNode, bp: 'desktop' | 'tablet' | 'phone'): number {
  const children = node.children ?? [];
  if (children.length === 0) return 1;
  // What a layout sets for a tablet itself (Feature stacks its row, Swipe Row goes two across).
  const tablet = bp === 'tablet' ? node.overrides?.tablet : undefined;
  const direction = tablet?.direction ?? node.props.direction ?? 'column';
  if (direction === 'column') return 1;
  if (direction === 'grid') {
    const cols = Math.max(1, Math.min(6, node.props.columns ?? children.length));
    const at =
      bp === 'desktop'
        ? cols
        : bp === 'tablet'
          ? (tablet?.columns ?? (cols >= 4 ? 2 : Math.min(cols, 3)))
          : node.props.phoneLayout === 'two-up'
            ? Math.min(cols, 2)
            : node.props.phoneLayout === 'swipe'
              ? 1 / 0.8
              : 1;
    return 1 / at;
  }
  // A row: Phone stacks it; Desktop and Tablet share by grow.
  if (bp === 'phone') return 1;
  const total = children.reduce((sum, c) => sum + Math.max(0.1, c.props.grow ?? 1), 0);
  return Math.max(0.1, child.props.grow ?? 1) / total;
}

/** Each image node's `sizes`, from where it sits in its section's layout. */
export function sizesFor(site: Site): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (node: FramedNode, share: Share, contentPx: number | null) => {
    if (node.type === 'image') {
      const pct = (n: number) => `${Math.max(10, Math.min(100, Math.round(n * 100)))}vw`;
      // A share picture in a row's narrow column, which starts `flush` px wide (share-pictures.ts).
      const desktop = node.flush
        ? `${Math.round((contentPx ?? 1920) * share.desktop + node.flush)}px`
        : contentPx === null
          ? pct(share.desktop)
          : `min(${pct(share.desktop)}, ${Math.round(Math.min(contentPx * share.desktop, node.most ?? Infinity))}px)`;
      out.set(
        node.id,
        `(max-width: 639px) ${pct(share.phone)}, (max-width: 1023px) ${pct(share.tablet)}, ${desktop}`,
      );
    }
    for (const child of node.children ?? [])
      walk(
        child,
        {
          desktop: share.desktop * childShare(node, child, 'desktop'),
          tablet: share.tablet * childShare(node, child, 'tablet'),
          phone: share.phone * childShare(node, child, 'phone'),
        },
        contentPx,
      );
  };
  for (const section of site.sections) {
    const root = framedTree(rootOf(site, section), section.variant);
    const width = root.props.width ?? 'normal';
    walk(root, { desktop: 1, tablet: 1, phone: 1 }, CONTENT_PX[width] ?? 1120);
  }
  return out;
}

/** The widest any layout draws a share picture, CSS px (a tablet's full width). */
const SHARE_MOST = 1024;

/** `sizes` never wider than the picture: a browser reads a `srcset` picture's own width from `sizes`, so a small one
 *  would be drawn blown up. One wider than any place it is drawn in needs no bound. */
export function sizesWithin(sizes: string, width: number): string {
  const px = Math.max(1, Math.round(width));
  return px >= SHARE_MOST
    ? sizes
    : sizes.replace(/(?:min\([^)]*\)|\d+(?:vw|px))(?=,|$)/g, `min($&, ${px}px)`);
}

// --- rewriting ----------------------------------------------------------------------------------------------------

export type PictureUse = {
  sha: string;
  nodeId: string | null;
  /** The bytes a phone loads for it, estimated from its pixels. */
  phoneBytes: number;
  /** The page's first picture in its first section: preloaded, high priority, the likely largest paint. */
  hero: boolean;
};

export type RewrittenPictures = {
  html: string;
  used: PictureUse[];
  /** The hero's `srcset` and `sizes`, for its preload. */
  preload: { srcset: string; sizes: string; href: string } | null;
  /** The addresses an `<img>` named that the build could not serve. */
  missing: { src: string; nodeId: string | null; leftOut?: true }[];
  /** `<img>`s without words (`alt` absent or empty). */
  unlabelled: (string | null)[];
};

const within = (tag: Tag, range: Range) => tag.start >= range.tag.start && tag.start < range.close;

/** Estimated bytes of a picture at `width` in a modern format: 0.12 bytes a pixel (blueprint "Speed"). */
export function estimatedBytes(asset: ImageAsset, width: number): number {
  const w = Math.min(width, asset.width);
  const h = (asset.height / Math.max(1, asset.width)) * w;
  return Math.min(asset.bytes, Math.round(w * h * 0.12));
}

/**
 * Rewrite every `<img>` of a rendered page. `imgTags` are the page's `<img>` tags in order; `heroRange` is the first
 * page section's element (its first picture is the hero); `headerRange` the site-wide header's (its pictures load
 * eagerly but without priority, being above the fold and small).
 */
export function rewritePictures(
  html: string,
  imgTags: readonly Tag[],
  assets: BuildAssets,
  sizes: ReadonlyMap<string, string>,
  heroRange: Range | null,
  headerRange: Range | null,
): RewrittenPictures {
  const used: PictureUse[] = [];
  const missing: RewrittenPictures['missing'] = [];
  const unlabelled: (string | null)[] = [];
  let preload: RewrittenPictures['preload'] = null;
  let heroTaken = false;
  let out = '';
  let at = 0;
  for (const tag of imgTags) {
    const src = tag.attrs.get('src') ?? '';
    const nodeId = tag.attrs.get('data-node') ?? null;
    const alt = tag.attrs.get('alt');
    // A decorative picture (a header's logo, beside the name that says where its link goes) needs no words.
    const still = tag.attrs.has('data-still');
    const decorative = still || tag.attrs.get('aria-hidden') === 'true';
    if (!decorative && (alt === undefined || alt.trim() === '')) unlabelled.push(nodeId);
    if (still && src.startsWith(FILE_PATH)) {
      // One of our own files' picture (render-media.ts): asked for at its own address, and no file of the build's.
      const first = !!heroRange && !heroTaken && within(tag, heroRange);
      if (first) heroTaken = true;
      const { 'data-still': _still, 'data-of': _of, ...kept } = Object.fromEntries(tag.attrs);
      out +=
        html.slice(at, tag.start) +
        writeTag(
          'img',
          Object.entries({
            ...kept,
            ...(first ? { loading: 'eager', fetchpriority: 'high' } : {}),
          }),
        );
      at = tag.end;
      continue;
    }
    const asset = assets.images[src];
    const share = tag.attrs.has('data-share');
    if (!asset && share && !src.startsWith('data:')) {
      // A link's share picture that couldn't be fetched goes with its frame, so its project is words alone.
      const [open, close] = still
        ? ['<span class="ls-lc-pic"', '</span></span>']
        : ['<figure', '</figure>'];
      out += html.slice(at, html.lastIndexOf(open, tag.start));
      at = html.indexOf(close, tag.end) + close.length;
      missing.push({ src, nodeId: nodeId ?? tag.attrs.get('data-of') ?? null, leftOut: true });
      continue;
    }
    if (!asset && still && !src.startsWith('data:')) {
      // A video's or an embed's still that couldn't be copied: left out, never asked of its own site.
      out += html.slice(at, tag.start);
      at = tag.end;
      continue;
    }
    if (!asset) {
      // The build's own files (a design page's picture) are served as they are.
      if (src && !src.startsWith('data:') && !src.startsWith('/_assets/'))
        missing.push({ src, nodeId });
      continue;
    }
    const inHero = !!heroRange && within(tag, heroRange);
    const inHeader = !!headerRange && within(tag, headerRange);
    const hero = inHero && !heroTaken;
    if (hero) heroTaken = true;
    const widths = widthsFor(asset);
    const srcWidth = widths.includes(SRC_WIDTH) ? SRC_WIDTH : widths[widths.length - 1]!;
    const srcset = widths.map((w) => `${mediaPath(asset.sha, w)} ${w}w`).join(', ');
    // A node's place in its section's layout, else the renderer's own `sizes` (a picture in an article's writing).
    const placed = nodeId ?? tag.attrs.get('data-of');
    const given = (placed && sizes.get(placed)) || tag.attrs.get('sizes') || '100vw';
    const size = share ? sizesWithin(given, asset.width) : given;
    const href = mediaPath(asset.sha, srcWidth);
    if (hero) preload = { srcset, sizes: size, href };
    // Keep the renderer's own attributes (class, data-node, alt) and replace the ones a picture's loading sets.
    const replaced = new Set([
      'src',
      'srcset',
      'sizes',
      'width',
      'height',
      'loading',
      'decoding',
      'fetchpriority',
      'style',
      'data-still',
      'data-share',
      ...(share ? ['data-of'] : []),
    ]);
    const kept: [string, string][] = [...tag.attrs].filter(([k]) => !replaced.has(k));
    if (!tag.attrs.has('alt')) kept.push(['alt', '']);
    const eager = hero || inHeader;
    out +=
      html.slice(at, tag.start) +
      writeTag('img', [
        ...kept,
        ['src', href],
        ['srcset', srcset],
        ['sizes', size],
        ['width', String(Math.round(asset.width))],
        ['height', String(Math.round(asset.height))],
        ['loading', eager ? 'eager' : 'lazy'],
        ['decoding', hero ? 'sync' : 'async'],
        ['fetchpriority', hero ? 'high' : null],
      ]);
    at = tag.end;
    used.push({
      sha: asset.sha,
      nodeId,
      phoneBytes: estimatedBytes(asset, PHONE_PICTURE_WIDTH),
      hero,
    });
  }
  out += html.slice(at);
  return { html: out, used, preload, missing, unlabelled };
}

/** A picture's preload link for the head. */
export function preloadLink(p: NonNullable<RewrittenPictures['preload']>): string {
  return `<link rel="preload" as="image" href="${esc(p.href)}" imagesrcset="${esc(p.srcset)}" imagesizes="${esc(p.sizes)}" fetchpriority="high">`;
}
