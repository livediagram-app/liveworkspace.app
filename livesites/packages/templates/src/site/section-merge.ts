// What an agent gives a section laid over what it holds (docs/specs/024-agents/site-for-agents.md "fill_section"): a
// part left out stays, a part given wins, a part given as null (or as empty words) goes. Items, buttons and fields are matched by
// place; an item that names an id is matched to that item wherever it is. Pure content: section-fill.ts writes it
// into the tree.
import type { SectionKind, SiteLink } from '@livesites/design/site';
import { mediaOf, type ButtonContent, type ImageContent } from './section-kit';
import type { ItemContent, SectionContent } from './section-content';
import { isMediaKind } from './section-media';
import { sampleContent } from './section-library';

export type GivenItem = {
  content: ItemContent;
  /** The item it changes, by its node id; absent, the one at its place. */
  id?: string;
  /** The parts taken away (given as null or empty words). */
  without: readonly (keyof ItemContent)[];
};
export type GivenContent = {
  content: SectionContent;
  /** The parts taken away (given as null or empty words). */
  without: readonly (keyof SectionContent)[];
  /** `content.items`, each with its id and what it takes away. */
  items: readonly GivenItem[];
};

/** Which of the section's items each given one changes: the one it names, else the one at its own place that no other
 *  names. Null for a new item. */
export function matchItems(
  given: readonly GivenItem[],
  ownIds: readonly string[],
): (number | null)[] {
  const named = given.map((g) => (g.id === undefined ? -1 : ownIds.indexOf(g.id)));
  const taken = new Set(named.filter((i) => i >= 0));
  return given.map((g, i) => {
    if (g.id !== undefined) return named[i]! >= 0 ? named[i]! : null;
    return i < ownIds.length && !taken.has(i) ? i : null;
  });
}

function mergePicture(
  own: ImageContent | undefined,
  given: ImageContent,
  keepsFilm: boolean,
): ImageContent {
  if (!given.src && !given.art && !given.mark) return { ...own, ...given };
  // Another picture: the old one's description is not its. A Video or Embed section's picture is its film's still.
  return {
    ...(own?.art && given.src ? { art: own.art } : {}),
    ...(keepsFilm && own ? mediaOf(own) : {}),
    ...given,
  };
}

const mergeButton = (own: ButtonContent | undefined, given: ButtonContent): ButtonContent => {
  const link = given.link ?? own?.link;
  return { text: given.text || own?.text || '', ...(link ? { link } : {}) };
};

/** A line's own link, else the one a line of the same words had. */
function linksFor(own: ItemContent, given: ItemContent): (SiteLink | null)[] | undefined {
  const links = given.points!.map((words, i) => {
    const at = own.points?.indexOf(words) ?? -1;
    return given.pointLinks?.[i] ?? (at >= 0 ? own.pointLinks?.[at] : null) ?? null;
  });
  return links.some(Boolean) ? links : undefined;
}

export function mergeItem(
  own: ItemContent,
  { content, without }: GivenItem,
  keepsFilm: boolean,
): ItemContent {
  const out: ItemContent = { ...own };
  for (const k of ['title', 'subtitle', 'text', 'meta', 'icon', 'link'] as const) {
    if (content[k] !== undefined) Object.assign(out, { [k]: content[k] });
  }
  // A footer column's words given as its text are its lines, in place of the ones it has (footer-links.ts).
  if (content.text !== undefined && !content.points && own.points && own.text === undefined) {
    delete out.points;
    delete out.pointLinks;
  }
  // A meta given is drawn, and one taken away leaves nothing kept.
  if (content.meta !== undefined || without.includes('meta')) delete out.metaHidden;
  if (content.points) {
    out.points = content.points;
    const links = linksFor(own, content);
    if (links) out.pointLinks = links;
    else delete out.pointLinks;
  }
  if (content.image) out.image = mergePicture(own.image, content.image, keepsFilm);
  if (content.button) out.button = mergeButton(own.button, content.button);
  for (const k of without) {
    delete out[k];
    if (k === 'points') delete out.pointLinks;
  }
  return out;
}

/** A field given, over the one at its place: its kind stays when it says none, and its hint while it keeps its label,
 *  unless that hint is the sample's. */
function mergeField(kind: SectionKind, own: ItemContent | undefined, given: ItemContent) {
  const sample = sampleContent(kind).fields?.some((f) => f.text === own?.text);
  const hint = given.text ?? (given.title === own?.title && !sample ? own?.text : undefined);
  const meta = given.meta ?? own?.meta;
  return {
    ...given,
    ...(meta ? { meta } : {}),
    ...(hint ? { text: hint } : {}),
  };
}

/** `given` over `own`, with which of its own items each item came from. */
export function mergeContent(
  kind: SectionKind,
  own: SectionContent,
  given: GivenContent,
  ownItemIds: readonly string[],
): { content: SectionContent; from: (number | null)[] } {
  const out: SectionContent = { ...own };
  const g = given.content;
  const films = isMediaKind(kind);
  for (const k of ['eyebrow', 'heading', 'body', 'note', 'brand'] as const) {
    if (g[k] !== undefined) out[k] = g[k];
  }
  if (g.look) {
    const pictures = Object.fromEntries(
      Object.entries({ ...own.look?.pictures, ...g.look.pictures }).filter(
        ([, v]) => v !== undefined,
      ),
    );
    const { pictures: _pictures, ...look } = { ...own.look, ...g.look };
    out.look = { ...look, ...(Object.keys(pictures).length ? { pictures } : {}) };
  }
  if (g.image) out.image = mergePicture(own.image, g.image, films);
  if (g.buttons) out.buttons = g.buttons.map((b, i) => mergeButton(own.buttons?.[i], b));
  if (g.fields) out.fields = g.fields.map((f, i) => mergeField(kind, own.fields?.[i], f));
  let from = (own.items ?? []).map((_, i): number | null => i);
  if (g.items) {
    from = matchItems(given.items, ownItemIds);
    out.items = given.items.map((item, i) => {
      const at = from[i]!;
      return mergeItem(at === null ? {} : (own.items?.[at] ?? {}), item, films);
    });
  }
  for (const k of given.without) {
    delete out[k];
    if (k === 'body') delete out.moreBody;
    if (k === 'items') from = [];
  }
  return { content: out, from };
}
