// What one tab save changed, by id (docs/specs/012-collaboration/collab-race-hardening.md "A save is merged with the
// stored tab"): its page steps. The editor sends them beside the whole tab (`X-Save-Changes`,
// @liveworkspace/api-schema/tab-save-changes), and the api applies them over the tab it has stored, so two Editors
// adding a page at the same moment both keep it after a reload (Work Tracker #669, #717). Elements are not here: they
// have the changeset merge and the room's ledger.
import type { IdListStep } from '@liveworkspace/model-core/id-list-steps';
import {
  pagesWithSteps,
  parsePageSteps,
  savedPagesOver,
  tabPageSteps,
  type PageCap,
} from '@liveworkspace/model-core/tab-page-steps';
import { pagesOf, type Page } from './page';
import { MAX_PAGES } from '@liveworkspace/design-model/page-sizes';
import type { Tab } from './index';
import { mergeSite, parseSiteSteps, siteStepsOf, type SiteSteps } from './site/site-steps';

// `site`: the steps the save made to its site's pages and sections, by id (docs/specs/030-site/site-model.md "Where it
// lives"), so two Editors changing different sections at once both keep theirs in the stored tab.
export type TabSaveChanges = { pages?: IdListStep[]; site?: SiteSteps };

const readPages = (tab: { pages?: unknown } | undefined) => pagesOf(tab);

/** A tab's page cap, held when pages from two Editors merge (collab-race-hardening.md "At the page cap"). */
const PAGE_CAPS: readonly PageCap<Page>[] = [{ max: MAX_PAGES }];

/** The steps a change from `before` to `after` makes to the tab's pages, by id (collab-race-hardening.md "Pages"):
 *  sent with every op that carries the pages, and with every save. */
export function pageStepsOf(before: Tab, after: Tab, previous?: Tab): IdListStep[] {
  return tabPageSteps(before, after, readPages, previous);
}

/** A peer's page change applied over `local`'s pages: its `steps`, each page from `sent` (the peer's whole list),
 *  both read defensively, so a page added here meanwhile stays. Null when the peer sent no readable steps (an older
 *  sender): its whole list then stands. */
export function withPeerPageSteps(local: Tab, steps: unknown, sent: unknown): Page[] | null {
  const read = parsePageSteps(steps);
  if (!read || !Array.isArray(sent)) return null;
  return pagesWithSteps(local, read, readPages({ pages: sent }), readPages, PAGE_CAPS);
}

/** The changes from `before` (the save baseline) to `after` (the tab saved). `previous` is this editor's last save
 *  of the tab while it may still be in flight: a page it held that `after` lacks is removed too. */
export function tabSaveChanges(before: Tab, after: Tab, previous?: Tab): TabSaveChanges {
  const site = siteStepsOf(before.site, after.site);
  return {
    pages: pageStepsOf(before, after, previous),
    // Sent even when empty: the stored site's pages and sections then stay as they are, a peer's included.
    ...(site ? { site } : {}),
  };
}

/** A request's changes read defensively; null when nothing is readable (the tab is then stored as sent). */
export function parseTabSaveChanges(v: Record<string, unknown> | null): TabSaveChanges | null {
  if (!v) return null;
  const pages = parsePageSteps(v.pages);
  const site = v.site === undefined ? null : parseSiteSteps(v.site);
  if (!pages) return null;
  return site ? { pages, site } : { pages };
}

/** The tab a save stores: `saved` as sent, with its pages merged over `stored` by the save's page steps and held to
 *  the page cap. A page the save did not change keeps the stored copy, a peer's one the save never saw stays, and
 *  what it removed goes. */
export function mergeSaveOverStored(stored: Tab, saved: Tab, changes: TabSaveChanges): Tab {
  const out: Tab = { ...saved };
  const pages = savedPagesOver(stored, saved, changes.pages, readPages, PAGE_CAPS);
  if (pages === undefined) delete out.pages;
  else out.pages = pages as Tab['pages'];
  // The site's pages and sections by the save's steps over the stored site; without steps, the site as sent.
  if (changes.site && stored.site && saved.site) {
    const site = mergeSite(stored.site, saved.site, changes.site);
    if (site) out.site = site;
  }
  return out;
}
