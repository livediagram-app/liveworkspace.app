// `set_media` (docs/specs/024-agents/site-for-agents.md "change_site", docs/specs/030-site/video-and-embeds.md "AI
// tools"): a video or an embed put in a picture's place, changed, or taken off again. What a link is, and one of our own
// files' site link, are the route's to find (apps/api/src/site-media/agent.ts), since that reads other places; this
// writes what it found by the model's own reader. Pure.
import {
  clockSeconds,
  findNode,
  MEDIA_LIMITS,
  parseEmbed,
  parseVideo,
  sectionRoot,
  setNodeProps,
  type NodeProps,
  type Site,
  type SiteEmbed,
  type SiteNode,
  type SiteSection,
  type SiteVideo,
} from '@livesites/design/site';
import type { SiteChange } from '@livesites/api-schema';
import { itemRefOf, nodeOf, type Added } from './refs';
import { SiteRefused } from './refused';

export type SetMedia = Extract<SiteChange, { op: 'set_media' }>;
/** What a change's link was found to be, by the change's place in the batch. */
export type FoundMedia = { video: SiteVideo } | { embed: SiteEmbed };

const pictures = (root: SiteNode): SiteNode[] => {
  const out: SiteNode[] = [];
  const walk = (n: SiteNode) => {
    if (n.props.hidden) return;
    if (n.type === 'image' && !n.props.logo) out.push(n);
    for (const c of n.children ?? []) walk(c);
  };
  walk(root);
  return out;
};

/** The picture a change names: a node, an item's, or the section's first (one that is a video or embed before one that
 *  isn't). */
function pictureOf(site: Site, section: SiteSection, c: SetMedia, added: Added): SiteNode {
  const root = sectionRoot(site, section);
  if (c.node !== undefined) {
    const node = nodeOf(site, section, c.node);
    if (node.type === 'image' && !node.props.logo) return node;
    throw new SiteRefused(
      'not_allowed',
      `Node ${node.id} is a ${node.type}: a video or an embed takes a picture's place.`,
    );
  }
  const from =
    c.item === undefined
      ? root
      : // An item is always one of its section's own.
        findNode(root, itemRefOf(site, section, c.item, undefined, added).id)!;
  const all = pictures(from);
  const hit = all.find((n) => n.props.media) ?? all[0];
  if (hit) return hit;
  throw new SiteRefused(
    'not_allowed',
    `Section ${section.id} has no picture for it to take the place of. Add a Media section: add_section "video.stage" or "embed.wide".`,
  );
}

const seconds = (v: string | number | undefined, field: string): number | undefined => {
  if (v === undefined) return undefined;
  const n = typeof v === 'number' ? v : clockSeconds(v);
  if (n === null || !Number.isFinite(n) || n < 0 || n > MEDIA_LIMITS.seconds)
    throw new SiteRefused('invalid_change', `${field} is a time: 90 or "1:30".`);
  return Math.round(n);
};
const words = (v: unknown, field: string, max: number): string | undefined => {
  if (v === undefined) return undefined;
  if (typeof v !== 'string' || v.length > max)
    throw new SiteRefused(
      typeof v === 'string' ? 'too_long' : 'invalid_change',
      `${field} is words, at most ${max} characters.`,
    );
  return v.trim();
};
const only = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

/** The site with the change made, and its line. */
export function setMedia(
  site: Site,
  section: SiteSection,
  c: SetMedia,
  found: FoundMedia | undefined,
  added: Added,
): { site: Site; line: string } {
  const node = pictureOf(site, section, c, added);
  const at = `in ${section.id}`;
  if (c.remove === true)
    return {
      site: setNodeProps(site, section.id, node.id, 'desktop', {
        media: undefined,
        video: undefined,
        embed: undefined,
      }),
      line: `~ node ${node.id} ${at}: a picture again`,
    };
  if (c.url !== undefined && !found)
    throw new SiteRefused('media_invalid', 'That link could not be read.');
  const video = found
    ? 'video' in found
      ? found.video
      : undefined
    : node.props.media === 'video'
      ? node.props.video
      : undefined;
  const embed = found
    ? 'embed' in found
      ? found.embed
      : undefined
    : node.props.media === 'embed'
      ? node.props.embed
      : undefined;
  if (!video && !embed)
    throw new SiteRefused(
      'invalid_change',
      `Node ${node.id} is a picture: give url, a video's, a website's or one of our own files' link.`,
    );
  const title = words(c.title, 'title', MEDIA_LIMITS.title);
  const patch: NodeProps = {};
  if (video) {
    const next = parseVideo({
      ...video,
      ...only({
        title,
        start: seconds(c.start, 'start'),
        length: seconds(c.length, 'length'),
        captions: c.captions,
        large: c.large,
      }),
    });
    if (!next) throw new SiteRefused('media_invalid', 'That video could not be read.');
    Object.assign(patch, { media: 'video', video: next });
  } else {
    const next = parseEmbed({
      ...embed,
      ...only({
        title,
        button: words(c.button, 'button', MEDIA_LIMITS.button),
        load: c.load,
        large: c.large,
        bar: c.bar,
      }),
    });
    if (!next) throw new SiteRefused('media_invalid', 'That embed could not be read.');
    Object.assign(patch, { media: 'embed', embed: next });
  }
  let out = setNodeProps(site, section.id, node.id, 'desktop', patch);
  if (c.height !== undefined) {
    if (
      typeof c.height !== 'number' ||
      c.height < MEDIA_LIMITS.heightMin ||
      c.height > MEDIA_LIMITS.heightMax
    )
      throw new SiteRefused(
        'invalid_change',
        `height is ${MEDIA_LIMITS.heightMin} to ${MEDIA_LIMITS.heightMax} px.`,
      );
    if (c.at !== undefined && !['desktop', 'tablet', 'phone'].includes(c.at))
      throw new SiteRefused('invalid_change', 'at is desktop, tablet or phone.');
    out = setNodeProps(out, section.id, node.id, c.at ?? 'desktop', {
      mediaHeight: Math.round(c.height),
    });
  }
  const file = patch.embed?.kind === 'file' ? patch.embed : undefined;
  const fileName = file && (file.title ?? file.name);
  const what = patch.video
    ? `video ${patch.video.url}`
    : patch.embed!.kind === 'file'
      ? `live ${patch.embed!.app} file${fileName ? ` "${fileName}"` : ''}, public to anyone who visits the site`
      : patch.embed!.kind === 'card'
        ? `link card ${patch.embed!.url} (it can't be shown on another site)`
        : `embed ${patch.embed!.url}`;
  // A file's own name is asked for by the page.
  const untitled = !file && !(patch.video?.title ?? patch.embed?.title);
  return {
    site: out,
    line: `~ node ${node.id} ${at}: ${what}${untitled ? '; give it a title, for screen readers' : ''}`,
  };
}
