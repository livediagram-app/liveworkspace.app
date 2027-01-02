'use client';

// What a file's view asks of the viewer around it (liveworkspace/docs/specs/006-media/blueprints/file-viewer.md "A view and
// its frame"). The bars stay mounted from file to file; a view puts its own tools in them through the slots, says how the
// file is getting on, and lends the viewer its keys and its layers while it is shown.

import { createContext, useContext, useEffect, useLayoutEffect, useRef } from 'react';
import type { FilesClient } from '@liveworkspace/files/client';
import type { Failure } from './failure';
import type { ViewerLayout } from './layout';

export type FileState = 'opening' | 'ready' | Failure;

/** What is only known once the file is open, for Details. */
export type OpenedFacts = { pages?: number; lines?: string };

/** A key's own handler: true for one it took. */
export type KeyHandler = (e: KeyboardEvent) => boolean;

export type Frame = {
  client: FilesClient;
  layout: ViewerLayout;
  /** Where a view's tools go in the top bar, and where its buttons go in the phone's bar; where a rail stands. */
  tools: HTMLElement | null;
  lead: HTMLElement | null;
  rail: HTMLElement | null;
  /** Where a sheet rises, over every bar; and what puts the rest out of reach while one is open. */
  sheets: HTMLElement | null;
  cover: () => () => void;
  report: (id: string, state: FileState, facts?: OpenedFacts) => void;
  onKeys: (handler: KeyHandler) => () => void;
  /** A view's Find, for Control+F. */
  onFind: (open: () => void) => () => void;
  /** Opens a layer Escape closes before the viewer; the answer takes it away. */
  openLayer: (close: () => void) => () => void;
  /** Says something to a screen reader. */
  say: (words: string) => void;
  download: () => void;
  move: (dir: 1 | -1) => void;
  close: () => void;
};

export const FrameContext = createContext<Frame | null>(null);

export function useFrame(): Frame {
  const frame = useContext(FrameContext);
  if (!frame) throw new Error('a file view stands in the file viewer');
  return frame;
}

/** The latest `value`, read by a listener bound once. */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

/** While `open`, Escape closes this before anything opened earlier. */
export function useLayer(open: boolean, close: () => void): void {
  const { openLayer } = useFrame();
  const latest = useLatest(close);
  useEffect(() => {
    if (!open) return;
    return openLayer(() => latest.current());
  }, [open, openLayer, latest]);
}

/** The keys of the view shown, asked before the viewer's own. */
export function useFrameKeys(handler: KeyHandler): void {
  const { onKeys } = useFrame();
  const latest = useLatest(handler);
  useEffect(() => onKeys((e) => latest.current(e)), [onKeys, latest]);
}

/** What Control+F opens while this view is shown. */
export function useFrameFind(open: () => void): void {
  const { onFind } = useFrame();
  const latest = useLatest(open);
  useEffect(() => onFind(() => latest.current()), [onFind, latest]);
}
