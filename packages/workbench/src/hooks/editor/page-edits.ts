// The edits every paged editor makes to a Pages tab's pages (each paged editor's docs/specs/007-editor/pages-mode.md),
// shared by livedesign and livedocuments: lock, turn, resize, rename and paint a page (a new fill re-inking what is on
// it, and previewing that), move one, delete one, and count what is on each. Each is one tab edit (one undo step,
// synced to everyone) that moves the content of every page it shifts along with it, re-reading the tab at commit time
// so two quick edits compose. Each editor's page-edits.ts hands in its page model as a module constant (the pure page
// edits of its own model package, its paint and ink memory, its telemetry) and adds what is its own: the kinds of page
// it adds, its duplicates, splits and layouts.
import { cutText } from '@liveworkspace/model-core/text-cut';
import { restoreEmptyCard } from '../../components/canvas/empty-card-dismissed';
import { debugLog } from '../../lib/debug-log';

/** A pure page edit's answer: the tab it makes, or a refusal. */
export type PageEdit<T> = { tab: T } | { refused: unknown };

/** The tab fields the shared edits read. */
export type PageEditsTab = {
  id: string;
  locked?: boolean | undefined;
  elements: readonly unknown[];
  layers?: unknown;
};

/** The page fields the shared edits read. */
export type PageEditsPage = {
  id: string;
  locked?: boolean | undefined;
  name?: string | undefined;
  orientation?: string | undefined;
  size?: string | undefined;
  background?: { fill?: unknown; pattern?: unknown } | undefined;
};

/** A page's background, and a patch on it: `{ fill: undefined }` is back to the paper. */
type BackgroundOf<Page extends PageEditsPage> = NonNullable<Page['background']>;
export type BackgroundPatch<Page extends PageEditsPage> = Partial<BackgroundOf<Page>>;

/** What the re-inking preview draws: the tab's elements with its pages and layers. */
export type InkShown<Tab extends PageEditsTab, Page> = {
  elements: Tab['elements'];
  pages: Page[];
  layers?: Tab['layers'];
};

/** An editor's page model, as its page edits read it: a module constant, so nothing in it changes identity. */
export type PageEditsModel<Tab extends PageEditsTab, Page extends PageEditsPage, Laid, Memory> = {
  pagesOf: (tab: Tab) => readonly Page[];
  layOutPages: (pages: readonly Page[]) => Laid[];
  // The row's units: a page, or every page of one article.
  pageUnits: (pages: readonly Page[]) => { pageIds: string[] }[];
  // Whether a lock refuses an edit to the page; `shared`: an edit every page of its unit takes (a turn, a size, its
  // paint, a delete), refused when any of them is locked, rather than the page's own (its name).
  lockRefuses: (pages: readonly Page[], pageId: string, shared: boolean) => boolean;
  pageLockSet: (tab: Tab, pageId: string, locked: boolean) => PageEdit<Tab>;
  pageTurned: (tab: Tab, pageId: string, next: NonNullable<Page['orientation']>) => PageEdit<Tab>;
  pageResized: (tab: Tab, pageId: string, size: NonNullable<Page['size']>) => PageEdit<Tab>;
  pageRenamed: (tab: Tab, pageId: string, name: string) => PageEdit<Tab>;
  pageBackgroundSet: (
    tab: Tab,
    pageId: string,
    patch: BackgroundPatch<Page>,
    memory: Memory,
  ) => PageEdit<Tab> & { memory?: Memory & { size: number } };
  pageMovedTo: (tab: Tab, pageId: string, unitIndex: number) => PageEdit<Tab>;
  pageRemoved: (tab: Tab, pageId: string) => PageEdit<Tab>;
  // The tab with everything gone (no pages, no elements, no writing), as deleting its last page leaves it.
  emptied: (tab: Tab) => Tab;
  // Whether the page can turn (a slide size, a logo's artboard and a device's screen cannot).
  pageHasOrientation: (page: Page) => boolean;
  // Whether the page's kind offers the size, and the kind as its logs name it.
  sizeOffered: (page: Page, size: NonNullable<Page['size']>) => boolean;
  kindOf: (page: Page) => string | null;
  // The longest a page name may be (PAGE_NAME_MAX).
  nameMax: number;
  withBackgroundPatch: (page: Page, patch: BackgroundPatch<Page>) => Page['background'];
  sameFill: (
    a: BackgroundOf<Page>['fill'] | undefined,
    b: BackgroundOf<Page>['fill'] | undefined,
  ) => boolean;
  // The pages that wear one background together (an article's), and what is on one re-inked for a background.
  pagesSharing: (pages: readonly Page[], pageId: string) => Iterable<string>;
  withPageInkFor: (
    shown: InkShown<Tab, Page>,
    pageId: string,
    background: Page['background'],
    memory: Memory,
  ) => InkShown<Tab, Page>;
  // This session's memory of what re-inking replaced, per tab.
  inkMemory: (tabId: string) => Memory;
  rememberInk: (tabId: string, memory: Memory) => void;
  // The local preview the canvas draws over the tab's elements.
  localPreviewTab: () => string | undefined;
  setLocalPreview: (tabId: string, next: Tab['elements'], base: Tab['elements']) => void;
  clearLocalPreview: () => void;
  // Every page's count of what is on it, worked out at most once per edit set (the row asks each page several
  // times a render).
  contentCounts: (elements: Tab['elements'], laidOut: Laid[]) => (pageId: string) => number;
  // The key a tab's template start is closed under, brought back when its last page goes.
  startClosedKey: (tabId: string) => string;
  track: (category: 'Tab', action: 'Changed', type: string) => void;
  // A product's own refusal of a paint (a logo page takes no pattern): what to log, or null to allow it.
  refusesBackground?: (page: Page, patch: BackgroundPatch<Page>) => string | null;
  // Before a turn or a new size lands: an article's pages re-flowing are this person's layout to settle.
  beforeReshape?: (page: Page) => void;
};

