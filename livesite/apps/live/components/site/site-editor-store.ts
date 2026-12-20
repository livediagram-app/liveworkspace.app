// The site editor's own state (docs/specs/004-interface-design/site-editor.md): what is selected, which breakpoint an
// edit writes to, which panel is open and where a new section goes. Local to this browser and this tab, never saved;
// the site itself lives on the tab (docs/specs/030-site/site-model.md). One small store, so the canvas frames, the
// toolbar and the panels read it without passing it down, and a hover redraws only what reads it.
import { useSyncExternalStore } from 'react';
import type { Breakpoint, Site } from '@livesite/design/site';
import type { ShuffleKeep } from '@livesite/design/site';

export type SitePanel = 'pages' | 'theme' | 'design' | 'remix' | 'connect' | null;

/** A part of Theme Studio the Theme flyout's Fine-Tune opens it at (docs/specs/030-site/theme-studio.md). */
export type ThemePart = 'type' | 'palette' | 'shape' | 'motion';

/** A category bar flyout asked for from outside the bar (an Add Section line's menu, the command palette): the
 *  category's id, opened as from the keyboard when `keyboard`. `n` makes each ask new. */
export type BarRequest = { id: string; keyboard: boolean; n: number };

export type SiteSelection = {
  sectionId: string;
  /** A node inside the section; absent, the section itself. */
  nodeId?: string;
};

export type SiteEditorState = {
  selection: SiteSelection | null;
  /** The breakpoint edits write to: Desktop the base, Tablet and Phone overrides. */
  breakpoint: Breakpoint;
  /** Whether the canvas draws the Tablet frame. */
  tablet: boolean;
  panel: SitePanel;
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
  /** The part Theme Studio scrolls to as it opens, then null. */
  themePart: ThemePart | null;
  /** A flyout for the category bar to open. */
  barRequest: BarRequest | null;
  /** The Add Section line's menu of kinds, open at a screen point (its pill's foot). */
  addMenu: { x: number; y: number } | null;
};

export type SiteThreadOpen = { sectionId: string; pageId: string; frame: Breakpoint };

const KEEP_KEY = 'livesite:shuffle-keep';

function readKeep(): ShuffleKeep {
  const fallback: ShuffleKeep = { type: false, colours: false, shape: false, layout: true };
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = JSON.parse(localStorage.getItem(KEEP_KEY) ?? 'null') as Partial<ShuffleKeep> | null;
    if (!raw || typeof raw !== 'object') return fallback;
    return {
      type: raw.type === true,
      colours: raw.colours === true,
      shape: raw.shape === true,
      layout: raw.layout !== false,
    };
  } catch {
    return fallback;
  }
}

const initial = (): SiteEditorState => ({
  selection: null,
  breakpoint: 'desktop',
  tablet: true,
  panel: null,
  pageId: null,
  insertAt: null,
  editing: null,
  compare: null,
  keep: readKeep(),
  connectFor: null,
  scheme: 'light',
  thread: null,
  commenting: false,
  menu: null,
  themePart: null,
  barRequest: null,
  addMenu: null,
});

let state: SiteEditorState = initial();
const listeners = new Set<() => void>();

export function siteEditorState(): SiteEditorState {
  return state;
}

export function setSiteEditor(patch: Partial<SiteEditorState>): void {
  let changed = false;
  for (const [k, v] of Object.entries(patch)) {
    if (state[k as keyof SiteEditorState] !== v) changed = true;
  }
  if (!changed) return;
  state = { ...state, ...patch };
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
    selection: null,
    insertAt: null,
    editing: null,
    compare: null,
    pageId: null,
    thread: null,
    commenting: false,
    menu: null,
    themePart: null,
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
