// An agent's `set_media` links, found before its changes are applied (docs/specs/030-site/video-and-embeds.md "AI
// tools"): what each link is, by the editor's own reading, and for one of our own files the site link, made by the index
// as the person the agent acts for, who must be allowed to share the file and have been told it becomes public
// (`make_public`). An agent never hands the site a share code: the one it pastes is used to find the file, and dropped.
import { IndexError, type IndexClient } from '@liveworkspace/index-client';
import type { SiteChange, SiteRefusal } from '@livesites/api-schema';
import { heldFileCodes, isEmbedApp, standingSiteLink, type Site } from '@livesites/design/site';
import type { FoundMedia } from '@livesites/edit-operations';
import { lookUpMedia, type LookupOptions } from './lookup';

type Deps = {
  siteId: string;
  /** The index as the agent's person; null when this deployment has none. */
  index: Pick<
    IndexClient,
    'resolveShare' | 'getItem' | 'createShareLink' | 'listShareLinks'
  > | null;
  /** The site as it is saved, read only for a file. */
  site: () => Promise<Site | undefined>;
  web?: LookupOptions;
};

/** The most links one call may have found: each is read from somewhere else. */
export const AGENT_MEDIA_MAX = 10;

const refuse = (code: SiteRefusal['code'], message: string, change: number) => ({
  refusal: { code, message, change } as SiteRefusal,
});

/** The site's link on the file: the one it already holds with this tab choice (in its saved data, or made earlier in
 *  this call) while the index still lists it, else a new one, put in `made`. Listing the links is refused to whoever may
 *  not make one, so keeping one asks who is asking all the same. */
async function siteLinkFor(
  itemId: string,
  tabId: string | null,
  { siteId, index, site }: Deps & { index: NonNullable<Deps['index']> },
  made: string[],
): Promise<string> {
  const codes = [...heldFileCodes(await site(), itemId, tabId), ...made];
  if (codes.length) {
    const { links } = await index.listShareLinks(itemId);
    const standing = standingSiteLink(links, codes, siteId, tabId);
    if (standing) return standing;
  }
  const { link } = await index.createShareLink(itemId, {
    siteId,
    ...(tabId ? { tabId } : {}),
  });
  made.push(link.code);
  return link.code;
}

async function fileOf(
  c: Extract<SiteChange, { op: 'set_media' }>,
  found: { code?: string; itemId?: string },
  deps: Deps,
  at: number,
  made: string[],
): Promise<{ media: FoundMedia } | { refusal: SiteRefusal }> {
  const { index } = deps;
  if (!index) return refuse('media_not_shareable', "Our own files can't be reached here.", at);
  try {
    const item = found.code
      ? (await index.resolveShare(found.code)).item
      : (await index.getItem(found.itemId!)).item;
    if (!isEmbedApp(item.app))
      return refuse('media_invalid', `A ${item.app} file can't be shown on a site.`, at);
    if (c.make_public !== true)
      return refuse(
        'media_needs_public',
        `"${item.title}" would become public: anyone who visits the site can see it. Ask the person, then give make_public: true.`,
        at,
      );
    const code = await siteLinkFor(item.id, c.tab ?? null, { ...deps, index }, made);
    return {
      media: {
        embed: {
          kind: 'file',
          app: item.app,
          itemId: item.id,
          code,
          ...(item.title ? { name: item.title } : {}),
          ...(c.tab ? { tab: { id: c.tab, name: '' } } : {}),
        },
      },
    };
  } catch (error) {
    if (error instanceof IndexError && error.code === 'share_link_limit')
      return refuse(
        'limit',
        'That file has as many links as it can hold. Remove one in its Share dialog.',
        at,
      );
    if (error instanceof IndexError && error.status < 500)
      return refuse(
        'media_not_shareable',
        "That file can't be shared by this person. Ask someone who can share it, its owner or a member of its space.",
        at,
      );
    return refuse('media_not_shareable', "That file couldn't be reached just now. Try again.", at);
  }
}

/** What every `set_media` link in `changes` is, by its place, or the first that can't be used. `made`: the site links
 *  made on the way, for the caller to take back when nothing is written. */
export async function findAgentMedia(
  changes: readonly SiteChange[],
  deps: Deps,
): Promise<
  | { media: ReadonlyMap<number, FoundMedia>; made: string[] }
  | { refusal: SiteRefusal; made: string[] }
> {
  const made: string[] = [];
  const out = await findAll(changes, deps, made);
  return { ...out, made };
}

async function findAll(
  changes: readonly SiteChange[],
  deps: Deps,
  made: string[],
): Promise<{ media: ReadonlyMap<number, FoundMedia> } | { refusal: SiteRefusal }> {
  const media = new Map<number, FoundMedia>();
  let asked = 0;
  for (const [at, c] of changes.entries()) {
    if (c.op !== 'set_media' || c.url === undefined) continue;
    if (typeof c.url !== 'string') return refuse('invalid_change', 'url is a link.', at);
    if (++asked > AGENT_MEDIA_MAX)
      return refuse(
        'limit',
        `One call sets at most ${AGENT_MEDIA_MAX} links. Send the rest in another.`,
        at,
      );
    const out = await lookUpMedia(c.url, deps.web);
    if (!('found' in out)) return refuse('media_invalid', out.message, at);
    const { found } = out;
    if (found.kind === 'video') {
      if (found.gone)
        return refuse(
          'media_invalid',
          "That video isn't available. It may have been removed or made private.",
          at,
        );
      media.set(at, { video: found.video });
    } else if (found.kind === 'file') {
      const file = await fileOf(c, found, deps, at, made);
      if ('refusal' in file) return file;
      media.set(at, file.media);
    } else {
      const { url, title, line, poster } = found.page;
      const page = { url, ...(title ? { title } : {}), ...(poster ? { poster } : {}) };
      media.set(at, {
        embed:
          found.kind === 'card' || found.refuses
            ? { kind: 'card', ...page, ...(line ? { line } : {}) }
            : { kind: 'web', ...page },
      });
    }
  }
  return { media };
}
