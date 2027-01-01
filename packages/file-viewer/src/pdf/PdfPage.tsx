'use client';

// One page of a PDF on the stage (liveworkspace/docs/specs/006-media/blueprints/file-viewer.md "The PDF"): drawn to a
// canvas once the scrolling rests on it, its text over it to select and to mark, its links over that. Leaving the screen
// it stops drawing and lets the canvas go. A zoom stretches what is drawn until it is drawn again.

import { memo, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { marksOf } from '../find';
import { useLatest } from '../frame';
import type { PdfDoc, PdfLink, PdfPageHandle } from './doc';
import type { PageSize } from './page-layout';
import type { PageMatches } from './use-find';

/** The largest canvas every browser draws. */
export const CANVAS_MAX_PIXELS = 16_777_216;
/** A page scrolled past sooner than this is never read. */
const REST_MS = 50;
/** A zoom under way is drawn again once it rests. */
const REDRAW_MS = 150;

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Stopped', 'AbortError'));
    });
  });

/** Canvas pixels to a point, for a page drawn `scale` CSS pixels to one. */
export function drawScale(size: PageSize, scale: number, density: number): number {
  const most = Math.sqrt(CANVAS_MAX_PIXELS / (size.width * size.height));
  return Math.min(scale * density, most);
}

/** Page `n` of `doc`, read while it is near, and its drawing put in `into`. Null until it is read. */
export function usePageDrawn(
  doc: PdfDoc,
  n: number,
  /** CSS pixels to a point, or what it is for a page of a size. */
  scale: number | ((size: PageSize) => number),
  into: RefObject<HTMLElement | null>,
  onFailed: () => boolean,
): { handle: PdfPageHandle | null; drawn: boolean; broken: boolean } {
  const [handle, setHandle] = useState<PdfPageHandle | null>(null);
  const [drawn, setDrawn] = useState(false);
  // The document it could not be read from: one opened again at a fresh address is read anew.
  const [broken, setBroken] = useState<PdfDoc | null>(null);
  const failed = useLatest((from: PdfDoc) => {
    if (!onFailed()) setBroken(from);
  });
  useEffect(() => {
    const stop = new AbortController();
    let held: PdfPageHandle | null = null;
    wait(REST_MS, stop.signal)
      .then(() => doc.page(n))
      .then((page) => {
        if (stop.signal.aborted) return page.release();
        held = page;
        setHandle(page);
      })
      .catch(() => {
        if (!stop.signal.aborted) failed.current(doc);
      });
    return () => {
      stop.abort();
      held?.release();
    };
  }, [doc, n, failed]);

  const to = typeof scale === 'number' ? scale : handle ? scale(handle.size) : 0;

  const once = useRef(false);
  useEffect(() => {
    if (!handle || to === 0) return;
    const stop = new AbortController();
    const canvas = document.createElement('canvas');
    canvas.className = 'block size-full';
    canvas.setAttribute('aria-hidden', 'true');
    wait(once.current ? REDRAW_MS : 0, stop.signal)
      .then(() =>
        handle.draw(canvas, drawScale(handle.size, to, window.devicePixelRatio || 1), stop.signal),
      )
      .then(() => {
        if (stop.signal.aborted) return;
        once.current = true;
        // What was drawn before stays until this is whole, so a zoom never flashes white.
        clearCanvases(into.current);
        into.current?.replaceChildren(canvas);
        setDrawn(true);
      })
      .catch(() => {
        if (!stop.signal.aborted) failed.current(doc);
      });
    return () => stop.abort();
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the handle is the document's: a new one brings its own
  }, [handle, to, into, failed]);

  useEffect(() => {
    const el = into.current;
    return () => clearCanvases(el);
  }, [into]);
  return { handle, drawn, broken: broken === doc };
}

// A canvas keeps its memory until it is collected, which a phone may put off: emptied, it gives it back now.
function clearCanvases(el: HTMLElement | null): void {
  for (const canvas of el?.querySelectorAll('canvas') ?? []) {
    canvas.width = 0;
    canvas.height = 0;
  }
}

// PDF.js places each run by percentages and sizes it by --total-scale-factor (its own web viewer's rules, held here).
const TEXT =
  'absolute inset-0 z-[1] overflow-clip text-left leading-none mix-blend-multiply [text-size-adjust:none] forced-color-adjust-none [&_br]:absolute [&_br]:select-none [&_span]:absolute [&_span]:origin-top-left [&_span]:cursor-text [&_span]:whitespace-pre [&_span]:text-transparent [&_span]:[font-size:calc(var(--total-scale-factor)*var(--min-font-size,1)*var(--font-height))] [&_span]:[transform:rotate(var(--rotate,0deg))_scaleX(var(--scale-x,1))_scale(calc(1/var(--min-font-size,1)))] selection:bg-sky-500/40 [&_span]:selection:bg-sky-500/40 [&_span]:selection:text-transparent';
const MARK = 'rounded-[2px] text-transparent';
const NOW = 'bg-amber-500 ring-[1.5px] ring-amber-500';
const OTHER = 'bg-amber-200';

