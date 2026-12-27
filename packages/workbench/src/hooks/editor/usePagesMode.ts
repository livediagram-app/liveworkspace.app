'use client';

// Pages mode's pages as state (each paged editor's docs/specs/007-editor/pages-mode.md), shared by livedesign,
// livedocuments and liveknowledge: the active tab's pages laid out in their row, framing one in the view (at once on
// landing, gliding on request), the rest snap and the page you were last on, a page just added coming into view, the
// board put onto a page as the mode opens, and, where the editor stacks its pages, the card in front. Each editor's thin
// usePagesMode hands in what is its own as a kit (a module constant: how it measures the canvas and frames a page, its
// page model, its snap and last-page hooks, its stack) and adds its own fields (theme, page edits) to the view.
import {
  useEffect,
  useEffectEvent,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { debugLog } from '../../lib/debug-log';
import { pageInView } from '../../lib/page-contents';
import { glideViewport, type ViewPose } from '../../lib/viewport-glide';
import type { View } from '../../lib/viewport-store';
import { useStableCallbacks } from '../ui/useStableCallbacks';

/** A page as the row lays it out: its id and its place on the canvas. */
export type PagesModeRowPage = {
  id: string;
  rect: { x: number; y: number; width: number; height: number };
};

/** What shows of the canvas, as an editor measures it: its size, the top strip's inset and the side chrome's. */
export type PagesModeMeasure = {
  width: number;
  height: number;
  inset: number;
  sides: { left: number; right: number };
};

/** The tab fields the pages are read from. */
export type PagesModeTab = {
  id: string;
  locked?: boolean | undefined;
  pages?: unknown;
  pageOrientation?: unknown;
  pageArrangement?: unknown;
};

export type ViewportSource = {
  get: () => View;
  subscribe: (listener: () => void) => () => void;
};

/** What the rest snap is handed (each editor's usePageSnap). */
export type PagesModeSnapDeps<Page> = {
  on: boolean;
  pages: readonly Page[];
  viewport?: ViewportSource | undefined;
  measure: () => {
    screen: { width: number; height: number };
    band: { left: number; right: number; top: number; bottom: number };
  } | null;
  fitOf: (page: Page) => ViewPose;
  glideTo: (to: ViewPose, pageId?: string) => void;
  cancelGlide: () => void;
  suspended: () => boolean;
  writing: () => boolean;
  onRestPending: (pending: boolean) => void;
};

/** What the page you were last on is handed (each editor's useLastPage), and what it gives back. */
export type PagesModeLastPageDeps<Page> = {
  on: boolean;
  storeKey: string | undefined;
  pages: readonly Page[];
  canvasMainRef: RefObject<HTMLElement | null>;
  viewport?: ViewportSource | undefined;
};
export type PagesModeLastPage<Page> = {
  remembered: (pages: readonly Page[]) => Page | undefined;
  arm: () => void;
};

/** An editor that stacks its pages (a tab of flashcards or infographic pages, pages-mode.md "Stacked infographics"):
 *  the card in front, and the flip from one card to the next. */
export type PagesModeStackKit<
  Tab extends PagesModeTab,
  Page,
  Stage extends { pages: Page[] },
  Picture,
> = {
  stacksPages: (pages: Page[], arrangement: Tab['pageArrangement']) => boolean;
  cardInFrontOf: (
    pages: Page[],
    wanted: string | null,
    frontAt: number,
    arrangement: Tab['pageArrangement'],
  ) => string | null;
  cardStageOf: (pages: Page[], cardId: string | null) => Stage | null;
  pictureCard: (page: Page) => Picture | null;
  flipCard: (picture: Picture | null, to: Page, forward: boolean) => void;
};

/** What an editor hands the shared pages: a module constant, so its functions and hooks never change identity. */
export type PagesModeKit<
  Tab extends PagesModeTab,
  Stored,
  Page extends PagesModeRowPage,
  M extends PagesModeMeasure,
  Stage extends { pages: Page[] } = { pages: Page[] },
  Picture = unknown,
> = {
  pagesOf: (tab: Pick<Tab, 'pages' | 'pageOrientation'>) => Stored[];
  layOutPages: (pages: Stored[]) => Page[];
  // The page gone to is the page someone is on now (Select All's reach, the palette's page).
  setCurrentPage: (page: Page) => void;
  // What shows of the canvas; `settling`: the snap's measure as the view rests (pages-mode.md "Getting around").
  measure: (canvas: HTMLElement, settling: boolean) => M;
  // A page's frame (the first's when none): `read` frames an article page to be written on, around the caret `at` (a
  // canvas point) when it is known.
  frameFor: (
    m: M,
    page: Page | undefined,
    read: boolean,
    tab: Tab,
    at?: { x: number; y: number },
  ) => ViewPose;
  // The side chrome's insets, for the page in the middle of what shows beside it.
  sideInsets: (canvas: HTMLElement) => { left: number; right: number };
  // Given, a landing keeps framing its page as the chrome it keeps clear loads in (LANDING_SETTLE_MS): the measure's
  // key, which changes when the frame would.
  landingKey?: (m: M) => string;
  // Whether the view rests on a page here (not on a page read in its own scrolled column); always when absent.
  snapOn?: (viewport: ViewportSource | undefined) => boolean;
  // The caret is in text on the canvas, which a phone's keyboard pans into sight.
  writing: (canvas: HTMLElement | null) => boolean;
  usePageSnap: (deps: PagesModeSnapDeps<Page>) => void;
  useLastPage: (deps: PagesModeLastPageDeps<Page>) => PagesModeLastPage<Page>;
  lastPageKey: (itemId: string, tabId: string) => string;
  // Entering the mode with a board that does not fit its first page (pages-mode.md "Into pages").
  withContentOnAPage: (tab: Tab) => Tab | null;
  putOnAPageSaid: (tab: Tab) => string;
  trackPutOnAPage: () => void;
  stack?: PagesModeStackKit<Tab, Page, Stage, Picture>;
};

/** What the shared pages hand back, for the editor's view and its page edits. */
export type PagesModeCore<Stored, Page, Stage> = {
  // The stored pages, and the pages laid out in their row: each kept while the stored pages hold.
  current: Stored[];
  pages: Page[];
  focusPage: (pageId: string) => void;
  // Frames the page nearest the middle of what shows (Fit in Pages); its id, for an editor that takes it into focus.
  fitPageInView: () => string | undefined;
  readPage: (pageId: string, at?: { x: number; y: number }) => void;
  // The writing left: the page last zoomed in for writing seen whole again, unless the view has since been framed
  // elsewhere or zoomed by hand.
  leaveWriting: () => void;
  panFrom: () => (dx: number, dy: number) => void;
  framing: () => boolean;
  // A stacked tab's card in front, and its stage (null where the pages stand in a row).
  cardId: string | null;
  cardStage: Stage | null;
  // A page just added, duplicated or gone back to: framed once it is in the row.
  goToPage: (pageId: string) => void;
  // Edit rights now, read when an edit commits (a handler), never while rendering.
  mayEdit: () => boolean;
};

// How long a landing frame follows the chrome loading in around it, and how often it looks, ms.
export const LANDING_SETTLE_MS = 5000;
export const LANDING_CHECK_MS = 100;

export function usePagesMode<
  Tab extends PagesModeTab,
  Stored,
  Page extends PagesModeRowPage,
  M extends PagesModeMeasure,
  Stage extends { pages: Page[] },
  Picture,
>(
  kit: PagesModeKit<Tab, Stored, Page, M, Stage, Picture>,
  deps: {
    activeTab: Tab;
    canEdit: boolean;
    tabLoaded: boolean;
    commitTabs: (map: (ts: Tab[]) => Tab[]) => void;
    canvasMainRef: RefObject<HTMLElement | null>;
    setViewportZoom: (zoom: number) => void;
    setViewportOffset: (offset: { x: number; y: number }) => void;
    getViewport: () => ViewPose;
    toastInfo: (message: string) => void;
    frameFirstPageRef?: RefObject<(() => void) | null> | undefined;
    // The item's id (a design, a document, a knowledgebase), for the page you were last on.
    itemId?: string | undefined;
    viewport?: ViewportSource | undefined;
    snapSuspended?: (() => boolean) | undefined;
  },
): PagesModeCore<Stored, Page, Stage> {
  const { activeTab, canEdit, tabLoaded, commitTabs, canvasMainRef } = deps;
  const tabId = activeTab.id;
  const { usePageSnap, useLastPage, stack } = kit;

  // A page framed on request (its navigator, its label, a page just added, an article page taking the caret on a
  // phone) glides there; the frame on entering the mode lands at once. A glide under way gives way to the next, or to
  // a finger's pan.
  const glide = useRef<(() => void) | null>(null);
  // Whether the view is at rest on the tab (pages-mode.md "Getting around the pages"): landed, with no glide under
  // way and no rest's snap waiting. Marked on the canvas as `data-view-at-rest`, so a check of where the view is (an
  // end-to-end test) reads it once it has come to rest, never mid-glide or before a snap.
  const motion = useRef({ landed: false, gliding: false, snapping: false });
  // A landing still following the chrome as it loads (kit.landingKey), and its page; a frame asked for of another page
  // ends it. One of the same page (Contents docking as it loads framing the page beside it) is more chrome arriving,
  // so the landing keeps following: else the Toolbar strip, loading after both, was never kept clear of.
  const landing = useRef<(() => void) | null>(null);
  const landingPage = useRef<string | undefined>(undefined);
  // The page last zoomed in for writing and the zoom it took (`read`), until another frame replaces it: leaving the
  // writing frames that page whole again only while the view still holds that zoom.
  const written = useRef<{ page: Page; zoom: number } | null>(null);
  const markRest = () => {
    const m = motion.current;
    canvasMainRef.current?.toggleAttribute(
      'data-view-at-rest',
      m.landed && !m.gliding && !m.snapping,
    );
  };
  const stopGlide = () => {
    glide.current?.();
    glide.current = null;
    if (!motion.current.gliding) return;
    motion.current.gliding = false;
    markRest();
  };
  useEffect(
    () => () => {
      glide.current?.();
      landing.current?.();
    },
    [],
  );
  const measure = (settling = false) => {
    const canvas = canvasMainRef.current;
    return canvas ? kit.measure(canvas, settling) : null;
  };
  const frameFor = (m: M, page?: Page, read = false, at?: { x: number; y: number }) =>
    kit.frameFor(m, page, read, activeTab, at);
  // Where a glide under way is going, and to which page.
  const heading = useRef<{ to: ViewPose; pageId: string | undefined } | null>(null);
  const glideTo = (to: ViewPose, pageId?: string, from: ViewPose = deps.getViewport()) => {
    stopGlide();
    motion.current.gliding = true;
    heading.current = { to, pageId };
    markRest();
    glide.current = glideViewport(from, to, {
      zoom: deps.setViewportZoom,
      offset: deps.setViewportOffset,
      landed: () => {
        glide.current = null;
        motion.current.gliding = false;
        markRest();
      },
    });
  };

  // The pages laid out once per change to the stored pages, so everything drawn from them (the Map's picture, the
  // export preview) keeps its memo while the view pans and zooms.
  const storedPages = activeTab.pages;
  const legacyOrientation = activeTab.pageOrientation;
  const current = useMemo(
    () => kit.pagesOf({ pages: storedPages, pageOrientation: legacyOrientation }),
    [kit, storedPages, legacyOrientation],
  );
  const pages = useMemo(() => kit.layOutPages(current), [kit, current]);
  // The row as last laid out, for a landing still following the chrome (settleLanding).
  const pagesNow = useRef(pages);
  useInsertionEffect(() => {
    pagesNow.current = pages;
  });
  const arrangement = activeTab.pageArrangement;

  // A stacked tab shows one page at a time, the page in front: the one gone to on this tab, else the first.
  const [wantedCard, setWantedCard] = useState<{ tabId: string; id: string } | null>(null);
  // Where the card in front last stood, so a card taken away under it (an undo, a peer) hands the front to the card
  // before it.
  const [frontAt, setFrontAt] = useState(0);
  const wanted = wantedCard?.tabId === tabId ? wantedCard.id : null;
  const cardId = stack ? stack.cardInFrontOf(pages, wanted, frontAt, arrangement) : null;
  // The card standing in for one gone becomes the one asked for, and its place where the front stands (both set while
  // rendering, as React derives state from a change in its inputs), so the next render keeps it.
  if (wanted && cardId && cardId !== wanted) setWantedCard({ tabId, id: cardId });
  const cardAt = cardId ? pages.findIndex((p) => p.id === cardId) : -1;
  if (cardAt >= 0 && cardAt !== frontAt) setFrontAt(cardAt);
  const cardStage = useMemo(
    () => (stack ? stack.cardStageOf(pages, cardId) : null),
    [stack, pages, cardId],
  );

  // The page whose place holds the middle of the view (beside the docked Contents), read from the view itself.
  const pageIdInView = (canvas: HTMLElement) =>
    pageInView(
      pages,
      deps.getViewport(),
      { width: canvas.offsetWidth, height: canvas.offsetHeight },
      kit.sideInsets(canvas),
    );

  // A page put in or taken out before the page in view (a colleague's, or an article finding it needs another page)
  // moves that page along the row: the view goes with it, a glide on its way there too, so what is being read or
  // written never slides off the screen (pages-mode.md "Getting around the pages"). A page moved along the row by hand
  // is not followed, and a stack shows its card in front wherever it stands.
  const keepPageInView = useEffectEvent((before: readonly Page[]) => {
    const canvas = canvasMainRef.current;
    if (!canvas || cardStage) return;
    const had = new Set(before.map((p) => p.id));
    if (before.length === pages.length && pages.every((p) => had.has(p.id))) return;
    const view = deps.getViewport();
    const going = motion.current.gliding ? heading.current : null;
    const id =
      going?.pageId ??
      pageInView(
        before,
        view,
        { width: canvas.offsetWidth, height: canvas.offsetHeight },
        kit.sideInsets(canvas),
      );
    const was = before.find((p) => p.id === id)?.rect;
    const now = pages.find((p) => p.id === id)?.rect;
    if (!was || !now || (was.x === now.x && was.y === now.y)) return;
    const along = (o: ViewPose['offset']) => ({ x: o.x + was.x - now.x, y: o.y + was.y - now.y });
    const from = { zoom: view.zoom, offset: along(view.offset) };
    deps.setViewportOffset(from.offset);
    if (going) glideTo({ zoom: going.to.zoom, offset: along(going.to.offset) }, id, from);
    debugLog('[page] view kept on its page', { tabId, page: id });
  });
  const rowBefore = useRef({ tabId, pages });
  useLayoutEffect(() => {
    const before = rowBefore.current;
    rowBefore.current = { tabId, pages };
    if (before.tabId === tabId && before.pages !== pages) keepPageInView(before.pages);
  }, [tabId, pages]);

  // A tab that comes to stand as a stack however it does (Stack Pages, its undo or redo, a peer's switch) brings the
  // page in view to the front, so the view, still on that page's place in the row, never rests on an empty canvas; one
  // that goes back to the row is on the page that was in front (pages-mode.md "Stacked or side by side").
  const stackedNow = !!cardStage;
  const stackedBefore = useRef({ tabId, stacked: stackedNow });
  // What the change of how the tab stands does, read at its newest: the card to bring to the front, if any.
  const restacked = useEffectEvent((canvas: HTMLElement | null): string | null => {
    if (!stackedNow) {
      // Back in the row, the page that was in front is the page someone is on (the arrow keys go on from it).
      const front = pages[frontAt];
      if (front) kit.setCurrentPage(front);
      return null;
    }
    const here = canvas ? pageIdInView(canvas) : undefined;
    return here && here !== cardId && pages.some((p) => p.id === here) ? here : null;
  });
  useLayoutEffect(() => {
    const before = stackedBefore.current;
    stackedBefore.current = { tabId, stacked: stackedNow };
    if (before.tabId !== tabId || before.stacked === stackedNow) return;
    // Read from the view once the change has committed: the canvas and the view are outside React.
    const here = restacked(canvasMainRef.current);
    if (here) setWantedCard({ tabId, id: here });
  }, [stackedNow, tabId, canvasMainRef]);

  // The card that was in front, pictured as it went, flipped away once its successor is drawn.
  const flipFrom = useRef<{ picture: Picture | null; forward: boolean } | null>(null);
  const toCard = (page: Page, flips: boolean) => {
    if (!stack || page.id === cardId) return;
    const from = pages.findIndex((p) => p.id === cardId);
    flipFrom.current =
      flips && from >= 0
        ? {
            picture: stack.pictureCard(pages[from]!),
            forward: pages.findIndex((p) => p.id === page.id) > from,
          }
        : null;
    setWantedCard({ tabId, id: page.id });
  };
  const flipTo = cardStage?.pages[0];
  const flipToId = flipTo?.id;
  const flipDrawn = useEffectEvent(() => {
    const pending = flipFrom.current;
    flipFrom.current = null;
    if (pending && flipTo && stack) stack.flipCard(pending.picture, flipTo, pending.forward);
  });
  useLayoutEffect(() => {
    flipDrawn();
  }, [flipToId]);

  // `lands`: the frame on landing on the tab, which never flips a card.
  const frame = (
    page?: Page,
    read = false,
    glides = false,
    lands = false,
    at?: { x: number; y: number },
  ) => {
    if (lands || read || page?.id !== landingPage.current) landing.current?.();
    const m = measure();
    if (!m) return;
    // In a stack the page in front changes, by a flip, rather than the view gliding along the row.
    const flips = !!page && !!stack && stack.stacksPages(pages, arrangement);
    if (flips) toCard(page, !lands);
    const { zoom, offset } = frameFor(m, page, read, at);
    written.current = read && page ? { page, zoom } : null;
    stopGlide();
    if (glides && !flips) {
      glideTo({ zoom, offset }, page?.id);
    } else {
      deps.setViewportZoom(zoom);
      deps.setViewportOffset(offset);
    }
    debugLog('[page] framed', {
      tabId,
      page: page?.id ?? 'first',
      inset: m.inset,
      sides: m.sides,
      zoom,
      glides,
      ...(read ? { read, at } : {}),
    });
  };

  // The view rests on a page once a pan or a zoom lets go (pages-mode.md "Getting around the pages").
  usePageSnap({
    on: kit.snapOn ? kit.snapOn(deps.viewport) : true,
    pages,
    viewport: deps.viewport,
    measure: () => {
      const m = measure(true);
      if (!m) return null;
      return {
        screen: { width: m.width, height: m.height },
        band: {
          left: m.sides.left,
          right: m.width - m.sides.right,
          top: m.inset,
          bottom: m.height,
        },
      };
    },
    fitOf: (page) => {
      const m = measure(true);
      return m ? frameFor(m, page) : deps.getViewport();
    },
    glideTo: (to, pageId) => {
      // Let go toward another card of a stack: a flip to it, not a glide.
      const card = cardStage ? pages.find((p) => p.id === pageId) : undefined;
      if (card && card.id !== cardId) return frame(card);
      // A frame's glide under way (a page asked for, Contents framing the page beside it as it docks) is already
      // heading to a page: a rest snap timed from before it began gives way, or it would stop that glide short and
      // leave the page under the sidebar. The snap runs again once the glide lands and the view rests.
      if (motion.current.gliding) return;
      glideTo(to, pageId);
    },
    cancelGlide: stopGlide,
    suspended: deps.snapSuspended ?? (() => false),
    onRestPending: (pending) => {
      motion.current.snapping = pending;
      markRest();
    },
    writing: () => kit.writing(canvasMainRef.current),
  });
  // The page you were last on, remembered as the view rests (pages-mode.md "Back to the page you were on").
  const last = useLastPage({
    on: true,
    storeKey: deps.itemId ? kit.lastPageKey(deps.itemId, tabId) : undefined,
    pages,
    canvasMainRef,
    viewport: deps.viewport,
  });
  // Watches what the frame measures for LANDING_SETTLE_MS, every LANDING_CHECK_MS, framing the page again when it
  // changes; stops at the first press, wheel or key (the view is the person's now) and gives way to a frame's glide.
  const settleLanding = (page: Page | undefined, keyOf: (m: M) => string) => {
    const keyNow = () => {
      const m = measure();
      return { m, key: m ? keyOf(m) : '' };
    };
    let seen = keyNow().key;
    const started = performance.now();
    const check = () => {
      if (performance.now() - started > LANDING_SETTLE_MS) return stop();
      if (motion.current.gliding) return;
      const { m, key } = keyNow();
      if (!m || key === seen) return;
      seen = key;
      // The page as it is now, not as it was when the landing began: content set after the landing (a template's
      // sample) can resize it, and framing its old size would undo the frame that followed it.
      const now = page ? (pagesNow.current.find((p) => p.id === page.id) ?? page) : page;
      const { zoom, offset } = frameFor(m, now);
      deps.setViewportZoom(zoom);
      deps.setViewportOffset(offset);
      debugLog('[page] landing framed again', { tabId, inset: m.inset, sides: m.sides });
    };
    const timer = setInterval(check, LANDING_CHECK_MS);
    const events = ['pointerdown', 'wheel', 'keydown'] as const;
    function stop() {
      clearInterval(timer);
      for (const e of events) window.removeEventListener(e, stop, true);
      // Only ever the landing under way: a frame stops the one before before a landing starts the next.
      landing.current = null;
    }
    for (const e of events) window.addEventListener(e, stop, true);
    return stop;
  };
  // The landing frame: the page you were last on, else the first.
  const frameLanding = () => {
    const row = kit.layOutPages(kit.pagesOf(activeTab));
    const page = last.remembered(row) ?? row[0];
    frame(page, false, false, true);
    last.arm();
    motion.current.landed = true;
    markRest();
    // The chrome a frame keeps clear loads after the landing frame, so the page is framed again as each arrives,
    // until a hand or key moves the view, another frame is asked for or the chrome has had its time.
    if (kit.landingKey) {
      landing.current = settleLanding(page, kit.landingKey);
      landingPage.current = page?.id;
    }
  };
  // Centred on the page after the tab's own first fit (a frame later), so the page wins.
  const centre = useEffectEvent(frameLanding);
  // Entering the mode with a board that does not fit its first page puts it onto a page made around it, where it is
  // (pages-mode.md "Into pages"): no element moves, resizes or scales. One edit, so one undo takes the page away, said
  // in a toast.
  const putOnAPage = useEffectEvent(() => {
    if (!canEdit || activeTab.locked === true) return;
    if (!kit.withContentOnAPage(activeTab)) return;
    commitTabs((ts) => ts.map((t) => (t.id === tabId ? (kit.withContentOnAPage(t) ?? t) : t)));
    deps.toastInfo(kit.putOnAPageSaid(activeTab));
    kit.trackPutOnAPage();
    debugLog('[page] content put onto a page', { tabId });
  });
  // The tab's own fit on landing (and a fit asked for with new content) frames that page too, so whichever lands last,
  // the view ends on the page rather than the whole row.
  const { frameFirstPageRef } = deps;
  useInsertionEffect(() => {
    if (frameFirstPageRef) frameFirstPageRef.current = frameLanding;
  });
  useEffect(() => {
    if (!tabLoaded) return;
    const raf = requestAnimationFrame(() => centre());
    return () => cancelAnimationFrame(raf);
  }, [tabLoaded, tabId]);
  // Its own effect so an editor role that resolves after the tab has loaded still gets the page.
  useEffect(() => {
    if (tabLoaded && canEdit) putOnAPage();
  }, [tabLoaded, tabId, canEdit]);

  // A page just added or duplicated, or the one before a deleted page: framed once it is in the row (a frame later,
  // as its sheet mounts or the row closes up).
  const [goTo, setGoTo] = useState<string | null>(null);
  // The go-to now, read by `framing` between renders.
  const goingTo = useRef<string | null>(null);
  // Run only while the page is in the row: the frame's wait is called off as soon as it is not.
  const goToLanded = useEffectEvent(() => {
    goingTo.current = null;
    setGoTo(null);
    frame(
      pages.find((p) => p.id === goTo),
      false,
      true,
    );
  });
  const landed = goTo !== null && pages.some((p) => p.id === goTo);
  useEffect(() => {
    if (!landed) return;
    const raf = requestAnimationFrame(() => goToLanded());
    return () => cancelAnimationFrame(raf);
  }, [landed]);

  const handlers = useStableCallbacks({
    goToPage: (id: string) => {
      goingTo.current = id;
      setGoTo(id);
    },
    // Edit rights now, for a commit made as the panel closes.
    mayEdit: () => canEdit && activeTab.locked !== true,
    framing: () => goingTo.current !== null || motion.current.gliding,
  });

  return {
    current,
    pages,
    focusPage: (pageId) => {
      const page = pages.find((p) => p.id === pageId);
      if (page) kit.setCurrentPage(page);
      // Asked for while a landing still follows the chrome loading in: no press, wheel or key has ended it, so the
      // chrome made this frame (Contents docking beside the page). It keeps following, from this page, or a strip
      // loading after Contents docked (a Participant's) leaves the page's title under it.
      const following = landing.current !== null;
      frame(page, false, true);
      if (following && kit.landingKey) landing.current = settleLanding(page, kit.landingKey);
    },
    fitPageInView: () => {
      const canvas = canvasMainRef.current;
      if (!canvas) return undefined;
      const id = pageIdInView(canvas);
      frame(
        pages.find((p) => p.id === id),
        false,
        true,
      );
      return id;
    },
    readPage: (pageId, at) =>
      frame(
        pages.find((p) => p.id === pageId),
        true,
        true,
        false,
        at,
      ),
    leaveWriting: () => {
      const was = written.current;
      written.current = null;
      if (!was || Math.abs(deps.getViewport().zoom - was.zoom) > was.zoom * 0.02) return;
      const page = pages.find((p) => p.id === was.page.id);
      if (page) frame(page, false, true);
    },
    panFrom: () => {
      stopGlide();
      const from = deps.getViewport();
      return (dx, dy) =>
        deps.setViewportOffset({
          x: from.offset.x + dx / from.zoom,
          y: from.offset.y + dy / from.zoom,
        });
    },
    framing: handlers.framing,
    cardId,
    cardStage,
    goToPage: handlers.goToPage,
    mayEdit: handlers.mayEdit,
  };
}
