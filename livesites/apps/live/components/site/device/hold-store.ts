// The measures the device's hold needs that the view doesn't have (device-hold.ts): how far down the top chrome
// reaches, kept by the last Fit so a tray that comes or goes never moves a held body; the page's height; and the
// canvas's size, so what reads the hold on every step of a scroll asks the browser for no layout.
import { useSyncExternalStore } from 'react';
import { isMobileViewportSync } from '@liveworkspace/workbench/lib/responsive';
import { siteEditorState } from '../site-editor-store';
import { shownBody, type ShownBody } from './shown-body';

export type Hold = {
  clearance: number;
  pageHeight: number;
  canvas: { width: number; height: number };
};

const START: Hold = { clearance: 88, pageHeight: 0, canvas: { width: 0, height: 0 } };
let hold = START;
const listeners = new Set<() => void>();

export const holdState = (): Hold => hold;

export function setHold(patch: Partial<Hold>): void {
  const next = { ...hold, ...patch };
  if (
    next.clearance === hold.clearance &&
    next.pageHeight === hold.pageHeight &&
    next.canvas.width === hold.canvas.width &&
    next.canvas.height === hold.canvas.height
  )
    return;
  hold = next;
  for (const tell of listeners) tell();
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useHold = (): Hold => useSyncExternalStore(subscribe, holdState, () => START);

/** The body the canvas holds now: null for Custom, and on a phone's own editor, whose ring moves with the page. */
export const heldBody = (): ShownBody | null =>
  isMobileViewportSync() ? null : shownBody(siteEditorState().frame);
