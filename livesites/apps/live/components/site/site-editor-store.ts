// The site editor's own state (docs/specs/004-interface-design/site-editor.md): what is selected, which breakpoint an
// edit writes to, which panel is open and where a new section goes. Local to this browser and this tab, never saved;
// the site itself lives on the tab (docs/specs/030-site/site-model.md). One small store, so the canvas frames, the
// toolbar and the panels read it without passing it down, and a hover redraws only what reads it.
import { useSyncExternalStore } from 'react';
import type { Breakpoint, MediaMode, Site } from '@livesites/design/site';
import type { ShuffleKeep } from '@livesites/design/site';
import { DEFAULT_FRAME, type FrameDevice } from './devices';
import { typing } from './site-keys';

// `style`: the Style popover (a bottom sheet on a phone), never open with the right panel (setSiteEditor); `pages`: a
// phone's site map sheet (a desktop has the sidebar always); `design`: a phone's settings sheet (a desktop shows Design
// whenever something is selected). Sections are added from the category bar, which has no panel.
export type SitePanel = 'pages' | 'style' | 'design' | 'remix' | 'connect' | null;

/** The part of the look Style shows past its home (theme-studio.md "Fine Tune"). */
export type StyleView = 'type' | 'colours' | 'dark' | 'shape' | 'transition';

/** A category bar flyout asked for from outside the bar (an Add Section line's menu, the command palette): the
 *  category's id, opened as from the keyboard when `keyboard`. `n` makes each ask new. */
export type BarRequest = { id: string; keyboard: boolean; n: number };

export type SiteSelection = {
  sectionId: string;
  /** A node inside the section; absent, the section itself. */
  nodeId?: string;
};

/** What stands beside the left sidebar: the page on the canvas, or the site's Dashboard
 *  (docs/specs/040-publishing/site-dashboard.md "The switch"). */
export type SiteView = 'pages' | 'dashboard';

export type SiteEditorState = {
  view: SiteView;
  selection: SiteSelection | null;
  /** The frame the canvas draws and the breakpoint edits write to (one setting): Desktop the base, Tablet and Phone
   *  overrides. */
  breakpoint: Breakpoint;
  /** The device the frame is drawn on (device-preview.md); `breakpoint` is the one its width falls in, set with it
   *  (switchFrame, setFrame). */
  frame: FrameDevice;
  panel: SitePanel;
  /** Style's Fine Tune part, or null for its home. */
  styleView: StyleView | null;
  /** Style's Presets shuffled: the seed its tiles were rolled from, or null for the named presets. Not saved. */
  stylePicks: number | null;
  /** The Pages sidebar folded to its rail, remembered in this browser; null until the person chooses, when the window
   *  decides (a rail under 1200 px). */
  pagesCollapsed: boolean | null;
  /** Add Page's name field is open: at the top level (parentId null) or inside a page. */
  // `title`: the words typed so far, when Add Page comes back after a guest's Sign In screen (site-ai.md "A guest").
  addingPage: { parentId: string | null; title?: string } | null;
  /** The page the Pages panel and a new section aim at. */
  pageId: string | null;
  /** Where the category bar's next section goes (an Add Section line's place): a page and an index among its
   *  sections. */
  insertAt: { pageId: string; index: number } | null;
  /** The node whose words are being typed into on a frame. */
  editing: { sectionId: string; nodeId: string } | null;
  /** The site before the last theme change, drawn while Compare is held. */
  compare: Site | null;
  keep: ShuffleKeep;
  /** The section Connect Content links (panel `connect`). */
  connectFor: string | null;
  /** The picture Add a Video or Add an Embed is open for (media/MediaDialogs.tsx); `choosing` starts on the person's
   *  own files. */
  mediaFor: { sectionId: string; nodeId: string; mode: MediaMode; choosing?: boolean } | null;
  /** Which palette the frames draw while the theme has Dark Mode for Visitors: the preview's Light and Dark switch.
   *  It changes nothing on the site. */
  scheme: 'light' | 'dark';
  /** The section whose comment thread is open, the page it is open on and the frame it opened beside
   *  (docs/specs/030-site/section-comments.md "On the canvas"). */
  thread: SiteThreadOpen | null;
  /** Comment mode: the next press on a section opens its thread. */
  commenting: boolean;
  /** The section menu a right-click or a long press opened, at a screen point. */
  menu: { sectionId: string; pageId: string; frame: Breakpoint; x: number; y: number } | null;
  /** A flyout for the category bar to open. */
  barRequest: BarRequest | null;
  /** The Add Section line's menu of kinds, open at a screen point (its pill's foot). */
  addMenu: { x: number; y: number } | null;
  /** The open site's first Fit has placed its frame (site-editor.md "Fit"): until then the frame is drawn unseen, so
   *  it never shows at the canvas's origin, or on another device, for a moment before the Fit moves it. */
  placed: boolean;
};

export type SiteThreadOpen = { sectionId: string; pageId: string; frame: Breakpoint };

// Renamed when Layout stopped being kept by default, so a browser's old saved chips (Layout kept) start afresh.
const KEEP_KEY = 'livesites:shuffle-keep-2';
const PAGES_KEY = 'livesites:pages-sidebar';

/** Whether this browser keeps the Pages sidebar as the rail; null when the person never chose (the window decides). */
export function readPagesCollapsed(): boolean | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PAGES_KEY);
    return raw === 'rail' ? true : raw === 'sidebar' ? false : null;
  } catch {
    return null;
  }
}

