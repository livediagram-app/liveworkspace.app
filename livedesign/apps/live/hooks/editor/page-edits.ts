// The edits to a Pages tab's pages (docs/specs/007-editor/pages-mode.md): the shared ones (lock, turn, resize, rename,
// paint, move and delete a page; @liveworkspace/workbench/hooks/editor/page-edits) bound to this editor's page model,
// with what is its own added: a logo, wireframe, photo or model page added or chosen, a wireframe's device, Duplicate,
// Split Into Pages, a layout and Start Blank. Each is one tab edit (one undo step, synced to everyone) that moves the
// content of every page it shifts along with it (withPages), re-reading the tab at commit time so two quick edits
// compose.
import {
  pageContentCounts,
  pagesOf,
  layOutPages,
  MAX_PAGES,
  nextPageId,
  pageHasOrientation,
  pageKindOf,
  pageSizesFor,
  pageUnits,
  tabPageKind,
  withPageKindChosen,
  PAGE_NAME_MAX,
  withPages,
  withPageSplit,
  withPageInkFor,
  pageAdded,
  pageAddedLike,
  pageBackgroundSet,
  pageDuplicated,
  pageLockRefuses,
  pageLockSet,
  pageMovedTo,
  pageRemoved,
  pageRenamed,
  pageResized,
  pagesSharing,
  pageTurned,
  pageDeviceSet,
  type LaidOutPage,
  type Page,
  type PageKind,
  type Tab,
  type InkMemory,
  type WireframeDeviceId,
  type WireframeDevicePatch,
  type WireframeFrameLook,
} from '@livedesign/design';
import {
  sharedPageEdits,
  type PageEditsModel,
} from '@liveworkspace/workbench/hooks/editor/page-edits';
import { sameFill, withBackgroundPatch } from '@/lib/page-paint';
import { pageInkMemory, rememberPageInk } from '@liveworkspace/workbench/lib/page-ink-memory';
import { lastWireframeDevice } from '@/lib/wireframe-device-memory';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { toastName } from '@liveworkspace/workbench/lib/toast-name';
import { clearLocalPreview, localPreview, setLocalPreview } from '@/lib/drag-preview';
import { track } from '@/lib/telemetry';
import { startClosedKey } from '@/components/start/start-closed-key';
import { backgroundCopyEdits } from './pages-background-copy-edits';
import { bulkCreateEdits } from './bulk-create-edits';
import { pageLayoutEdits } from './page-layout-place';
import type { PageEdits } from './page-edits-type';

export type { PageEdits } from './page-edits-type';

// This editor's page model, as the shared page edits read it.
const MODEL: PageEditsModel<Tab, Page, LaidOutPage, InkMemory> = {
  pagesOf,
  layOutPages,
  pageUnits,
  // A design's pages each stand alone: only the page's own lock refuses its edits.
  lockRefuses: (pages, pageId) => pageLockRefuses(pages, pageId),
  pageLockSet,
  pageTurned,
  pageResized,
  pageRenamed,
  pageBackgroundSet,
  pageMovedTo,
  pageRemoved,
  // No pages, no elements: Start Designing opens again (docs/specs/007-editor/start-diagramming.md).
  emptied: (t) => ({ ...t, elements: [], pages: [] }),
  // A page without a turn: a logo's artboard, a device's screen.
  pageHasOrientation,
  // A logo page keeps its artboard, the artboard being the logo kind's alone.
  sizeOffered: (page, size) => pageSizesFor(pageKindOf(page)).includes(size),
  kindOf: pageKindOf,
  nameMax: PAGE_NAME_MAX,
  withBackgroundPatch,
  sameFill,
  pagesSharing,
  withPageInkFor,
  inkMemory: pageInkMemory,
  rememberInk: rememberPageInk,
  localPreviewTab: () => localPreview()?.tabId,
  setLocalPreview,
  clearLocalPreview: () => clearLocalPreview(),
  // Every page's count from one walk: a scan per ask made a render cost pages x elements (a 20-page, 2,000-element
  // design).
  contentCounts: (elements, laidOut) => {
    const counts = pageContentCounts(elements, laidOut);
    return (pageId) => counts.get(pageId) ?? 0;
  },
  startClosedKey: (tabId) => startClosedKey(tabId, 'pages'),
  track,
  // A logo page takes no pattern (docs/specs/007-editor/logo-pages.md "A logo page").
  refusesBackground: (page, patch) =>
    page.kind === 'logo' && 'pattern' in patch ? '[page] pattern refused: a logo page' : null,
};

