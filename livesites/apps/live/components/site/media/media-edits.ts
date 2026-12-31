// A picture's video or embed, changed (docs/specs/030-site/video-and-embeds.md "In the editor"): what a found link is
// written as, and one of our own files made the site's to show: its site link, made and taken away by the index, which
// checks the person may share it. Pure but for that index call, which is passed in.
import type { SiteMediaFound } from '@livesites/api-schema';
import {
  findNode,
  sectionRoot,
  heldFileCodes,
  standingSiteLink,
  type MediaMode,
  type NodeProps,
  type Site,
  type SiteEmbed,
  type SiteNode,
} from '@livesites/design/site';
import { IndexError, type IndexClient } from '@liveworkspace/index-client';
import type { LiveEmbedChoice } from '@liveworkspace/workbench/components/live-embed/choose-live-embed';

export type FileEmbed = Extract<SiteEmbed, { kind: 'file' }>;

/** The first picture in a section's tree that waits for a video or an embed, for Add to open on. */
export function waitingIn(root: SiteNode): { nodeId: string; mode: MediaMode } | null {
  const walk = (n: SiteNode): SiteNode | null => {
    if (n.props.hidden) return null;
    const { media } = n.props;
    if (n.type === 'image' && media && !(media === 'video' ? n.props.video : n.props.embed))
      return n;
    for (const c of n.children ?? []) {
      const hit = walk(c);
      if (hit) return hit;
    }
    return null;
  };
  const node = walk(root);
  return node ? { nodeId: node.id, mode: node.props.media! } : null;
}

/** The picture a dialog was opened for, as the site has it now. */
export function pictureAt(site: Site, at: { sectionId: string; nodeId: string }): SiteNode | null {
  const section = site.sections.find((s) => s.id === at.sectionId);
  return (section && findNode(sectionRoot(site, section), at.nodeId)) ?? null;
}

/** What a found video is written as, the person's own settings on the picture kept. */
export function withVideo(
  props: NodeProps,
  found: Extract<SiteMediaFound, { kind: 'video' }>,
): NodeProps {
  const { own, large } = props.video ?? {};
  return {
    media: 'video',
    video: { ...found.video, ...(own ? { own } : {}), ...(large ? { large } : {}) },
  };
}

/** What a found page is written as: shown on the page, or as a link card. */
export function withPage(
  props: NodeProps,
  found: Extract<SiteMediaFound, { kind: 'website' | 'card' }>,
): NodeProps {
  const { url, title, line, poster } = found.page;
  const page = { url, ...(title ? { title } : {}), ...(poster ? { poster } : {}) };
  if (found.kind === 'card' || found.refuses)
    return { media: 'embed', embed: { kind: 'card', ...page, ...(line ? { line } : {}) } };
  const was = props.embed?.kind === 'web' ? props.embed : null;
  return {
    media: 'embed',
    embed: {
      kind: 'web',
      ...page,
      ...(was?.load ? { load: was.load } : {}),
      ...(was?.bar === false ? { bar: false } : {}),
    },
  };
}

type Sharing = Pick<
  IndexClient,
  'createShareLink' | 'listShareLinks' | 'revokeShareLink' | 'updateShareLink'
>;

export const SHARE_WORDS = {
  notAllowed: 'Ask someone who can share this file to add it.',
  limit: 'That file has as many links as it can hold. Remove one in its Share dialog.',
  failed: "That file couldn't be shared just now. Try again.",
} as const;

export function shareErrorWords(error: unknown): string {
  if (error instanceof IndexError) {
    if (error.code === 'share_link_limit') return SHARE_WORDS.limit;
    if (error.status === 401 || error.status === 403 || error.status === 404)
      return SHARE_WORDS.notAllowed;
  }
  return SHARE_WORDS.failed;
}

/** A file chosen in the Embed File window, as an embed on `siteId`: the site link `site` already holds for it with
 *  this tab choice while it stands, else one made here. Throws when the person may not share it: listing a file's
 *  links is refused to whoever may not make one. */
export async function embedOfFile(
  choice: LiveEmbedChoice,
  siteId: string,
  client: Sharing,
  site?: Site | null,
): Promise<FileEmbed> {
  const { app, itemId } = choice.liveItem;
  const tabId = choice.liveTab?.id ?? null;
  const held = heldFileCodes(site, itemId, tabId);
  const standing = held.length
    ? standingSiteLink((await client.listShareLinks(itemId)).links, held, siteId, tabId)
    : null;
  const code =
    standing ??
    (await client.createShareLink(itemId, { siteId, ...(tabId ? { tabId } : {}) })).link.code;
  return {
    kind: 'file',
    app,
    itemId,
    code,
    // Never its title, which is only what a person types: a page asks for the name itself (render-media.ts).
    name: choice.liveName,
    ...(choice.livePoster ? { poster: choice.livePoster } : {}),
    ...(choice.liveTab ? { tab: { id: choice.liveTab.id, name: choice.liveTab.name } } : {}),
  };
}

/** Stop Sharing: the file's site link gone, and the embed left saying so until another is chosen. */
export async function stopSharing(embed: FileEmbed, client: Sharing): Promise<FileEmbed> {
  try {
    if (embed.code) await client.revokeShareLink(embed.code);
  } catch (error) {
    // Gone already is what was asked for.
    if (!(error instanceof IndexError && error.status === 404)) throw error;
  }
  const { poster: _poster, ...rest } = embed;
  return { ...rest, code: '' };
}

/** All Tabs: the link opened to the whole file. */
export async function showAllTabs(embed: FileEmbed, client: Sharing): Promise<FileEmbed> {
  await client.updateShareLink(embed.code, { tabId: null });
  const { tab: _tab, ...rest } = embed;
  return rest;
}
