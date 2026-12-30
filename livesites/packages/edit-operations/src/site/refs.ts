// Naming a site's parts in a change (docs/specs/024-agents/site-for-agents.md "change_site" Naming): a page by id,
// route, place or title, a section by id or `header`/`footer`, a node by id; `@new` the latest one this call added.
// An unknown one is a refusal that names what is there.
import {
  SITE_FOOTER,
  SITE_HEADER,
  findNode,
  sectionRoot,
  type Site,
  type SiteNode,
  type SitePage,
  type SiteSection,
} from '@livesites/design/site';
import type { SiteItemGroupInput, SiteItemRef, SitePageRef } from '@livesites/api-schema';
import {
  ITEM_GROUPS,
  groupItems,
  itemLabel,
  itemNoun,
  itemOfNode,
  sectionItemGroups,
  type ItemGroup,
} from '@livesites/templates/site';
import { SiteRefused } from './refused';

/** What `@new` names: the page, the section and the item this call added last. */
export type Added = { page: string | null; section: string | null; item?: string | null };

export const NEW_REF = '@new';

const pageList = (site: Site) =>
  site.pages
    .slice(0, 12)
    .map((p, i) => `${i + 1} ${p.route} "${p.title}" (${p.id})`)
    .join(', ') + (site.pages.length > 12 ? `, and ${site.pages.length - 12} more` : '');

export function pageOf(site: Site, ref: SitePageRef | undefined, added: Added): SitePage {
  if (ref === undefined || ref === '')
    throw new SiteRefused(
      'invalid_change',
      `Name the page: its id, route, place or title. Pages: ${pageList(site)}.`,
    );
  const text = String(ref).trim();
  const id = text === NEW_REF ? added.page : null;
  if (text === NEW_REF && !id)
    throw new SiteRefused('page_unknown', 'No page was added before this change.');
  const hit =
    site.pages.find((p) => p.id === (id ?? text)) ??
    site.pages.find((p) => p.route === text) ??
    (/^\d+$/.test(text) ? site.pages[Number(text) - 1] : undefined) ??
    site.pages.find((p) => p.title.trim().toLowerCase() === text.toLowerCase());
  if (!hit)
    throw new SiteRefused(
      'page_unknown',
      `No page "${text}" on this site. Pages: ${pageList(site)}.`,
    );
  return hit;
}

/** `add_section`'s page: the one named, or the site's only page. A site of several never has one guessed. */
export function pageToAddOn(site: Site, ref: SitePageRef | undefined, added: Added): SitePage {
  const named = ref ?? '';
  return named === '' && site.pages.length === 1 ? site.pages[0]! : pageOf(site, named, added);
}

const sectionLine = (site: Site, s: SiteSection) => {
  const where =
    s.pageId === SITE_HEADER
      ? 'header'
      : s.pageId === SITE_FOOTER
        ? 'footer'
        : (site.pages.find((p) => p.id === s.pageId)?.route ?? '?');
  return `${s.id} ${s.variant ?? s.kind} on ${where}`;
};

export function sectionOf(site: Site, ref: string | undefined, added: Added): SiteSection {
  if (!ref) throw new SiteRefused('invalid_change', 'Name the section: its id, header or footer.');
  const text = ref.trim();
  const id = text === NEW_REF ? added.section : text;
  if (text === NEW_REF && !id)
    throw new SiteRefused('section_unknown', 'No section was added before this change.');
  const lower = text.toLowerCase();
  const hit =
    site.sections.find((s) => s.id === id) ??
    (lower === 'header' ? site.sections.find((s) => s.pageId === SITE_HEADER) : undefined) ??
    (lower === 'footer' ? site.sections.find((s) => s.pageId === SITE_FOOTER) : undefined);
  if (!hit) {
    const some = site.sections.slice(0, 16).map((s) => sectionLine(site, s));
    throw new SiteRefused(
      'section_unknown',
      `No section "${text}" on this site. Sections: ${some.join(', ')}${
        site.sections.length > 16
          ? `, and ${site.sections.length - 16} more (read the site view)`
          : ''
      }.`,
    );
  }
  return hit;
}

/** The node `id` in the tree a section's edits land on (its component's when it shows one). */
export function nodeOf(site: Site, section: SiteSection, id: string | undefined): SiteNode {
  const root = sectionRoot(site, section);
  const hit = id ? findNode(root, id.trim()) : undefined;
  if (!hit)
    throw new SiteRefused(
      'node_unknown',
      `No node "${id ?? ''}" in section ${section.id}. Read it with the site view's ref "${section.id}" for its node ids.`,
    );
  return hit;
}

/** Which of a section's lists a change names: `items` (the default), `fields`, `paragraphs` or `buttons`. */
export function groupOf(v: SiteItemGroupInput | undefined): ItemGroup | undefined {
  if (v === undefined) return undefined;
  if (!(ITEM_GROUPS as readonly unknown[]).includes(v))
    throw new SiteRefused(
      'invalid_change',
      'group is items (the default), fields (a form’s fields), paragraphs or buttons (a section’s own).',
    );
  return v;
}

export type ItemAt = { group: ItemGroup; id: string; index: number; count: number };

/** An item in a section's list, by its node id, a node inside it, its place (1 first) or `@new`. */
export function itemRefOf(
  site: Site,
  section: SiteSection,
  ref: SiteItemRef | undefined,
  group: ItemGroup | undefined,
  added: Added,
): ItemAt {
  const groups = sectionItemGroups(site, section);
  if (!groups.length)
    throw new SiteRefused(
      'not_allowed',
      `Section ${section.id} (${section.variant ?? section.kind}) has no items to change.`,
    );
  const root = sectionRoot(site, section);
  const wanted = group ?? 'items';
  const list = groups.find((g) => g.group === wanted);
  const listing = () =>
    groups
      .map(
        (g) =>
          `${g.group}: ${g.ids
            .slice(0, 12)
            .map((id, i) => `${i + 1} ${id}${g.labels[i] ? ` "${g.labels[i]}"` : ''}`)
            .join(', ')}`,
      )
      .join('; ');
  if (ref === undefined || ref === '')
    throw new SiteRefused(
      'invalid_change',
      `Name the item: its node id or its place. ${listing()}.`,
    );
  const text = String(ref).trim();
  if (text === NEW_REF) {
    if (!added.item) throw new SiteRefused('node_unknown', 'No item was added before this change.');
  }
  const id = text === NEW_REF ? added.item! : text;
  if (/^\d+$/.test(id)) {
    if (!list)
      throw new SiteRefused('not_allowed', `Section ${section.id} has no ${wanted}. ${listing()}.`);
    const index = Number(id) - 1;
    if (index < 0 || index >= list.ids.length)
      throw new SiteRefused(
        'node_unknown',
        `Section ${section.id} has ${list.ids.length} ${itemNoun(section.kind, wanted)[1]}: ${listing()}.`,
      );
    return { group: wanted, id: list.ids[index]!, index, count: list.ids.length };
  }
  const hit = itemOfNode(root, id);
  if (!hit || (group && hit.group !== group))
    throw new SiteRefused(
      'node_unknown',
      `No item "${text}" in section ${section.id}. ${listing()}.`,
    );
  return { ...hit, count: groupItems(root, hit.group).length };
}

/** A count and its noun, "1 plan" or "4 plans". */
export function counted(n: number, [one, many]: [string, string]): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** An item's words for a line: its noun and name. */
export function itemWords(section: SiteSection, item: SiteNode, group: ItemGroup): string {
  const noun = itemNoun(section.kind, group)[0];
  const label = itemLabel(item);
  return label ? `${noun} "${label}"` : noun;
}
