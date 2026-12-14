// What the background asks of the page overlay (the command bar and Capture, src/content/overlay): one message
// shape both sides read.
export type OverlayCommand =
  | { overlay: 'command'; query?: string }
  | { overlay: 'capture'; whole?: boolean }
  | { overlay: 'clip'; text: string }
  | { overlay: 'ask'; text?: string };

export const isOverlayCommand = (m: unknown): m is OverlayCommand =>
  typeof m === 'object' && m !== null && typeof (m as OverlayCommand).overlay === 'string';

export const OVERLAY_SCRIPT = 'content/overlay.js';
export const LINKS_SCRIPT = 'content/links.js';
export const LINKS_SCRIPT_ID = 'liveworkspace-links';
