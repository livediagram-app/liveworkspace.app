// A site's own words (docs/specs/017-automations/automations.md): what Summarise with AI reads, page by page, with no
// ids, styles or settings. Pure.
import { sectionRoot, sectionsOf, walkNodes, type Site } from '@livesites/design/site';

/** Each page's title, then its sections' text in order, a line a piece. */
export function siteWords(site: Site): string {
  return site.pages
    .map((page) =>
      [
        page.title,
        ...sectionsOf(site, page.id).flatMap((section) =>
          [...walkNodes(sectionRoot(site, section))].flatMap((node) =>
            node.props.text?.trim() ? [node.props.text.trim()] : [],
          ),
        ),
      ].join('\n'),
    )
    .join('\n\n');
}
