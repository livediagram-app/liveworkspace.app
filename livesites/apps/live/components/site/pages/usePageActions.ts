'use client';
// What can be done to a page from the site map (docs/specs/004-interface-design/site-editor.md "Pages sidebar"), each
// one commit and so one undo step: show it, add one (or one inside another), set the home page, duplicate, show or
// hide it in the navigation, move it among its siblings, into the page above or out, drop it somewhere, delete it with
// Undo in the toast. The sidebar, the rail, the phone's sheet, the More menu and the row keys all call these.
import { useMemo } from 'react';
import {
  HOME_ROUTE,
  REPARENT_REFUSAL_TEXT,
  SITE_LIMITS,
  checkRoute,
  addPage,
  deletePage,
  duplicatePage,
  makeHome,
  movePageAmongSiblings,
  movePageBlock,
  pageAfterBlock,
  pageParents,
  planReparent,
  reparentPage,
  siblingAbove,
  siteNodeId,
  updatePage,
} from '@livesites/design/site';
import { track } from '@/lib/telemetry';
import { useToast } from '@/hooks/ui/useToast';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { setSiteEditor, siteEditorState } from '../site-editor-store';
import { useSite } from '../useSite';
import { useSiteView } from '../site-view';
import { playPageChange, transitionDirection } from '../page-transition-play';

export type PageActions = ReturnType<typeof usePageActions>;

