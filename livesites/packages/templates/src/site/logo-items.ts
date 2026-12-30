// A new logo's picture (docs/specs/030-site/section-library.md "A logo may be a picture"): the first built-in mark none
// of its section's logos shows, so a cloud never repeats a mark until all twelve are used. A section whose logos show
// no mark (a template's names) gets a name too, never a mark among words.
import { nextLogoMark, walkNodes, type SiteNode } from '@livesites/design/site';
import type { ImageContent } from './section-kit';

/** The picture a new logo starts with among `items`, or none. */
export function newLogoImage(items: readonly SiteNode[]): ImageContent | undefined {
  const marks: string[] = [];
  for (const item of items)
    for (const n of walkNodes(item))
      if (n.type === 'image' && n.props.logo && n.props.mark) marks.push(n.props.mark);
  return marks.length ? { mark: nextLogoMark(marks) } : undefined;
}
