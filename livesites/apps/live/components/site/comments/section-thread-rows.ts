// How the Comments panel names a site's threads (docs/specs/030-site/section-comments.md "The Comments panel"): by
// their section as it is now ("Pricing on Home"), and a detached one with "(Section Deleted)", whatever the host's
// stored label said when the thread was started.
import type { Element } from '@livesites/design';
import {
  isDetachedThread,
  isSectionThreadHost,
  sectionAnchorOf,
  sectionThreadHosts,
  sectionThreadLabel,
  type Site,
} from '@livesites/design/site';
import { kindLabel } from '@livesites/templates/site';

export const DETACHED_SUFFIX = ' (Section Deleted)';

/** Each section thread host's name for a list, by host id. */
export function sectionThreadLabels(
  site: Site | undefined,
  elements: readonly Element[],
): ReadonlyMap<string, string> {
  const out = new Map<string, string>();
  if (!site) return out;
  for (const host of sectionThreadHosts(elements).values()) {
    const { sectionId } = sectionAnchorOf(host);
    const section = site.sections.find((s) => s.id === sectionId);
    if (section) out.set(host.id, sectionThreadLabel(site, section, kindLabel(section.kind)));
    else if (isDetachedThread(site, host))
      out.set(host.id, `${host.label || 'Section'}${DETACHED_SUFFIX}`);
  }
  return out;
}

/** Elements the canvas draws: on a site tab, never a thread host (they hold threads, nothing to see). The same list
 *  back when there is none. */
export function withoutThreadHosts<E extends Element>(
  elements: readonly E[],
  siteTab: boolean,
): readonly E[] {
  if (!siteTab || !elements.some((el) => isSectionThreadHost(el))) return elements;
  return elements.filter((el) => !isSectionThreadHost(el));
}