// Telemetry for a kind chosen on the first page, and for a page of a kind added.
const KIND_CHOSEN_EVENT: Record<PageKind, string> = {
  logo: 'PageKindLogo',
  wireframe: 'PageKindWireframe',
  photo: 'PageKindPhoto',
  model: 'PageKindModel',
};
const KIND_ADDED_EVENT: Record<PageKind, string> = {
  logo: 'LogoPageAdded',
  wireframe: 'WireframePageAdded',
  photo: 'PhotoPageAdded',
  model: 'ModelPageAdded',
};

// Telemetry for a wireframe page's device and frame look (docs/specs/007-editor/wireframe-pages.md).
const WIREFRAME_DEVICE_EVENT: Record<WireframeDeviceId, string> = {
  iphone: 'WireframeDeviceIphone',
  'iphone-duo': 'WireframeDeviceIphoneDuo',
  android: 'WireframeDeviceAndroid',
  ipad: 'WireframeDeviceIpad',
  'android-tablet': 'WireframeDeviceAndroidTablet',
  laptop: 'WireframeDeviceLaptop',
  desktop: 'WireframeDeviceDesktop',
  browser: 'WireframeDeviceBrowser',
  watch: 'WireframeDeviceWatch',
};
const WIREFRAME_FRAME_EVENT: Record<WireframeFrameLook, string> = {
  theme: 'WireframeFrameTheme',
  dark: 'WireframeFrameDark',
  light: 'WireframeFrameLight',
  outline: 'WireframeFrameOutline',
};

