// The one frame's breakpoint (docs/specs/004-interface-design/site-editor.md "The canvas"): which of Desktop, Tablet and
// Phone the canvas draws, also the breakpoint edits write to. Remembered per person per site in this browser, so a site
// opens on the breakpoint it was left at; a phone opens on Phone whatever it remembers.
import type { Breakpoint } from '@livesite/design/site';
import { track } from '@/lib/telemetry';
import { setSiteEditor, siteEditorState } from './site-editor-store';

const KEY = (siteKey: string) => `livesite:frame:${siteKey}`;
const FRAMES: readonly Breakpoint[] = ['desktop', 'tablet', 'phone'];

export const FRAME_LABEL: Readonly<Record<Breakpoint, string>> = {
  desktop: 'Desktop',
  tablet: 'Tablet',
  phone: 'Phone',
};

/** The telemetry type of a switch to each breakpoint (site-editor-chrome.md "Telemetry"). */
const FRAME_EVENT: Readonly<Record<Breakpoint, string>> = {
  desktop: 'SiteFrameDesktop',
  tablet: 'SiteFrameTablet',
  phone: 'SiteFramePhone',
};

export function isBreakpoint(v: unknown): v is Breakpoint {
  return typeof v === 'string' && (FRAMES as readonly string[]).includes(v);
}

/** The breakpoint remembered for a site, or null when there is none (or no storage). */
export function readFrame(siteKey: string | null): Breakpoint | null {
  if (!siteKey || typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(KEY(siteKey));
    return isBreakpoint(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function writeFrame(siteKey: string | null, frame: Breakpoint): void {
  if (!siteKey || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(KEY(siteKey), frame);
  } catch {
    // Private browsing: the choice lasts the page load.
  }
}

/** Which site the remembered breakpoint is for; set by the site panels while a site is open. */
export const frameSiteKey: { current: string | null } = { current: null };

/** Show `frame` (and edit at it): the toolbar's switch, the Design panel's, the keys 1, 2 and 3 and the palette all
 *  come here. The canvas then keeps the selected section in view, or frames the page afresh (SiteCanvas). */
export function switchFrame(frame: Breakpoint): void {
  if (siteEditorState().breakpoint === frame) return;
  if (typeof performance !== 'undefined') performance.mark('livesite:switch-frame:start');
  setSiteEditor({ breakpoint: frame, editing: null, menu: null });
  writeFrame(frameSiteKey.current, frame);
  track('UI', 'Changed', FRAME_EVENT[frame]);
}