export function usePageActions() {
  const { commit, site } = useSite();
  const toast = useToast();
  const view = useSiteView();
  const undo = useOptionalEditorContext()?.undo;
  return useMemo(() => {
    const pages = site?.pages ?? [];
    const find = (id: string) => pages.find((p) => p.id === id);
    /** Shows the page in the frame, framed afresh, with nothing selected on it yet. Another page plays the site's
     *  Page Transition on the frame (site-editor.md "Page transitions on the canvas"): the old page out, the new one
     *  drawn and fitted, then in where Fit put it. */
    const go = (
      id: string,
      then?: { selection: { sectionId: string }; shown: () => void },
    ): void => {
      const was = siteEditorState().pageId ?? pages[0]?.id ?? null;
      const show = () => {
        if (was !== id)
          setSiteEditor({
            pageId: id,
            selection: then?.selection ?? null,
            editing: null,
            menu: null,
          });
        return new Promise<void>((done) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              view.fit(id);
              then?.shown();
              done();
            }),
          ),
        );
      };
      if (was === id || !site) void show();
      else
        void playPageChange({
          theme: site.theme,
          direction: transitionDirection(
            pages.map((p) => p.id),
            was,
            id,
          ),
          box: () => document.querySelector<HTMLElement>('[data-site-canvas] [data-site-page]'),
          change: show,
        });
    };
    /** A move under `parentId` (null: the top level), said in a toast when it cannot be made. */
    const reparent = (id: string, parentId: string | null, afterId?: string | null) => {
      if (!site) return false;
      const plan = planReparent(site, id, parentId);
      if ('refused' in plan) {
        toast.info(REPARENT_REFUSAL_TEXT[plan.refused]);
        return false;
      }
      commit((s) => reparentPage(s, id, parentId, afterId));
      track('Element', 'Moved', parentId ? 'SitePageInside' : 'SitePageOut');
      return true;
    };
    return {
      go,
      /** A section from the site map: its page shown (framed afresh when it was another), the section selected and
       *  brought into view in the frame, as a press on it would. */
      showSection(pageId: string, sectionId: string) {
        const was = siteEditorState().pageId ?? pages[0]?.id;
        const { breakpoint } = siteEditorState();
        const bring = () => view.section(pageId, sectionId, breakpoint, true);
        if (was !== pageId) {
          // Once go has drawn and fitted the page (after the old page's way out), so the section is placed in the
          // frame as it will stay.
          go(pageId, { selection: { sectionId }, shown: () => requestAnimationFrame(bring) });
          return;
        }
        setSiteEditor({ selection: { sectionId }, editing: null, menu: null });
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(bring)));
      },
      full: pages.length >= SITE_LIMITS.pages,
      /** A new page (inside `parentId`'s page when given), shown once it lands. A page added inside another starts
       *  out of the navigation: the header lists pages in one row, and a child is reached from its parent. Its id, or
       *  null when none can be added. */
      add(title: string, parentId?: string | null, route?: string): string | null {
        if (!site || pages.length >= SITE_LIMITS.pages) return null;
        const id = siteNodeId('p');
        commit((s) => {
          const added = addPage(s, title, [], id).site;
          const placed = parentId
            ? updatePage(reparentPage(added, id, parentId), id, { nav: false })
            : added;
          // The address typed in Add Page, where it can still be used (another page may have taken it meanwhile).
          const at = placed.pages.find((p) => p.id === id)?.route;
          return route && route !== at && !checkRoute(route, placed.pages, id)
            ? updatePage(placed, id, { route })
            : placed;
        });
        track('Element', 'Added', parentId ? 'SiteChildPage' : 'SitePage');
        go(id);
        return id;
      },
      rename(id: string, title: string) {
        const clean = title.trim().slice(0, SITE_LIMITS.titleLength);
        if (!clean || clean === find(id)?.title) return;
        commit((s) => updatePage(s, id, { title: clean }));
      },
      setHome(id: string) {
        commit((s) => makeHome(s, id));
        track('Element', 'Changed', 'SiteHomePage');
      },
      /** A copy after the page, shown in the frame; its id, for its row to start its rename. */
      duplicate(id: string): string | null {
        if (pages.length >= SITE_LIMITS.pages || !find(id)) return null;
        const copy = siteNodeId('p');
        commit((s) => duplicatePage(s, id, copy).site);
        track('Element', 'Duplicated', 'SitePage');
        go(copy);
        return copy;
      },
      toggleNav(id: string) {
        const page = find(id);
        if (!page) return;
        commit((s) => updatePage(s, id, { nav: page.nav === false ? undefined : false }));
        track('Element', 'Changed', page.nav === false ? 'SitePageShown' : 'SitePageHidden');
      },
      move(id: string, delta: -1 | 1) {
        commit((s) => movePageAmongSiblings(s, id, delta));
        track('Element', 'Reordered', 'SitePage');
      },
      /** Into the sibling just above it (Alt+Right). */
      indent(id: string) {
        const above = siblingAbove(pages, id);
        if (above) reparent(id, above.id);
      },
      /** Out of its parent, to just after the parent's block (Alt+Left). */
      outdent(id: string) {
        const parent = pageParents(pages).get(id) ?? null;
        if (!parent) return;
        const grand = pageParents(pages).get(parent) ?? null;
        reparent(id, grand, lastOfBlock(pages, parent));
      },
      /** Dropped on a row: inside it, or before or after it among its siblings. */
      drop(id: string, targetId: string, side: 'before' | 'after' | 'inside') {
        if (!site || id === targetId) return;
        if (side === 'inside') {
          reparent(id, targetId);
          return;
        }
        const target = find(targetId);
        if (!target) return;
        // Home heads the map: a drop beside it lands at the top level, after it.
        const parents = pageParents(pages);
        const parent = target.route === HOME_ROUTE ? null : (parents.get(targetId) ?? null);
        if ((parents.get(id) ?? null) !== parent && !reparent(id, parent)) return;
        const before =
          side === 'before' && target.route !== HOME_ROUTE
            ? targetId
            : pageAfterBlock(pages, targetId);
        commit((s) => movePageBlock(s, id, before === id ? pageAfterBlock(s.pages, id) : before));
        track('Element', 'Reordered', 'SitePage');
      },
      remove(id: string) {
        const page = find(id);
        if (!page || pages.length <= 1) return;
        const at = pages.indexOf(page);
        commit((s) => deletePage(s, id));
        if ((siteEditorState().pageId ?? pages[0]?.id) === id) {
          const next = pages[at + 1] ?? pages[at - 1];
          setSiteEditor({ pageId: next?.id ?? null, selection: null });
        }
        toast.action({
          key: 'site-page-deleted',
          message: `${page.title || 'Page'} deleted`,
          actions: undo ? [{ label: 'Undo', onSelect: () => undo() }] : [],
        });
        track('Element', 'Deleted', 'SitePage');
      },
    };
  }, [commit, site, toast, undo, view]);
}

/** The last page in order that is `id` or inside it. */
function lastOfBlock(pages: readonly { id: string }[], id: string): string {
  const parents = pageParents(pages as never);
  const inBlock = (p: string): boolean => {
    let cur: string | null | undefined = p;
    while (cur) {
      if (cur === id) return true;
      cur = parents.get(cur) ?? null;
    }
    return false;
  };
  let last = id;
  for (const p of pages) if (inBlock(p.id)) last = p.id;
  return last;
}