export function pageEdits({
  tabId,
  tab,
  current,
  elements,
  layers,
  commitTabs,
  onGoTo,
  onLayoutPlaced,
  mayEdit = () => true,
  toastInfo = () => {},
  currentPage = () => null,
}: {
  tabId: string;
  // The tab as it is now: what an edit will do (a duplicate's id, how many pages a split makes, whether Tidy Up moves
  // anything) is read from it before committing, never from inside the commit's updater, which React may run later.
  tab: Tab;
  current: readonly Page[];
  // The tab's elements now, to count a page's content.
  elements: Tab['elements'];
  // The tab's layers now, so a Tidy Up preview leaves a locked layer's elements alone as its
  // commit does.
  layers?: Tab['layers'];
  // After a layout lands: the selection is cleared, so none of the replaced elements stays selected.
  onLayoutPlaced: () => void;
  // Whether this person may still edit, asked at commit time: a panel closing because editing went
  // (a view role) must not write its last typed name.
  mayEdit?: () => boolean;
  commitTabs: (map: (ts: Tab[]) => Tab[]) => void;
  // The page the view should glide to: a new page (added or duplicated), or the page after a
  // deleted one (the one before, when the last goes).
  onGoTo: (pageId: string) => void;
  // What a page action says it did (Split Into Pages).
  toastInfo?: (message: string) => void;
  // The page someone is on, read when a page is added: a new page goes right after it (pages-mode.md "Adding a
  // page"). Null: after the last.
  currentPage?: () => string | null;
}): PageEdits {
  const { edits, base } = sharedPageEdits(MODEL, {
    tabId,
    tab,
    current,
    elements,
    layers,
    commitTabs,
    onGoTo,
    mayEdit,
  });
  const { edited, commitTab, takesEdits, page, refusedLocked, unitIndexOf } = base;
  // A change to the page list alone (content follows its page).
  const commitPages = (change: (pages: Page[]) => Page[] | null) =>
    commitTab((t) => {
      const next = change(pagesOf(t));
      return next ? withPages(t, next) : null;
    });
  const patchPage = (pageId: string, patch: (p: Page) => Page) =>
    commitPages((ps) => ps.map((p) => (p.id === pageId ? patch(p) : p)));
  const startBlank = (pageId: string) => {
    const target = page(pageId);
    if (!target || target.startedBlank === true || refusedLocked(pageId, 'start blank')) return;
    patchPage(pageId, (p) => ({ ...p, startedBlank: true }));
    debugLog('[page] started blank', { tabId, pageId });
  };
  // A new logo page is the 1024 artboard; a new wireframe page the last wireframe's device. Both on the plain paper.
  const choosePageKind = (pageId: string, kind: PageKind, device?: WireframeDeviceId) => {
    if (refusedLocked(pageId, 'kind')) return;
    track('Tab', 'Changed', KIND_CHOSEN_EVENT[kind]);
    if (kind === 'wireframe' && device) track('Tab', 'Changed', WIREFRAME_DEVICE_EVENT[device]);
    commitTab((t) => withPageKindChosen(t, pageId, kind, device));
    debugLog('[page] first page kind chosen', { tabId, pageId, kind });
  };
  const addPage = (kind: PageKind, chosen?: WireframeDeviceId) => {
    if (!takesEdits()) return;
    // One kind a tab (docs/specs/007-editor/pages-mode.md): pageAdded refuses any other kind too.
    if (kind !== tabPageKind(current)) {
      debugLog('[page] add refused: another kind', { tabId, kind, tabKind: tabPageKind(current) });
      return;
    }
    // A first wireframe page added without its own choice (Contents' Add Page) takes the device last
    // chosen in this browser; a later one the last wireframe page's (pageAdded).
    const device =
      chosen ??
      (kind === 'wireframe' && !current.some((p) => p.kind === 'wireframe')
        ? lastWireframeDevice()
        : undefined);
    track('Tab', 'Changed', KIND_ADDED_EVENT[kind]);
    if (kind === 'wireframe' && chosen) track('Tab', 'Changed', WIREFRAME_DEVICE_EVENT[chosen]);
    const id = nextPageId(current);
    const after = currentPage() ?? undefined;
    commitTab((t) => edited(t, pageAdded(t, kind, id, device, undefined, after)));
    onGoTo(id);
    debugLog('[page] page added', { tabId, count: current.length + 1 });
  };
  const setDevice = (pageId: string, patch: WireframeDevicePatch) => {
    if (refusedLocked(pageId, 'device')) return;
    const target = page(pageId);
    if (!target || target.kind !== 'wireframe') return;
    if (patch.frameLook && patch.frameLook !== (target.frameLook ?? 'theme'))
      track('Tab', 'Changed', WIREFRAME_FRAME_EVENT[patch.frameLook]);
    if (patch.systemBars !== undefined)
      track('UI', 'Toggled', patch.systemBars ? 'WireframeSystemBarsOn' : 'WireframeSystemBarsOff');
    if (patch.orientation && patch.orientation !== target.orientation)
      track('Tab', 'Changed', patch.orientation === 'landscape' ? 'PageLandscape' : 'PagePortrait');
    commitTab((t) => edited(t, pageDeviceSet(t, pageId, patch)));
    // A turned page is framed again in its new shape.
    if (patch.orientation) onGoTo(pageId);
    debugLog('[page] device set', { tabId, pageId, keys: Object.keys(patch) });
  };
  const addPageLike = (pageId: string, after = pageId) => {
    if (!takesEdits()) return;
    const source = page(pageId);
    if (!source) return;
    const kind = pageKindOf(source);
    track('Tab', 'Changed', 'PageAddedLikeLast');
    const id = nextPageId(current);
    // Right after the page whose + was pressed, or Contents' page here.
    commitTab((t) => edited(t, pageAddedLike(t, pageId, id, after)));
    onGoTo(id);
    debugLog('[page] page added like another', { tabId, from: pageId, kind });
  };
  const addPhotoPage = (after: string | null, size?: { width: number; height: number }) => {
    if (!takesEdits()) return null;
    const id = nextPageId(current);
    const at = after ? unitIndexOf(after) : -1;
    track('Tab', 'Changed', 'PhotoPageAdded');
    commitTab((t) => {
      const added = edited(t, pageAdded(t, 'photo', id, undefined, size));
      if (!added || at < 0) return added;
      // Right after the page it came from.
      return edited(added, pageMovedTo(added, id, at + 1)) ?? added;
    });
    onGoTo(id);
    return id;
  };
  const duplicatePage = (pageId: string) => {
    if (!takesEdits()) return;
    const target = page(pageId);
    if (!target) return;
    track('Tab', 'Changed', 'PageDuplicated');
    const id = nextPageId(current);
    const out = edited(tab, pageDuplicated(tab, pageId, id));
    if (out) commitTab((t) => (t === tab ? out : edited(t, pageDuplicated(t, pageId, id))));
    if (out) onGoTo(id);
    debugLog('[page] duplicated', { tabId, pageId });
  };
  // One page per cluster of the page's content, each cluster at its own size; the view goes to the
  // first. One tab edit.
  const splitPage = (pageId: string) => {
    if (!takesEdits() || refusedLocked(pageId, 'split')) return;
    // At the page limit a split has no room for a second page.
    if (current.length >= MAX_PAGES) {
      toastInfo(`A tab holds at most ${MAX_PAGES} pages: delete one to split this page.`);
      debugLog('[page] split refused: page limit', { tabId, pageId });
      return;
    }
    // Read from the tab as it is, as Duplicate reads its copy's id.
    const before = pagesOf(tab);
    const at = before.findIndex((p) => p.id === pageId);
    // The page as its toasts name it: its own name, or where it stands.
    const named = toastName(before[at]?.name) ?? (at < 0 ? 'This page' : `Page ${at + 1}`);
    const split = withPageSplit(tab, pageId);
    const made = split ? split.pages.length - before.length + 1 : 0;
    const first = split?.pages[at]?.id;
    // The split names its new pages afresh each time, so the one read is the one stored (unless the tab moved on).
    if (made > 0) commitTab((t) => (t === tab ? split : withPageSplit(t, pageId)));
    if (made === 0) {
      toastInfo(`${named} is one group: nothing to split.`);
      debugLog('[page] split: one group', { tabId, pageId });
      return;
    }
    track('Tab', 'Changed', 'PagesLaidOut');
    toastInfo(`Split ${named} into ${made} pages. Undo puts it back.`);
    if (first) onGoTo(first);
    debugLog('[page] page split', { tabId, pageId, pages: made });
  };

  // Laid out in the page's content box (the page less its margins), the page's own words and pictures carried into it
  // (docs/specs/007-editor/pages-mode.md "Content carries over"), one tab edit; and a hovered layout previewed on its
  // page exactly as that press lands it, through the one placing path (page-layout-place.ts, Work Tracker 1507).
  const { applyLayout, previewLayout } = pageLayoutEdits({
    tabId,
    tab,
    elements,
    commitTab,
    isLocked: edits.isLocked,
    refusedLocked,
    onLayoutPlaced,
  });
  const room = current.length < MAX_PAGES;
  return {
    ...edits,
    // Apply to All and the page format painter (docs/specs/007-editor/pages-mode.md
    // "Copying a background").
    ...backgroundCopyEdits({ tabId, current, commitTab, toastInfo, mayEdit }),
    addPage: room ? addPage : undefined,
    addPageLike: room ? addPageLike : undefined,
    // Edit as Photo adds a photo page, so only a photo tab offers it ("One kind a tab").
    addPhotoPage: room && tabPageKind(current) === 'photo' ? addPhotoPage : undefined,
    choosePageKind,
    setDevice,
    duplicatePage: room ? duplicatePage : undefined,
    // A model tab holds its one model ("One model a tab"), so its page has no Duplicate.
    canDuplicate: () => current.length + 1 <= MAX_PAGES && tabPageKind(current) !== 'model',
    splitPage,
    applyLayout,
    previewLayout,
    startBlank,
    bulk: bulkCreateEdits({ tabId, tab, commitTab, onGoTo, mayEdit }),
  };
}