export type SharedPageEditsArgs<Tab extends PageEditsTab, Page extends PageEditsPage> = {
  tabId: string;
  // The tab as it is now: what an edit will do is read from it before committing, never from inside the commit's
  // updater, which React may run later.
  tab: Tab;
  current: readonly Page[];
  // The tab's elements and layers now, to count a page's content and preview its re-inking.
  elements: Tab['elements'];
  layers?: Tab['layers'];
  commitTabs: (map: (ts: Tab[]) => Tab[]) => void;
  // The page the view should glide to: a page turned or resized, or the page before a deleted one.
  onGoTo: (pageId: string) => void;
  // Whether this person may still edit, asked at commit time: a panel closing because editing went (a view role) must
  // not write its last typed name.
  mayEdit: () => boolean;
};

/** The shared page edits, as the page panel and Contents call them. */
export type SharedPageEdits<Page extends PageEditsPage> = {
  setOrientation: (pageId: string, next: NonNullable<Page['orientation']>) => void;
  setSize: (pageId: string, size: NonNullable<Page['size']>) => void;
  // Empty clears the name.
  rename: (pageId: string, name: string) => void;
  // Laid over the page's background: `{ fill: undefined }` is back to the paper.
  setBackground: (pageId: string, patch: BackgroundPatch<Page>) => void;
  // A fill hovered in the panel: what is on the page drawn re-inked as the press would re-ink it (a preview, writing
  // nothing); null puts it back.
  previewInk: (preview: { pageId: string; patch: BackgroundPatch<Page> } | null) => void;
  // -1 left, 1 right (past one neighbouring unit); a no-op at the row's end.
  movePage: (pageId: string, by: -1 | 1) => void;
  // A page's unit to a place among the units (0 first), its content with it: a Contents row dragged.
  movePageTo: (pageId: string, unitIndex: number) => void;
  // Whether the page's unit can move left / right (not at the row's end).
  canMove: (pageId: string, by: -1 | 1) => boolean;
  // Deletes a page (or its whole unit); the last one empties the tab, which opens its start again.
  removePage?: (pageId: string) => void;
  // How many elements are on the page.
  contentCount: (pageId: string) => number;
  // Locking a page (pages-mode.md "Locking a page"): it, and what is on it, stay as they are.
  isLocked: (pageId: string) => boolean;
  setLocked: (pageId: string, locked: boolean) => void;
};

/** What an editor's own edits build on: the commit, the checks and the row as the shared edits read them. */
export type PageEditsBase<Tab extends PageEditsTab, Page extends PageEditsPage, Laid> = {
  // A pure page edit's answer as a commit: its tab, or no change when refused or when nothing changed.
  edited: (before: Tab, out: PageEdit<Tab>) => Tab | null;
  commitTab: (change: (tab: Tab) => Tab | null) => void;
  // A locked tab, or a person no longer editing, takes no page edit.
  takesEdits: () => boolean;
  page: (pageId: string) => Page | undefined;
  refusedLocked: (pageId: string, edit: string, shared?: boolean) => boolean;
  units: { pageIds: string[] }[];
  unitIndexOf: (pageId: string) => number;
  laidOut: Laid[];
};

const edited = <Tab>(before: Tab, out: PageEdit<Tab>): Tab | null =>
  'tab' in out && out.tab !== before ? out.tab : null;

