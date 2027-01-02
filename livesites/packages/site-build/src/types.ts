// The static build's input and output (docs/specs/040-publishing/blueprints/site-build.md "The input", "The output").
// The site itself is the site model's (`@livesites/design/site`); everything else here is the build's own.

import type { MediaState, Site, SiteNotice } from '@livesites/design/site';
import type { ConnectedContent } from '@liveworkspace/connected-content';

/** What the site model's one renderer draws for a page (docs/specs/030-site/site-model.md "Rendering"). */
export type RenderedPage = {
  /** The page's body: the header, its sections and the footer inside one root element. */
  html: string;
  /** The CSS for the theme and every node of the page, overrides as container queries. */
  css: string;
  /** The faces the page uses (the site's font ids). */
  fonts: string[];
  /** The browser tab's title and the meta description, as the renderer words them. */
  title: string;
  description?: string;
};

/** What the build hands the renderer besides the page: the connected content, and the post or docs page drawn. */
export type RenderExtras = {
  connected?: Readonly<Record<string, ConnectedContent>>;
  item?: { sectionId: string; itemId: string };
  /** What is known of the page's videos and embeds (video-and-embeds.md). */
  media?: MediaState;
};

/** The renderer's signature (`renderSitePage`), injected so the build draws with the editor's one renderer. */
export type SiteRenderer = (site: Site, pageId: string, extras?: RenderExtras) => RenderedPage;

/** A picture the build can name: stored once per site at `sites/<siteId>/media/<sha>`. */
export type ImageAsset = {
  sha: string;
  width: number;
  height: number;
  contentType: string;
  /** The original's size in bytes, for the speed check. */
  bytes: number;
};

/** One self-hosted font file, at `/_fonts/<sha>.woff2`. */
export type FontFile = {
  family: string;
  weight: number;
  style: 'normal' | 'italic';
  sha: string;
  unicodeRange?: string;
  bytes: number;
};

/** A background video the build serves from the site's own address (publishing.md "Videos"). */
export type VideoAsset = { sha: string; contentType: string; bytes: number };

export type BuildAssets = {
  /** By the address a node's `src` names (as it is stored on the node). */
  images: Record<string, ImageAsset>;
  /** By the address a background's `bgVideo` names. Absent or missing: the video is left out, its poster shown. */
  videos?: Record<string, VideoAsset>;
  /** By the address a video file's `captions` names: its WebVTT file. */
  captions?: Record<string, { sha: string }>;
  /** Empty when the font source could not be reached: system faces stand in. */
  fonts: FontFile[];
};

export type BuildInput = {
  site: Site;
  siteId: string;
  /** The only time the build reads: the sitemap's `lastmod`. ISO 8601. */
  builtAt: string;
  /** The primary address, `https://<host>`, with no trailing slash: canonical links and social cards name it. */
  origin: string;
  /** Served at a free address only (no Live custom domain): the checks for free addresses apply. */
  free: boolean;
  /** Show "Built with livesites" at the foot of every page. Always true for a Free owner (the api decides). */
  badge: boolean;
  assets: BuildAssets;
  render: SiteRenderer;
  /** Each connected section's content, by section id, as the api read it at this publish (connected-content.md
   *  "Publishing"). A connected section with none stops the build. */
  connected?: Readonly<Record<string, ConnectedContent>>;
  /** The person check's Turnstile site key (hosting.md "The person check"), for the host's check page; absent, the
   *  form script sends in place and the host takes no post. */
  challenge?: { siteKey: string };
  /** What the api found of the site's videos and embeds at this publish, and where our own files' embeds are
   *  (docs/specs/030-site/video-and-embeds.md "At a publish"). */
  media?: MediaState;
  /** The notice a rule has up (timed-changes.md): a bar at the top of every page. */
  notice?: SiteNotice | null;
};

export type CacheClass = 'immutable' | 'revalidate';

export type BuildFile = {
  /** The path under the build's root, no leading slash: `index.html`, `menu/index.html`, `_assets/site.<hash>.css`. */
  path: string;
  contentType: string;
  body: string;
  cache: CacheClass;
  /** The first 10 hex characters of the body's SHA-256. */
  hash: string;
  /** The origins a page's frames may show, for its policy (hosting.md "Headers"): kept beside the file. */
  frames?: string[];
};

export type ProblemCode =
  | 'link_broken'
  | 'link_unsafe'
  | 'alt_missing'
  | 'form_password'
  | 'form_card'
  | 'page_too_large'
  | 'too_many_pages'
  | 'picture_missing'
  | 'picture_small'
  | 'video_missing'
  | 'h1_count'
  | 'no_pages'
  | 'route_clash'
  | 'connected_unreadable'
  | 'media_gone'
  | 'embed_refuses'
  | 'embed_untitled'
  | 'embed_unsafe'
  | 'too_many_embeds';

export type BuildProblem = {
  code: ProblemCode;
  /** The page's route, or null for the whole site. */
  route: string | null;
  /** The node the problem is on, when known, for Show Me. */
  nodeId?: string;
  /** The panel's sentence. */
  message: string;
  /** A warning is shown and publishes; anything else stops the publish. */
  blocking: boolean;
};

export type Rating = 'good' | 'needs-work' | 'poor';

export type Vitals = {
  /** Largest Contentful Paint, ms. Estimated. */
  lcpMs: number;
  /** Cumulative Layout Shift. Estimated. */
  cls: number;
  /** Interaction to Next Paint, ms. Estimated. */
  inpMs: number;
  ratings: { lcp: Rating; cls: Rating; inp: Rating };
  /** Always true: the numbers come from the build, not a visit (docs/specs/040-publishing/publishing.md "Speed"). */
  estimated: true;
};

export type PageWeight = {
  route: string;
  title: string;
  htmlBytes: number;
  cssBytes: number;
  jsBytes: number;
  fontBytes: number;
  imageCount: number;
  /** The pictures' bytes at a phone's width (768 px variants), estimated from their size. */
  imageBytesPhone: number;
  /** The likely Largest Contentful Paint element. */
  lcp: { kind: 'image' | 'text'; nodeId: string | null };
  vitals: Vitals;
  /** What to fix where a rating is not good, in the page's words. */
  fixes: string[];
};

export type Fingerprints = {
  /** Per page id: its route, title, SEO and sections. */
  pages: Record<string, string>;
  /** Per page id: what it was called, so a page since removed can still be named; absent from an older build. */
  pageNames?: Record<string, string>;
  header: string;
  footer: string;
  theme: string;
  /** The Theme's parts (`colours`, `type`, `shape`, `motion`), so what changed of it can be said; absent from a build made
   *  before they were kept. */
  themeParts?: Record<string, string>;
  settings: string;
};

export type BuildManifest = {
  buildVersion: 1;
  routes: string[];
  pages: PageWeight[];
  fingerprints: Fingerprints;
  /** The picture `sha`s the build names. */
  images: string[];
  /** The font `sha`s the build names. */
  fonts: string[];
  /** Pages left out (collection routes before connected content fills them). */
  skipped: string[];
  /** Each connected section's content version at this build, for Changes to Publish. */
  connected?: Record<string, string>;
  /** Every origin a page of the build frames, for the registry and its reports (abuse.md); absent for none. */
  frames?: string[];
  totalBytes: number;
  /** Bytes of the pictures' originals the build names, and at a phone's width: "1.8 MB down to 412 KB". */
  imageBytesOriginal: number;
  imageBytesServed: number;
};

export type BuildResult = {
  files: BuildFile[];
  manifest: BuildManifest;
  problems: BuildProblem[];
};
