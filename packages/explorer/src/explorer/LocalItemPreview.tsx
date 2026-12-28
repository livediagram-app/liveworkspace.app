'use client';

// An Offline item's picture (liveworkspace/docs/specs/004-index/one-explorer.md "Offline previews"): the drawing its
// app keeps in this browser's preview store (this-browser-previews.ts), else Offline's picture (LocalPreview). Every
// Offline picture in the Explorer goes through here: Home's cards and rows, Offline's rows, the panel's, the Trash and
// Archived groups.
//
// Never in the list's way: the store is read only once the box is near the screen, Offline's picture shows until the
// read answers, and the answer is kept page-wide (PREVIEW_CACHE_MAX, least recently used out), so a remount paints at
// once. A host that can draw (`drawPreview`, the editor's panel) is asked for a missing or stale drawing on an idle
// moment, one at a time across the page; its answer is kept for every Explorer on the origin.

import { memo, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import type { App } from '@liveworkspace/index-client';
import type { ThisBrowserItem } from '../this-browser';
import {
  putThisBrowserPreview,
  readThisBrowserPreview,
  subscribeThisBrowserPreviews,
  type ThisBrowserDrawing,
  type ThisBrowserPreview,
} from '../this-browser-previews';
import { siteOf } from '../words';
import { useExplorer } from './context';
import { useLocalApp } from './local-item';
import { useHostExtras } from './host';
import { LocalPreview } from './LocalPreview';

export const PREVIEW_CACHE_MAX = 120;
const ROOT_MARGIN = '200px';

// What the page knows of one item: the version its drawing was made at and the drawing as image addresses (null when
// the app drew it and found nothing to show), or that none is kept.
type Entry = { version: number; light: string | null; dark: string | null } | 'none';

const cache = new Map<string, Entry>();
const listeners = new Set<() => void>();
const keyOf = (app: App, id: string) => `${app}:${id}`;

const toUrl = (svg: string): string =>
  typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
    ? URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

function release(entry: Entry | undefined): void {
  if (!entry || entry === 'none' || typeof URL?.revokeObjectURL !== 'function') return;
  for (const src of [entry.light, entry.dark])
    if (src?.startsWith('blob:')) URL.revokeObjectURL(src);
}

function remember(key: string, preview: ThisBrowserPreview | null): void {
  release(cache.get(key));
  cache.delete(key);
  cache.set(
    key,
    preview
      ? {
          version: preview.version,
          light: preview.light ? toUrl(preview.light) : null,
          dark: preview.dark ? toUrl(preview.dark) : preview.light ? toUrl(preview.light) : null,
        }
      : 'none',
  );
  while (cache.size > PREVIEW_CACHE_MAX) {
    const oldest = cache.keys().next().value as string;
    release(cache.get(oldest));
    cache.delete(oldest);
  }
  for (const listener of listeners) listener();
}

const reads = new Map<string, Promise<void>>();
function read(app: App, id: string): Promise<void> {
  const key = keyOf(app, id);
  const inflight = reads.get(key);
  if (inflight) return inflight;
  const next = readThisBrowserPreview(app, id)
    .then((preview) => remember(key, preview))
    .finally(() => reads.delete(key));
  reads.set(key, next);
  return next;
}

// One drawing at a time across the page, each on an idle moment: drawing is the app's own work on the main thread.
type Ask = {
  app: App;
  item: ThisBrowserItem;
  draw: (item: ThisBrowserItem) => Promise<ThisBrowserDrawing>;
};
const queue: Ask[] = [];
const queued = new Set<string>();
// The version each item was last asked about, so one the host can't draw (a Dashboard, nothing drawn) is asked once
// per change, not on every render of its card.
const asked = new Map<string, number>();
let running = false;

const idle = (run: () => void) =>
  typeof requestIdleCallback === 'function'
    ? requestIdleCallback(run, { timeout: 2000 })
    : setTimeout(run, 50);

function pump(): void {
  if (running) return;
  const ask = queue.shift();
  if (!ask) return;
  running = true;
  idle(() => {
    const key = keyOf(ask.app, ask.item.id);
    void ask
      .draw(ask.item)
      // A failed drawing keeps nothing: the next change, or the next page, asks again.
      .catch(() => undefined)
      .then(async (drawing) => {
        if (drawing === undefined) return;
        // Nothing to show is kept too (empty), so no Explorer asks again until the item changes.
        const preview = {
          version: ask.item.updatedAt,
          light: drawing?.light ?? '',
          dark: drawing?.dark ?? '',
        };
        // Kept for every Explorer on the origin; shown here even when the store would not keep it.
        await putThisBrowserPreview(ask.app, ask.item.id, preview);
        remember(key, preview);
      })
      .finally(() => {
        queued.delete(key);
        running = false;
        pump();
      });
  });
}

function askToDraw(ask: Ask): void {
  const key = keyOf(ask.app, ask.item.id);
  if (queued.has(key) || (asked.get(key) ?? -1) >= ask.item.updatedAt) return;
  queued.add(key);
  asked.set(key, ask.item.updatedAt);
  queue.push(ask);
  pump();
}

/** Test seam: forget every kept answer and pending drawing. */
export function __resetLocalItemPreviews(): void {
  for (const entry of cache.values()) release(entry);
  cache.clear();
  reads.clear();
  queue.length = 0;
  queued.clear();
  asked.clear();
  running = false;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function useEntry(key: string): Entry | undefined {
  return useSyncExternalStore(
    subscribe,
    () => cache.get(key),
    () => undefined,
  );
}

// A store change in this tab or another (a drawing kept or dropped): read again if this page has the item.
let heard: App | null = null;
function hearChanges(app: App): void {
  if (heard === app) return;
  heard = app;
  subscribeThisBrowserPreviews(app, (id) => {
    if (cache.has(keyOf(app, id))) void read(app, id);
  });
}

/** An Offline item's picture: its kept drawing with the Offline mark on its corner, else Offline's picture. Fills its
 *  box; the caller sizes and rounds it. */
export const LocalItemPreview = memo(function LocalItemPreview({
  item,
  iconSize,
  className = '',
  framed = false,
}: {
  item: ThisBrowserItem;
  iconSize: number;
  className?: string;
  /** A row's bare square, with no border of its own around it: the drawing gets a hairline. */
  framed?: boolean;
}) {
  // Its own app's picture (liveworkspace.app lists several apps' items); the host draws only its own.
  const app = useLocalApp(item);
  const { app: pageApp } = useExplorer();
  const { thisBrowser } = useHostExtras();
  const draw = app === pageApp ? thisBrowser?.drawPreview : undefined;
  const key = keyOf(app, item.id);
  const entry = useEntry(key);
  const ref = useRef<HTMLSpanElement>(null);
  // Without an IntersectionObserver every box counts as near.
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');

  // Asked for only once the box is near the screen.
  useEffect(() => {
    const el = ref.current;
    if (near || !el) return;
    const obs = new IntersectionObserver(
      (seen) => {
        if (seen.some((e) => e.isIntersecting)) {
          setNear(true);
          obs.disconnect();
        }
      },
      { rootMargin: ROOT_MARGIN },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near) return;
    hearChanges(app);
    if (entry === undefined) void read(app, item.id);
  }, [near, app, item.id, entry]);

  // Missing, or drawn before the item's last change: the host draws it again, where it can.
  const stale = entry !== undefined && (entry === 'none' || entry.version < item.updatedAt);
  useEffect(() => {
    if (near && stale && draw) askToDraw({ app, item, draw });
  }, [near, stale, draw, app, item]);

  const shown =
    entry && entry !== 'none' && entry.light && entry.dark
      ? { light: entry.light, dark: entry.dark }
      : null;
  return (
    <span
      ref={ref}
      aria-hidden
      data-local-item-preview={shown ? 'drawn' : 'offline'}
      className={previewBoxClass(className, !!shown, framed)}
    >
      {shown ? (
        <>
          <img
            src={shown.light}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full object-contain dark:hidden"
          />
          <img
            src={shown.dark}
            alt=""
            draggable={false}
            className="absolute inset-0 hidden h-full w-full object-contain dark:block"
          />
          <OfflineMark app={app} small={iconSize < 18} />
        </>
      ) : (
        <LocalPreview app={app} iconSize={iconSize} className="h-full w-full" />
      )}
    </span>
  );
});

/** The picture's box. A caller that places it itself (`absolute inset-0`, Home's cards) keeps that: `relative` beside it
 *  wins in the stylesheet and folds the box to the height of its absolutely placed drawing, nothing. A row's bare
 *  square (`framed`) gives the drawing, mostly white on a white row, a hairline. */
export function previewBoxClass(className: string, drawn: boolean, framed: boolean): string {
  const placed = /(^|\s)(absolute|fixed)(\s|$)/.test(className);
  return [
    placed ? '' : 'relative',
    'flex overflow-hidden',
    drawn ? 'bg-white dark:bg-slate-900' : '',
    drawn && framed ? 'border border-slate-200 dark:border-slate-700' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

// The crossed cloud on the app's accent, on the drawing's lower right corner: still an Offline item at a glance.
function OfflineMark({ app, small }: { app: App; small: boolean }) {
  const site = siteOf(app);
  const size = small ? 12 : 20;
  return (
    <span
      data-offline-mark=""
      style={{ '--local-accent': site.accent, width: size, height: size } as CSSProperties}
      className={`absolute flex items-center justify-center rounded-full bg-[var(--local-accent)] text-white ring-2 ring-white dark:ring-slate-900 ${small ? 'bottom-0.5 right-0.5' : 'bottom-1.5 right-1.5'}`}
    >
      <svg
        width={size - (small ? 4 : 7)}
        height={size - (small ? 4 : 7)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M8.5 19.5h8a4 4 0 0 0 .9-7.9 5.5 5.5 0 0 0-10.3-1.3A4.5 4.5 0 0 0 7 19.4" />
        <path d="M4 4l16 16" />
      </svg>
    </span>
  );
}
