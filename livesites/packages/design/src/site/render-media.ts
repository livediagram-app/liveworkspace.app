// A picture that is a video or an embed, as HTML and rules (docs/specs/030-site/video-and-embeds.md "The states",
// "What loads, and when"). Every one is a still under a link that opens in a new tab: that is what a free address and
// a page without script have. The published page's script (site-build's media/script.ts) plays it in place where the
// page may, reading the `data-` attributes written here. Nothing here names a player's address in a `src`, so nothing
// is asked of anyone before a press. Pure.
import { artSvg } from './render-art';
import { clock, clockSeconds, embedLoads, type SiteEmbed, type SiteVideo } from './media';
import {
  domainOf,
  parseVideoLink,
  playerSrc,
  VIMEO_FRAME_ORIGIN,
  videoPoster,
  watchUrl,
  YOUTUBE_FRAME_ORIGIN,
  type EmbedApp,
} from './media-links';
import { SHARE_FRAME } from './share-pictures';
import type { NodeProps, SiteNode } from './types';

/** What the build and the editor know of a page's videos and embeds beyond the site's own data. */
export type MediaState = {
  /** Videos by url, and files by `fileKey`, that are gone. */
  gone?: ReadonlySet<string>;
  /** YouTube videos whose owner turned embedding off: always a new tab. */
  tabOnly?: ReadonlySet<string>;
  /** Websites, by url, that refuse to be framed: drawn as a link card. */
  refuses?: ReadonlySet<string>;
  /** A still found at the publish for a video or website that keeps none, by its url. */
  posters?: Readonly<Record<string, string>>;
  /** Where a file's embed and its own page are: a published page's, which then carries nothing of the file itself, only
   *  where to ask for it. Absent (the editor, a preview), a file draws with no address, from what its site keeps. */
  fileHref?: (app: EmbedApp, code: string) => { frame: string; open: string };
};

export const fileKey = (e: { app: string; code: string }) => `file:${e.app}:${e.code}`;

export const FILE_KIND: Readonly<Record<EmbedApp, string>> = {
  livediagram: 'Canvas',
  liveplanner: 'Plan',
  livedocuments: 'Document',
  livedesign: 'Design',
  liveknowledge: 'Knowledgebase',
};

export const VIDEO_GONE = {
  title: "This video isn't available",
  line: 'It may have been removed or made private.',
} as const;
export const EMBED_GONE = {
  title: "This isn't available any more",
  line: 'What was here has been moved or is no longer shared.',
} as const;

/** Where a published page asks for a file's name and its picture, on its own site's address (hosting.md "Our own files'
 *  names and pictures"): through the site link, each time, so what isn't shared any more is nowhere to be found. */
export const FILE_PATH = '/_file/';
type FileEmbed = Extract<SiteEmbed, { kind: 'file' }>;
/** The file's picture as its own site link shows it, for the editor: everyone who edits the site holds that link. With
 *  the link gone (Stop Sharing) there is none. */
export const fileStill = (e: FileEmbed): string | undefined =>
  e.code ? `/api/previews/share/${encodeURIComponent(e.code)}/image.svg` : undefined;

const filePath = (e: FileEmbed, part = '') =>
  `${FILE_PATH}${encodeURIComponent(e.code)}${part}${e.tab ? `?tab=${encodeURIComponent(e.tab.id)}` : ''}`;