/** The shared page edits over an editor's page model, with the base its own edits build on. */
export function sharedPageEdits<Tab extends PageEditsTab, Page extends PageEditsPage, Laid, Memory>(
  model: PageEditsModel<Tab, Page, Laid, Memory>,
  {
    tabId,
    tab,
    current,
    elements,
    layers,
    commitTabs,
    onGoTo,
    mayEdit,
  }: SharedPageEditsArgs<Tab, Page>,
): { edits: SharedPageEdits<Page>; base: PageEditsBase<Tab, Page, Laid> } {
  const { track } = model;
  // A handler that tells or moves the view after its edit asks first, so nothing is said of an edit that never landed.
  const takesEdits = () => mayEdit() && tab.locked !== true;
  const commitTab = (change: (tab: Tab) => Tab | null) => {
    if (!mayEdit()) return;
    commitTabs((ts) => ts.map((t) => (t.id === tabId && t.locked !== true ? (change(t) ?? t) : t)));
  };
  const page = (pageId: string) => current.find((p) => p.id === pageId);
  const isLocked = (pageId: string) => page(pageId)?.locked === true;
  // A locked page takes no edit of its own (its name, size, turn, paint, layout, kind or delete). A page's own edits
  // (its name) reach only the page itself, so another page's lock never holds them (`shared: false`).
  const refusedLocked = (pageId: string, edit: string, shared = true) => {
    if (!model.lockRefuses(current, pageId, shared)) return false;
    debugLog('[page] refused: page locked', { tabId, pageId, edit });
    return true;
  };
  const setLocked = (pageId: string, locked: boolean) => {
    if (!page(pageId) || isLocked(pageId) === locked) return;
    // Tracked before it changes, so an unlock still reaches the wire.
    track('Tab', 'Changed', locked ? 'PageLocked' : 'PageUnlocked');
    commitTab((t) => edited(t, model.pageLockSet(t, pageId, locked)));
    debugLog('[page] lock set', { tabId, pageId, locked });
  };

  // A turn or a new size re-fits a page's content into the page as it now is: what was on it before stays on it,
  // scaled down as one where it no longer fits. A page without a turn refuses one.
  const setOrientation = (pageId: string, next: NonNullable<Page['orientation']>) => {
    if (refusedLocked(pageId, 'orientation')) return;
    const target = page(pageId);
    if (!target || target.orientation === next) return;
    if (!model.pageHasOrientation(target)) {
      debugLog('[page] turn refused: landscape only', { tabId, pageId });
      return;
    }
    track('Tab', 'Changed', next === 'landscape' ? 'PageLandscape' : 'PagePortrait');
    model.beforeReshape?.(target);
    commitTab((t) => edited(t, model.pageTurned(t, pageId, next)));
    // The view frames the page itself, so a turned page is framed again in its new shape.
    onGoTo(pageId);
    debugLog('[page] orientation set', { tabId, pageId, orientation: next });
  };
  // A page takes only the sizes its kind offers.
  const setSize = (pageId: string, size: NonNullable<Page['size']>) => {
    if (refusedLocked(pageId, 'size')) return;
    const target = page(pageId);
    if (!target || (target.size ?? 'a4') === size) return;
    if (size !== 'fit' && !model.sizeOffered(target, size)) {
      debugLog('[page] size refused: not offered for the kind', {
        tabId,
        pageId,
        size,
        kind: model.kindOf(target),
      });
      return;
    }
    // Fit to Content's sides come from content: no page chooses it (pages-mode.md "Sizes").
    if (size === 'fit') {
      debugLog('[page] size refused: fit to content', { tabId, pageId });
      return;
    }
    track('Tab', 'Changed', 'PageSize');
    model.beforeReshape?.(target);
    commitTab((t) => edited(t, model.pageResized(t, pageId, size)));
    onGoTo(pageId);
    debugLog('[page] size set', { tabId, pageId, size });
  };
  const rename = (pageId: string, raw: string) => {
    if (refusedLocked(pageId, 'name', false)) return;
    // Never cut between the halves of an emoji (cutText).
    const name = cutText(raw.trim(), model.nameMax);
    if ((page(pageId)?.name ?? '') === name) return;
    track('Tab', 'Changed', 'PageRenamed');
    commitTab((t) => edited(t, model.pageRenamed(t, pageId, name)));
    debugLog('[page] renamed', { tabId, pageId, named: name !== '' });
  };
  // A new fill also re-inks what is on the page so it still reads (pages-mode.md "Re-inking"), in the same edit, from
  // the author's own colours where this session's memory recalls them.
  const setBackground = (pageId: string, patch: BackgroundPatch<Page>) => {
    if (refusedLocked(pageId, 'background')) return;
    const target = page(pageId);
    if (!target) return;
    const refused = model.refusesBackground?.(target, patch);
    if (refused) {
      debugLog(refused, { tabId, pageId });
      return;
    }
    // Re-picking what the page already wears is no edit (no undo step, no event).
    const was = target.background;
    const next = model.withBackgroundPatch(target, patch);
    if (model.sameFill(was?.fill, next?.fill) && was?.pattern === next?.pattern) return;
    track('Tab', 'Changed', 'fill' in patch ? 'PageBackground' : 'PagePattern');
    commitTab((t) => {
      const out = model.pageBackgroundSet(t, pageId, patch, model.inkMemory(tabId));
      if ('tab' in out && out.memory) {
        model.rememberInk(tabId, out.memory);
        const reinked = out.tab.elements.filter((el, i) => el !== t.elements[i]).length;
        debugLog('[page] re-inked', { tabId, pageId, reinked, remembered: out.memory.size });
      }
      return edited(t, out);
    });
    debugLog('[page] background set', { tabId, pageId, keys: Object.keys(patch) });
  };
  const previewInk = (preview: { pageId: string; patch: BackgroundPatch<Page> } | null) => {
    const clear = () => {
      if (model.localPreviewTab() === tabId) model.clearLocalPreview();
    };
    const target = preview ? page(preview.pageId) : undefined;
    if (!preview || !target || !('fill' in preview.patch)) return clear();
    const background = model.withBackgroundPatch(target, preview.patch);
    let shown: InkShown<Tab, Page> = { elements, pages: [...current], layers };
    for (const id of model.pagesSharing(current, preview.pageId))
      shown = model.withPageInkFor(shown, id, background, model.inkMemory(tabId));
    if (shown.elements === elements) return clear();
    model.setLocalPreview(tabId, shown.elements, elements);
  };

  const units = model.pageUnits(current);
  const unitIndexOf = (pageId: string) => units.findIndex((u) => u.pageIds.includes(pageId));
  const movePageTo = (pageId: string, unitIndex: number) => {
    const from = unitIndexOf(pageId);
    if (from < 0 || from === unitIndex) return;
    track('Tab', 'Changed', 'PageMoved');
    commitTab((t) => edited(t, model.pageMovedTo(t, pageId, unitIndex)));
    debugLog('[page] moved', { tabId, pageId, from, to: unitIndex });
  };
  const canMove = (pageId: string, by: -1 | 1) => {
    const i = unitIndexOf(pageId);
    return i >= 0 && i + by >= 0 && i + by < units.length;
  };
  const movePage = (pageId: string, by: -1 | 1) => {
    if (canMove(pageId, by)) movePageTo(pageId, unitIndexOf(pageId) + by);
  };

  // A deleted page takes its content with it (an article page its whole article); the units after it close the gap.
  const removePage = (pageId: string) => {
    if (refusedLocked(pageId, 'delete')) return;
    if (!page(pageId)) return;
    track('Tab', 'Changed', 'PageRemoved');
    // The last unit goes with everything on the tab, leaving it empty, so its start opens again, brought back if it
    // was closed (start-diagramming.md). Undo puts it all back.
    if (units.length <= 1) {
      // Read again at commit time: a peer may have added a page, locked this one or deleted it since this render.
      commitTab((t) => {
        const now = model.pagesOf(t);
        if (!now.some((p) => p.id === pageId) || model.lockRefuses(now, pageId, true)) return null;
        if (model.pageUnits(now).length > 1) return edited(t, model.pageRemoved(t, pageId));
        return model.emptied(t);
      });
      restoreEmptyCard(model.startClosedKey(tabId));
      debugLog('[page] last page removed', { tabId, pageId });
      return;
    }
    // The view glides to the page after it (the one before, when the last goes), so a delete never leaves an empty
    // stretch of canvas in view and the next page takes the deleted one's place (pages-mode.md "Page actions").
    const at = unitIndexOf(pageId);
    const land = units[at + 1]?.pageIds[0] ?? (at > 0 ? units[at - 1]!.pageIds.at(-1) : undefined);
    if (land) onGoTo(land);
    commitTab((t) => edited(t, model.pageRemoved(t, pageId)));
    debugLog('[page] page removed', { tabId, pageId });
  };

  const laidOut = model.layOutPages(current);
  // Every page's count on the first ask, at most once for this set of edits.
  let counts: ((pageId: string) => number) | null = null;
  const contentCount = (pageId: string) =>
    (counts ??= model.contentCounts(elements, laidOut))(pageId);

  return {
    edits: {
      setOrientation,
      setSize,
      rename,
      setBackground,
      previewInk,
      movePage,
      movePageTo,
      canMove,
      removePage,
      contentCount,
      isLocked,
      setLocked,
    },
    base: { edited, commitTab, takesEdits, page, refusedLocked, units, unitIndexOf, laidOut },
  };
}
