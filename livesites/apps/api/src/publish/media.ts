// A site's videos and embeds at a publish (docs/specs/030-site/video-and-embeds.md "At a publish", "The states"): each
// YouTube and Vimeo video asked of its provider, each website asked again whether it may be framed, and each of our own
// files' link asked of the index. What has gone or refuses is drawn as such, and never stops a publish; a link that is
// not a site's own to that very file does, so no editing link and no comment can reach a page, whoever wrote the site.
import { IndexError, type IndexClient } from '@liveworkspace/index-client';
import { mediaUses } from '@livesites/site-build';
import {
  fileKey,
  parseVideoLink,
  type MediaState,
  type Site,
  type SiteEmbed,
} from '@livesites/design/site';
import type { PublishProblem } from '@livesites/api-schema/publish';
import { fetchWebFile, keepSiteFile } from './site-files';
import { pageInfo, videoInfo, type LookupOptions } from '../site-media/lookup';

/** The most outside addresses one publish asks about, and how many at once. */
export const MEDIA_CHECKS_MAX = 120;
const AT_ONCE = 8;
const CAPTIONS_MAX_BYTES = 512 * 1024;

type FileEmbed = Extract<SiteEmbed, { kind: 'file' }>;

export type MediaRead = { state: MediaState; problems: PublishProblem[] };

async function inTurns<T>(list: readonly T[], run: (t: T) => Promise<void>): Promise<void> {
  const queue = [...list];
  await Promise.all(
    Array.from({ length: Math.min(AT_ONCE, queue.length) }, async () => {
      for (let next = queue.shift(); next !== undefined; next = queue.shift()) await run(next);
    }),
  );
}

export async function readMedia(
  site: Site,
  deps: {
    siteId: string;
    fileHref: NonNullable<MediaState['fileHref']>;
    /** Who asks the index what a link opens: nobody in particular, as a visitor would. */
    index: Pick<IndexClient, 'resolveShare'> | null;
    web?: LookupOptions;
  },
): Promise<MediaRead> {
  const gone = new Set<string>();
  const tabOnly = new Set<string>();
  const refuses = new Set<string>();
  const posters: Record<string, string> = {};
  const problems: PublishProblem[] = [];
  const videos = new Set<string>();
  const pages = new Set<string>();
  const files = new Map<string, { embed: FileEmbed; nodeId: string; route: string | null }>();
  const routes = new Map(site.pages.map((p) => [p.id, p.route] as const));
  for (const u of mediaUses(site)) {
    if (u.video) videos.add(u.video.url);
    else if (u.embed.kind === 'web') pages.add(u.embed.url);
    else if (u.embed.kind === 'file' && u.embed.code)
      // The item too: two pictures may name one code for different files, and each is checked.
      files.set(`${fileKey(u.embed)}:${u.embed.itemId}`, {
        embed: u.embed,
        nodeId: u.node.id,
        route: routes.get(u.pageId) ?? null,
      });
  }
  await inTurns([...videos].slice(0, MEDIA_CHECKS_MAX), async (url) => {
    const link = parseVideoLink(url);
    if (!link || link.provider === 'file') return;
    const info = await videoInfo(link, deps.web);
    if (info.state === 'gone') gone.add(url);
    else if (info.state === 'tab-only') tabOnly.add(url);
    else if (info.state === 'found' && info.poster) posters[url] = info.poster;
  });
  await inTurns([...pages].slice(0, MEDIA_CHECKS_MAX), async (url) => {
    const info = await pageInfo(url, deps.web);
    // No answer just now says nothing about framing: it stays as the person set it.
    if (!info || (info.answered && !info.frames)) refuses.add(url);
    if (info?.page.poster) posters[url] = info.page.poster;
  });
  await inTurns([...files.values()], async ({ embed, nodeId, route }) => {
    const name = embed.title ?? embed.name ?? 'a file';
    const stop = (message: string): void => {
      problems.push({ code: 'embed_not_shared', route, nodeId, message, blocking: true });
    };
    if (!deps.index) return stop(`${name} couldn’t be checked. Try again in a moment.`);
    try {
      const to = await deps.index.resolveShare(embed.code);
      if (
        to.item.app !== embed.app ||
        to.item.id !== embed.itemId ||
        to.level !== 'view' ||
        to.siteId !== deps.siteId
      )
        return stop(`The link to ${name} isn’t one for this site. Choose the file again.`);
      // Every tab, where one was chosen: the link was changed since.
      if (embed.tab && to.tabId !== embed.tab.id)
        return stop(`The link to ${name} shows more than the tab chosen. Choose the file again.`);
    } catch (error) {
      if (error instanceof IndexError && [401, 403, 404, 410].includes(error.status))
        gone.add(fileKey(embed));
      else stop(`${name} couldn’t be checked. Try again in a moment.`);
    }
  });
  return { state: { gone, tabOnly, refuses, posters, fileHref: deps.fileHref }, problems };
}

/** Each video file's captions, kept as the site's own: a WebVTT file by its first bytes, or left out. */
export async function ensureCaptions(
  /** Null to check only, as for pictures. */
  bucket: R2Bucket | null,
  siteId: string,
  addresses: readonly string[],
  web: (url: string) => Promise<Uint8Array | null> = (url) =>
    fetchWebFile(url, 'text/vtt', { maxBytes: CAPTIONS_MAX_BYTES }),
): Promise<Record<string, { sha: string }>> {
  const out: Record<string, { sha: string }> = {};
  for (const address of addresses.slice(0, 40)) {
    const bytes = await web(address);
    if (!bytes || bytes.byteLength > CAPTIONS_MAX_BYTES) continue;
    const head = new TextDecoder().decode(bytes.slice(0, 16));
    if (!head.trimStart().startsWith('WEBVTT')) continue;
    out[address] = { sha: await keepSiteFile(bucket, siteId, bytes, 'text/vtt; charset=utf-8') };
  }
  return out;
}