/** What a page calls a file it knows nothing of: "a plan from liveplanner". */
export const fileWords = (app: EmbedApp) => `a ${FILE_KIND[app].toLowerCase()} from ${app}`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const svg = (d: string, cls = '') =>
  `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const OUT = svg('<path d="M7 17 17 7M8 7h9v9"/>', 'ls-md-arrow');
const PLAY =
  '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2z"/></svg>';
const GLOBE = svg(
  '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>',
);
const FILE = svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5"/>');

/** Whether a picture draws a video or an embed: its mode, with something in it. */
export const isMedia = (p: NodeProps): boolean =>
  (p.media === 'video' && !!p.video) || (p.media === 'embed' && !!p.embed);

export function treeHasMedia(node: SiteNode): boolean {
  return (node.type === 'image' && !!node.props.media) || (node.children ?? []).some(treeHasMedia);
}

export type MediaCtx = {
  editor: boolean;
  state: MediaState;
  esc: (s: string) => string;
  safeSrc: (s: string) => string | null;
  /** The node's own attributes with a class: its id, and its rules' class. */
  attrs: (cls: string) => string;
};

/** A still's address: the picture's own when chosen, else the source's; null draws the built-in art. */
function stillOf(p: NodeProps, poster: string | undefined, ctx: MediaCtx): string | null {
  return ctx.safeSrc(
    (p.video && p.media === 'video' ? p.video.own : p.embed?.own) ? (p.src ?? '') : (poster ?? ''),
  );
}

/** The still: an `<img>` the build serves from the site's own address, and may leave out (`data-still`), since a
 *  picture from somewhere else that has gone is no reason to stop a publish. With none, the built-in art. */
function stillHtml(
  node: SiteNode,
  src: string | null,
  alt: string,
  ctx: MediaCtx,
  share = false,
): string {
  return `<span class="ls-md-still">${src ? `<img src="${ctx.esc(src)}" alt="${ctx.esc(alt)}" data-still data-of="${ctx.esc(node.id)}" loading="lazy" decoding="async"${share ? ' data-share' : ''}>` : artSvg(node.props.art ?? 'blob', node.id)}</span>`;
}

const goneHtml = (words: { title: string; line: string }) =>
  `<div class="ls-md-gone"><b>${words.title}</b><span>${words.line}</span></div>`;

const data = (
  pairs: Record<string, string | true | null | undefined>,
  esc: (s: string) => string,
) =>
  Object.entries(pairs)
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v]) => (v === true ? ` data-${k}` : ` data-${k}="${esc(v as string)}"`))
    .join('');

/** A video's press: its address, what plays there, and its name. Also a chapter's and an Open button's. */
export function videoGo(
  v: SiteVideo,
  ctx: Pick<MediaCtx, 'state' | 'esc'>,
  opts: { start?: number; big?: boolean } = {},
): string {
  const link = parseVideoLink(v.url);
  if (!link) return '';
  const start = opts.start ?? v.start;
  const tab = ctx.state.tabOnly?.has(v.url);
  return (
    ` href="${ctx.esc(watchUrl(link, start))}" target="_blank" rel="noopener noreferrer"` +
    data(
      {
        v: tab ? null : link.provider,
        f: tab ? null : playerSrc(link, start, v.captionsOn),
        at: start ? String(start) : null,
        vtt: link.provider === 'file' ? (v.captions ?? null) : null,
        big: opts.big || v.large ? true : null,
        name: v.title ?? 'Video',
      },
      ctx.esc,
    )
  );
}

const PROVIDER = { youtube: 'YouTube', vimeo: 'Vimeo', file: 'Video' } as const;

/** "YouTube · 4:12". */
export function videoLabel(v: SiteVideo): string {
  const link = parseVideoLink(v.url);
  return [link ? PROVIDER[link.provider] : 'Video', v.length ? clock(v.length) : null]
    .filter(Boolean)
    .join(' · ');
}

function videoHtml(node: SiteNode, v: SiteVideo | undefined, ctx: MediaCtx): string {
  const p = node.props;
  const look = p.mediaLook ? ` ls-md-${p.mediaLook}` : '';
  const cls = `ls-img ls-md${look}`;
  const link = v ? parseVideoLink(v.url) : null;
  if (!v || !link)
    return `<div ${ctx.attrs(cls)}>${stillHtml(node, ctx.safeSrc(p.src ?? ''), p.alt ?? '', ctx)}<span class="ls-md-go"><span class="ls-md-disc">${PLAY}</span>${ctx.editor ? '<span class="ls-md-tag">Add a Video</span>' : ''}</span></div>`;
  if (ctx.state.gone?.has(v.url)) return `<div ${ctx.attrs(cls)}>${goneHtml(VIDEO_GONE)}</div>`;
  const still = stillOf(p, videoPoster(v) ?? ctx.state.posters?.[v.url], ctx);
  const watch =
    link.provider === 'file'
      ? ''
      : `<span class="ls-md-away">Watch on ${PROVIDER[link.provider]}${OUT}<span class="ls-md-sr"> (opens in a new tab)</span></span>`;
  return `<div ${ctx.attrs(cls)}${link.provider === 'file' ? ' data-own' : ''}>${stillHtml(node, still, '', ctx)}<a class="ls-md-go" aria-label="${ctx.esc(`Play ${v.title ?? 'the video'}${link.provider === 'file' ? '' : `, on ${PROVIDER[link.provider]} in a new tab`}`)}"${videoGo(v, ctx, { big: p.mediaLook === 'card' })}><span class="ls-md-disc">${PLAY}</span><span class="ls-md-tag"><span class="ls-md-here">${ctx.esc((p.mediaLook === 'wash' && v.title ? `Play ${v.title} · ` : '') + videoLabel(v))}</span>${watch}</span></a></div>`;
}

const cardHtml = (
  node: SiteNode,
  e: { url: string; title?: string; line?: string },
  still: string | null,
  ctx: MediaCtx,
  // The website's own picture (not one the person chose): whole, in a share picture's frame.
  share = !!still && !node.props.embed?.own,
) =>
  `<a ${ctx.attrs('ls-lc')} href="${ctx.esc(e.url)}" target="_blank" rel="noopener noreferrer"><span class="ls-lc-pic"${share ? ` style="aspect-ratio:${SHARE_FRAME};min-width:0;min-height:0;--ls-fit:scale-down"` : ''}>${stillHtml(node, still, '', ctx, share)}</span><span class="ls-lc-words"><b>${ctx.esc(e.title ?? domainOf(e.url))}</b>${e.line ? `<span>${ctx.esc(e.line)}</span>` : ''}<small>${ctx.esc(domainOf(e.url))}${OUT}<span class="ls-md-sr"> (opens in a new tab)</span></small></span></a>`;

/** An embed's name to the site's own people: a file's own, unless one was typed. */
export const embedName = (e: SiteEmbed): string =>
  e.title ?? (e.kind === 'file' ? (e.name ?? FILE_KIND[e.app]) : domainOf(e.url));

/** An embed's name as this drawing may say it, and whether the page's script fills in a file's own. */
function namedFor(e: SiteEmbed, state: MediaState): { name: string; ask: boolean } {
  const ask = e.kind === 'file' && !e.title && !!state.fileHref;
  return { name: ask ? capital(fileWords(e.app)) : embedName(e), ask };
}

/** An embed's press: its page in a tab, what its frame shows, and how it opens. */
export function embedGo(
  e: Exclude<SiteEmbed, { kind: 'card' }>,
  ctx: Pick<MediaCtx, 'state' | 'esc'>,
  opts: { big?: boolean; look?: string } = {},
): string {
  // A file that has gone opens from nowhere, its name and its dead link included.
  if (e.kind === 'file' && (!e.code || ctx.state.gone?.has(fileKey(e)))) return '';
  const at = e.kind === 'web' ? { frame: e.url, open: e.url } : ctx.state.fileHref?.(e.app, e.code);
  if (!at) return '';
  const { name, ask } = namedFor(e, ctx.state);
  return (
    ` href="${ctx.esc(at.open)}" target="_blank" rel="noopener noreferrer"` +
    data(
      {
        v: e.kind,
        f: at.frame,
        near: embedLoads(e, opts.look) === 'near' && !opts.big && !e.large ? true : null,
        big: opts.big || e.large ? true : null,
        name,
        unnamed: ask || null,
      },
      ctx.esc,
    )
  );
}

function embedHtml(node: SiteNode, e: SiteEmbed | undefined, ctx: MediaCtx): string {
  const p = node.props;
  const look = p.mediaLook ?? '';
  const cls = `ls-emb${look ? ` ls-emb-${look}` : ''}`;
  const own = ctx.safeSrc(p.src ?? '');
  if (!e)
    return `<div ${ctx.attrs(cls)}>${look === 'window' ? chrome('') : ''}<div class="ls-emb-box">${stillHtml(node, own, p.alt ?? '', ctx)}${ctx.editor ? '<span class="ls-emb-go"><span class="ls-btn ls-btn-primary">Add an Embed</span></span>' : ''}</div></div>`;
  const published = e.kind === 'file' && !!ctx.state.fileHref;
  const still = stillOf(
    p,
    (e.kind === 'file' ? (published ? filePath(e, '/still') : fileStill(e)) : e.poster) ??
      (e.kind === 'file' ? undefined : ctx.state.posters?.[e.url]),
    ctx,
  );
  if (e.kind === 'card') return cardHtml(node, e, still, ctx);
  if (e.kind === 'web' && ctx.state.refuses?.has(e.url))
    return cardHtml(node, { url: e.url, title: e.title }, still, ctx);
  if (e.kind === 'file' && (!e.code || ctx.state.gone?.has(fileKey(e))))
    return `<div ${ctx.attrs(cls)}><div class="ls-emb-box">${goneHtml(EMBED_GONE)}</div></div>`;
  const { name, ask } = namedFor(e, ctx.state);
  // Where the file's own name goes once it is asked for.
  const said = (words: string) =>
    ask ? `<span data-file>${ctx.esc(words)}</span>` : ctx.esc(words);
  const file = e.kind === 'file';
  // Only one that loads in its place waits: one that opens large keeps its cover until the press.
  const near = file && embedLoads(e, look) === 'near' && look !== 'card' && !e.large;
  const domain = file ? '' : domainOf(e.url);
  const go = embedGo(e, ctx, { big: look === 'card', look });
  const open = file ? `Open in ${e.app}` : 'Open';
  const button = file ? 'Open Live' : (e.button ?? `Open ${name}`);
  const cover = `<a class="ls-emb-go"${go}><span class="ls-btn ls-btn-primary">${ctx.esc(button)}<span class="ls-md-sr ls-md-away"> (opens in a new tab)</span></span>${file ? '' : `<span class="ls-emb-ck">From ${ctx.esc(domain)}, which may set cookies.</span>`}</a>`;
  // Our own file before it loads: quiet blocks over nothing, and the cover for a page that can't show it.
  const blocks = near
    ? '<span class="ls-emb-wait" aria-hidden="true"><i></i><i></i><i></i></span>'
    : '';
  const href = /^ href="[^"]*"/.exec(go)?.[0] ?? '';
  const bar =
    e.bar === false || look === 'window'
      ? ''
      : look === 'column'
        ? `<p class="ls-emb-own"><a${href} target="_blank" rel="noopener noreferrer">Open ${said(ask && file ? fileWords(e.app) : name)} in its own tab</a></p>`
        : `<div class="ls-emb-bar">${file ? FILE : GLOBE}<b>${said(name)}</b><span class="${file ? 'ls-emb-live' : 'ls-emb-from'}">${file ? 'Live' : ctx.esc(domain)}</span>${href ? `<a${href} target="_blank" rel="noopener noreferrer">${open}${OUT}<span class="ls-md-sr"> (opens in a new tab)</span></a>` : ''}</div>`;
  return `<div ${ctx.attrs(cls)}${near ? ' data-soon' : ''}${published && e.kind === 'file' ? ` data-ask="${ctx.esc(filePath(e))}"` : ''}>${look === 'window' ? chrome(file ? said(name) : ctx.esc(domain)) : ''}<div class="ls-emb-box">${stillHtml(node, still, '', ctx)}${blocks}${cover}</div>${bar}</div>`;

  /** `address` is HTML. */
  function chrome(address: string) {
    return `<div class="ls-emb-top" aria-hidden="true"><i></i><i></i><i></i><span>${address}</span></div>`;
  }
}

export function mediaHtml(node: SiteNode, ctx: MediaCtx): string {
  return node.props.media === 'video'
    ? videoHtml(node, node.props.video, ctx)
    : embedHtml(node, node.props.embed, ctx);
}

/** The first video or embed drawn in a tree, for the buttons and chapters beside it. */
export function firstMedia(node: SiteNode): SiteNode | null {
  if (node.props.hidden) return null;
  if (node.type === 'image' && isMedia(node.props)) return node;
  for (const c of node.children ?? []) {
    const hit = firstMedia(c);
    if (hit) return hit;
  }
  return null;
}

/** A Chapters row's press, over the whole row: the section's film from the row's time. Empty when it has neither. */
export function chapterHtml(
  row: SiteNode,
  film: SiteNode | null,
  ctx: Pick<MediaCtx, 'state' | 'esc' | 'editor'>,
): string {
  const v = film?.props.video;
  const words = (name: string) =>
    (row.children ?? []).flatMap(flat).find((n) => n.name === name)?.props.text;
  const at = clockSeconds(words('Item Meta'));
  if (ctx.editor || !v || at === null || ctx.state.gone?.has(v.url)) return '';
  const go = videoGo(v, ctx, { start: Math.max(at, 0) });
  return go
    ? `<a class="ls-md-ch"${go} data-of="${ctx.esc(film.id)}" aria-label="${ctx.esc(`Play from ${words('Item Meta')}${words('Item Title') ? `, ${words('Item Title')}` : ''}`)}"></a>`
    : '';
}
const flat = (n: SiteNode): SiteNode[] => [n, ...(n.children ?? []).flatMap(flat)];

/** The origins a page's frames need (its `frame-src`), from its nodes, never its text. */
export function frameOriginsOf(
  roots: readonly SiteNode[],
  state: Pick<MediaState, 'gone' | 'tabOnly' | 'refuses' | 'fileHref'> = {},
): string[] {
  const out = new Set<string>();
  const walk = (n: SiteNode) => {
    const p = n.props;
    if (p.hidden) return;
    if (n.type === 'image' && p.media === 'video' && p.video) {
      const link = parseVideoLink(p.video.url);
      if (link && !state.gone?.has(p.video.url) && !state.tabOnly?.has(p.video.url)) {
        if (link.provider === 'youtube') out.add(YOUTUBE_FRAME_ORIGIN);
        if (link.provider === 'vimeo') out.add(VIMEO_FRAME_ORIGIN);
      }
    }
    if (n.type === 'image' && p.media === 'embed' && p.embed) {
      const e = p.embed;
      if (e.kind === 'web' && !state.refuses?.has(e.url)) out.add(new URL(e.url).origin);
      if (e.kind === 'file' && e.code && !state.gone?.has(fileKey(e))) {
        const at = state.fileHref?.(e.app, e.code);
        if (at) out.add(new URL(at.frame).origin);
      }
    }
    for (const c of n.children ?? []) walk(c);
  };
  for (const r of roots) walk(r);
  return [...out].sort();
}