// Each run's span with its matches marked: text nodes and <mark>s, never markup from the file.
function markRuns(
  runs: readonly HTMLElement[],
  found: PageMatches | undefined,
  at: number,
): { now: HTMLElement | null; clear: () => void } {
  const touched = new Map<HTMLElement, string>();
  let now: HTMLElement | null = null;
  const marks = found ? marksOf(found.folded, found.matches, found.first) : [];
  for (let i = 0; i < marks.length;) {
    const run = runs[marks[i]!.part];
    const part = marks[i]!.part;
    const text = run?.textContent ?? '';
    const nodes: (string | HTMLElement)[] = [];
    let from = 0;
    for (; i < marks.length && marks[i]!.part === part; i++) {
      const mark = marks[i]!;
      nodes.push(text.slice(from, mark.from));
      const el = document.createElement('mark');
      el.className = `${MARK} ${mark.match === at ? NOW : OTHER}`;
      el.textContent = text.slice(mark.from, mark.to);
      if (mark.match === at) now ??= el;
      nodes.push(el);
      from = mark.to;
    }
    if (!run) continue;
    nodes.push(text.slice(from));
    touched.set(run, text);
    run.replaceChildren(...nodes.filter((node) => node !== ''));
  }
  return {
    now,
    clear: () => {
      for (const [run, text] of touched) run.textContent = text;
    },
  };
}

export const PdfPage = memo(function PdfPage({
  doc,
  n,
  left,
  top,
  width,
  height,
  scale,
  pages,
  found,
  at,
  nowKey,
  onSize,
  onGo,
  onNow,
  onFailed,
}: {
  doc: PdfDoc;
  n: number;
  left: number;
  top: number;
  width: number;
  height: number;
  scale: number;
  pages: number;
  /** Its matches, and the current match's number in the file. */
  found: PageMatches | undefined;
  at: number;
  /** Names the current match, when it is on this page: its mark carries it. */
  nowKey: string | null;
  onSize: (n: number, size: PageSize) => void;
  onGo: (n: number) => void;
  /** The current match's own mark, each time it is drawn. */
  onNow: (mark: HTMLElement) => void;
  /** It could not be read: true when the document is being opened again. */
  onFailed: () => boolean;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const [runs, setRuns] = useState<HTMLElement[]>([]);
  const [links, setLinks] = useState<PdfLink[]>([]);
  const { handle, drawn, broken } = usePageDrawn(doc, n, scale, sheet, onFailed);

  useEffect(() => {
    if (handle) onSize(n, handle.size);
  }, [handle, n, onSize]);

  useEffect(() => {
    const into = words.current;
    if (!handle || !into) return;
    const stop = new AbortController();
    // A page with no text, or whose text can't be read, is a picture.
    handle.writeText(into, stop.signal).then(
      (spans) => {
        if (!stop.signal.aborted) setRuns(spans);
      },
      () => undefined,
    );
    handle.links().then(
      (found) => {
        if (!stop.signal.aborted) setLinks(found);
      },
      () => undefined,
    );
    return () => {
      stop.abort();
      into.replaceChildren();
    };
  }, [handle]);

  const tell = useLatest(onNow);
  useLayoutEffect(() => {
    const { now, clear } = markRuns(runs, found, at);
    if (now && nowKey !== null) {
      now.dataset.key = nowKey;
      tell.current(now);
    }
    return clear;
  }, [runs, found, at, nowKey, tell]);

  return (
    <div
      role="group"
      aria-label={`Page ${n} of ${pages}`}
      data-page={n}
      aria-busy={(!drawn && !broken) || undefined}
      className="absolute bg-white shadow-[0_1px_2px_rgb(2_6_23/0.12),0_6px_20px_rgb(2_6_23/0.08)]"
      style={
        {
          left,
          top,
          width,
          height,
          '--total-scale-factor': scale,
        } as React.CSSProperties
      }
    >
      <div ref={sheet} className="absolute inset-0" />
      {broken && !drawn ? (
        <p className="absolute inset-0 m-0 flex items-center justify-center p-6 text-center text-[13px] text-slate-600">
          This page can’t be shown.
        </p>
      ) : null}
      <div ref={words} data-page-text="" className={TEXT} />
      {links.map((link, i) => {
        const place = {
          left: `${link.left * 100}%`,
          top: `${link.top * 100}%`,
          width: `${link.width * 100}%`,
          height: `${link.height * 100}%`,
        };
        const look =
          'absolute z-[2] cursor-pointer rounded-[2px] hover:bg-sky-500/15 focus-visible:outline-2 focus-visible:outline-sky-600';
        return link.href ? (
          <a
            key={i}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={link.href}
            className={look}
            style={place}
          />
        ) : (
          <button
            key={i}
            type="button"
            aria-label={`Go to Page ${link.page}`}
            onClick={() => onGo(link.page!)}
            className={look}
            style={place}
          />
        );
      })}
    </div>
  );
});