function readKeep(): ShuffleKeep {
  const fallback: ShuffleKeep = { type: false, colours: false, shape: false, layout: false };
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = JSON.parse(localStorage.getItem(KEEP_KEY) ?? 'null') as Partial<ShuffleKeep> | null;
    if (!raw || typeof raw !== 'object') return fallback;
    return {
      type: raw.type === true,
      colours: raw.colours === true,
      shape: raw.shape === true,
      layout: raw.layout === true,
    };
  } catch {
    return fallback;
  }
}

const initial = (): SiteEditorState => ({
  view: 'pages',
  selection: null,
  breakpoint: 'desktop',
  frame: DEFAULT_FRAME,
  panel: null,
  styleView: null,
  stylePicks: null,
  pagesCollapsed: readPagesCollapsed(),
  addingPage: null,
  pageId: null,
  insertAt: null,
  editing: null,
  compare: null,
  keep: readKeep(),
  connectFor: null,
  mediaFor: null,
  scheme: 'light',
  thread: null,
  commenting: false,
  menu: null,
  barRequest: null,
  addMenu: null,
  placed: false,
});

let state: SiteEditorState = initial();
const listeners = new Set<() => void>();

export function siteEditorState(): SiteEditorState {
  return state;
}

/** Leaves the field or the page's words being typed into, wherever they are (the frame's words are in its shadow
 *  root), so the edit is committed as a press elsewhere commits it. A button keeps the focus. */
function leaveField(): void {
  if (typeof document === 'undefined') return;
  let el = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  if (el instanceof HTMLElement && typing(el)) el.blur();
}

/** What closes the right panel, as its own close does: nothing selected, no section being connected. */
const RIGHT_PANEL_CLOSED = { selection: null, editing: null, connectFor: null } as const;

/** What the dashboard puts away as it opens: nothing is selected, aimed at or open on the page behind it. */
const PAGE_PUT_AWAY = {
  ...RIGHT_PANEL_CLOSED,
  panel: null,
  styleView: null,
  insertAt: null,
  addingPage: null,
  thread: null,
  commenting: false,
  menu: null,
  barRequest: null,
  addMenu: null,
} as const;

/** Whether a change is about a page, so the page must be what shows: one to open, something on it to select, a part to
 *  add. */
const asksForPage = (p: Partial<SiteEditorState>) =>
  !!(p.pageId || p.selection || p.addingPage || p.insertAt || p.barRequest || p.thread || p.panel);

export function setSiteEditor(patch: Partial<SiteEditorState>): void {
  if (patch.view === 'dashboard' && state.view !== 'dashboard') {
    leaveField();
    patch = { ...PAGE_PUT_AWAY, ...patch };
  } else if (state.view === 'dashboard' && !('view' in patch) && asksForPage(patch))
    patch = { ...patch, view: 'pages' };
  // Opening Style, by any way, closes the right panel (site-editor.md "Style", Opening). The edit being typed is
  // committed first, while its field and what it edits are still there.
  if (patch.panel === 'style' && state.panel !== 'style') {
    leaveField();
    patch = { ...patch, ...RIGHT_PANEL_CLOSED };
  }
  let changed = false;
  for (const [k, v] of Object.entries(patch)) {
    if (state[k as keyof SiteEditorState] !== v) changed = true;
  }
  if (!changed) return;
  // Picking something on the page while Style is open shows its Design panel: the selection takes the right panel
  // over (Thomas, 2026-12-28: "that should take precedence if I click an element while style bar is open").
  const takesPanel =
    patch.selection != null &&
    patch.selection !== state.selection &&
    !('panel' in patch) &&
    state.panel === 'style';
  state = { ...state, ...patch, ...(takesPanel ? { panel: null, styleView: null } : {}) };
  if (typeof patch.pagesCollapsed === 'boolean' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(PAGES_KEY, patch.pagesCollapsed ? 'rail' : 'sidebar');
    } catch {
      // Private browsing: the sidebar's state lasts the page load.
    }
  }
  if (patch.keep && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(KEEP_KEY, JSON.stringify(patch.keep));
    } catch {
      // Private browsing: the chips last the page load.
    }
  }
  for (const l of listeners) l();
}

/** Back to nothing selected and no panel aimed: a tab switch, a new site. */
export function resetSiteEditor(): void {
  setSiteEditor({
    view: 'pages',
    selection: null,
    insertAt: null,
    editing: null,
    compare: null,
    pageId: null,
    thread: null,
    commenting: false,
    menu: null,
    addingPage: null,
    styleView: null,
    barRequest: null,
    addMenu: null,
  });
}

/** Asks the category bar to open a category's flyout (docs/specs/004-interface-design/site-editor.md "The category
 *  bar"). */
export function requestBarFlyout(id: string, keyboard = false): void {
  setSiteEditor({ barRequest: { id, keyboard, n: (state.barRequest?.n ?? 0) + 1 } });
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** One slice of the store; the component redraws only when that slice changes. */
export function useSiteEditor<T>(pick: (s: SiteEditorState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => pick(state),
    () => pick(state),
  );
}

/** Test seam. */
export function resetSiteEditorForTests(): void {
  state = initial();
  for (const l of listeners) l();
}
