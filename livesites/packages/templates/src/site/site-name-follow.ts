// The site's name in its header and footer follows the item's name (docs/specs/030-site/section-library.md "Header
// and Footer"): renaming the site from one name to another changes every header and footer word that still reads
// the old name, and the footer's "© <old name>", to the new one. Words the person wrote otherwise are theirs and
// stay. Pure, and a no-op when nothing reads the old name, so applying it twice changes nothing more.
import {
  SITE_FOOTER,
  SITE_HEADER,
  sectionRoot,
  updateSectionTree,
  type Site,
  type SiteNode,
} from '@livesites/design/site';
import { siteNameFrom } from './site-start';

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** One node's words with the old name put right, or null when they do not read it. */
function followed(text: string, from: string, to: string): string | null {
  if (same(text, from)) return to;
  const copyright = new RegExp(
    `^(\\s*(?:©|\\(c\\)|copyright)\\s*(?:\\d{4}\\s+)?)${escape(from.trim())}(\\b.*)$`,
    'i',
  );
  const m = copyright.exec(text);
  return m ? `${m[1]}${to}${m[2]}` : null;
}

function walk(node: SiteNode, from: string, to: string): SiteNode {
  const text = typeof node.props.text === 'string' ? followed(node.props.text, from, to) : null;
  const kids = node.children?.map((c) => walk(c, from, to));
  const kidsChanged = kids?.some((c, i) => c !== node.children![i]);
  if (text === null && !kidsChanged) return node;
  return {
    ...node,
    ...(text !== null ? { props: { ...node.props, text } } : {}),
    ...(kidsChanged ? { children: kids } : {}),
  };
}

/** The site with its header and footer following a rename from `fromName` to `toName` (item names, untitled
 *  defaults included), or null when nothing reads the old name. */
export function followSiteName(site: Site, fromName: string, toName: string): Site | null {
  const from = siteNameFrom(fromName);
  const to = siteNameFrom(toName);
  if (same(from, to)) return null;
  let next = site;
  for (const section of site.sections) {
    if (section.pageId !== SITE_HEADER && section.pageId !== SITE_FOOTER) continue;
    const root = sectionRoot(next, section);
    if (walk(root, from, to) === root) continue;
    next = updateSectionTree(next, section.id, (r) => walk(r, from, to));
  }
  if (next.settings.name && same(next.settings.name, from))
    next = { ...next, settings: { ...next.settings, name: to } };
  return next === site ? null : next;
}
