// A Media section's films and embeds between its layouts (docs/specs/030-site/video-and-embeds.md "Layouts"): some
// show one, the section's picture; some show several, its items'. Moving between the two hands the one over, so a swap
// never leaves the film a person chose hidden behind a sample. Pure.
import type { SectionKind } from '@livesites/design/site';
import { mediaOf, type ImageContent } from './section-kit';
import type { ItemContent, SectionContent } from './section-content';

/** The layouts that show an item for each film or embed. */
const LISTS = new Set([
  'video.tall',
  'video.playlist',
  'video.episodes',
  'embed.tabs',
  'embed.shelf',
]);
export const isMediaKind = (kind: SectionKind): kind is 'video' | 'embed' =>
  kind === 'video' || kind === 'embed';
export const listsMedia = (variantId: string | undefined): boolean =>
  !!variantId && LISTS.has(variantId);

const chosen = (i: ImageContent | undefined): boolean => !!i && !!(i.video || i.embed);
const same = (a: ImageContent | undefined, b: ImageContent | undefined) =>
  JSON.stringify(mediaOf(a ?? {})) === JSON.stringify(mediaOf(b ?? {}));

/** The items a list layout draws: those with a picture, a film's or an embed's; every one when none has. */
export function mediaItems(c: SectionContent): ItemContent[] {
  const items = c.items ?? [];
  const with_ = items.filter((i) => i.image?.media);
  return with_.length ? with_ : items;
}
/** The rows beside one film (chapters, steps): the items that are words alone; every one when none is. */
export function wordItems(c: SectionContent): ItemContent[] {
  const items = c.items ?? [];
  const without = items.filter((i) => !i.image?.media);
  return without.length ? without : items;
}

/** Content for `variantId`: its one film as the first item where the layout lists them, or the first item's as the
 *  section's where it shows one. What the layout draws leads the items, so the rest is kept in order after it. */
export function mediaFor(variantId: string, content: SectionContent): SectionContent {
  const items = content.items ?? [];
  const films = items.filter((i) => i.image?.media);
  const others = items.filter((i) => !i.image?.media);
  if (listsMedia(variantId)) {
    const lead =
      chosen(content.image) && !same(content.image, films[0]?.image) ? content.image : null;
    const { image: _shown, ...rest } = content;
    const name = lead?.video?.title ?? lead?.embed?.title;
    const first: ItemContent[] = lead ? [{ image: lead, ...(name ? { title: name } : {}) }] : [];
    const all = [...first, ...films, ...others];
    return {
      ...(lead || !content.image || chosen(content.image) ? rest : content),
      ...(all.length ? { items: all } : {}),
    };
  }
  const image = chosen(content.image)
    ? content.image
    : (films.find((i) => chosen(i.image))?.image ?? content.image);
  const all = [...others, ...films];
  return { ...content, ...(image ? { image } : {}), ...(all.length ? { items: all } : {}) };
}
