// The one frame's device and breakpoint (docs/specs/004-interface-design/device-preview.md): which device the canvas
// draws the page on, and so which of Desktop, Tablet and Phone edits write to (the one its width falls in).
// Remembered per person per site in this browser, so a site opens on the device it was left at; a phone opens on
// iPhone 17 unless it remembers a phone.
import type { Breakpoint } from '@livesites/design/site';
import { track } from '@/lib/telemetry';
import { setSiteEditor, siteEditorState } from './site-editor-store';
import {
  CUSTOM_DEVICE,
  DEFAULT_DEVICE,
  DEFAULT_FRAME,
  defaultFrameFor,
  frameBreakpoint,
  parseFrame,
  type FrameDevice,
} from './devices';

/** Where a site's frame is kept in this browser; the Preview reads it too. */
export const frameKey = (siteKey: string) => `livesites:frame:${siteKey}`;

export const FRAME_LABEL: Readonly<Record<Breakpoint, string>> = {
  desktop: 'Desktop',
  tablet: 'Tablet',
  phone: 'Phone',
};

/** The key that shows each breakpoint's default device. */
export const FRAME_KEY: Readonly<Record<Breakpoint, string>> = {
  desktop: '1',
  tablet: '2',
  phone: '3',
};

/** The telemetry type of a change to each breakpoint (site-editor-chrome.md "Telemetry"). */
const FRAME_EVENT: Readonly<Record<Breakpoint, string>> = {
  desktop: 'SiteFrameDesktop',
  tablet: 'SiteFrameTablet',
  phone: 'SiteFramePhone',
};

/** The frame remembered for a site, or null when there is none (or no storage). */
export function readFrame(siteKey: string | null): FrameDevice | null {
  if (!siteKey || typeof localStorage === 'undefined') return null;
  try {
    return parseFrame(localStorage.getItem(frameKey(siteKey)));
  } catch {
    return null;
  }
}

export function writeFrame(siteKey: string | null, frame: FrameDevice): void {
  if (!siteKey || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(frameKey(siteKey), JSON.stringify(frame));
  } catch {
    // Private browsing: the choice lasts the page load.
  }
}

/** Which site the remembered frame is for; set by the site panels while a site is open. */
export const frameSiteKey: { current: string | null } = { current: null };

/** The frame a site opens on: what it remembers, else Desktop; a phone on iPhone 17 unless it remembers a phone. */
export const openingFrame = (siteKey: string | null, phone: boolean): FrameDevice =>
  openOn(readFrame(siteKey), phone);

/** The frame to open on, given the one remembered (null when there is none). */
export function openOn(kept: FrameDevice | null, phone: boolean): FrameDevice {
  if (phone)
    return kept && frameBreakpoint(kept) === 'phone'
      ? kept
      : { ...(kept ?? DEFAULT_FRAME), device: DEFAULT_DEVICE.phone, landscape: false };
  return kept ?? DEFAULT_FRAME;
}

/** Show the page on `next` (and edit at the breakpoint its width falls in): the selector comes here. The canvas then
 *  keeps the selected section in view, or frames the page afresh (SiteCanvas). */
export function setFrame(next: FrameDevice): void {
  const was = siteEditorState();
  const bp = frameBreakpoint(next);
  const same =
    was.frame.device === next.device &&
    was.frame.landscape === next.landscape &&
    was.frame.custom.width === next.custom.width &&
    was.frame.custom.height === next.custom.height;
  if (same) return;
  if (typeof performance !== 'undefined') performance.mark('livesites:switch-frame:start');
  setSiteEditor({
    frame: next,
    breakpoint: bp,
    ...(bp === was.breakpoint ? {} : { editing: null, menu: null }),
  });
  writeFrame(frameSiteKey.current, next);
  if (bp !== was.breakpoint) track('UI', 'Changed', FRAME_EVENT[bp]);
  else if (next.device !== was.frame.device)
    track('UI', 'Changed', next.device === CUSTOM_DEVICE ? 'SiteDeviceCustom' : 'SiteDevice');
  if (next.landscape !== was.frame.landscape)
    track('UI', 'Changed', next.landscape ? 'SiteDeviceLandscape' : 'SiteDevicePortrait');
}

/** Show `bp`'s default device: the keys 1, 2 and 3 and the command palette. A device already in `bp` stays. */
export function switchFrame(bp: Breakpoint): void {
  const was = siteEditorState();
  if (was.breakpoint === bp) return;
  setFrame(defaultFrameFor(bp, was.frame));
}
