'use client';

// A PDF's pages small, to go to (liveworkspace/docs/specs/006-media/file-viewer.md "By width"): a rail of one column, two
// on a very wide window, three in a phone's sheet. Every cell is the first page's shape, so the place of each is known and
// only those near the rail's window are drawn.
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FOCUS } from '../chrome/controls';
import type { PdfDoc } from './doc';
import type { PageSize } from './page-layout';
import { usePageDrawn } from './PdfPage';

const GAP_X = 16;
const GAP_Y = 12;
// A cell's number, and the room above it.
const LABEL = 22;
const PAD = 16;

const keep = () => true;

const Thumb = memo(function Thumb({
  doc,
  n,
  width,
  height,
  current,
  onGo,
}: {
  doc: PdfDoc;
  n: number;
  width: number;
  height: number;
  current: boolean;
  onGo: (n: number) => void;
}) {
  const sheet = useRef<HTMLSpanElement>(null);
  const scaleOf = (size: PageSize) => Math.min(width / size.width, height / size.height);
  const { handle } = usePageDrawn(doc, n, scaleOf, sheet, keep);
  const shape = handle?.size;
  const scale = shape ? scaleOf(shape) : 1;
  return (
    <button
      type="button"
      aria-label={`Go to Page ${n}`}
      aria-current={current ? 'page' : undefined}
      onClick={() => onGo(n)}
      className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-[3px] ${FOCUS} focus-visible:outline-offset-4`}
      style={{ width }}
    >
      <span className="flex items-center justify-center" style={{ width, height }}>
        <span
          ref={sheet}
          aria-hidden
          className={`block overflow-hidden rounded-[3px] bg-white ${current ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900' : ''}`}
          style={
            shape && scale
              ? { width: shape.width * scale, height: shape.height * scale }
              : { width, height }
          }
        />
      </span>
      <span
        className={`text-[11px] leading-4 tabular-nums ${current ? 'font-semibold text-white' : 'text-white/65'}`}
      >
        {n}
      </span>
    </button>
  );
});

export function PdfThumbs({
  doc,
  base,
  current,
  width,
  columns,
  onGo,
  className = '',
}: {
  doc: PdfDoc;
  /** The first page's size. */
  base: PageSize;
  current: number;
  /** One page's width here. */
  width: number;
  columns: number;
  onGo: (n: number) => void;
  className?: string;
}) {
  const rail = useRef<HTMLElement>(null);
  const [at, setAt] = useState({ top: 0, height: 900 });
  const height = Math.round(width * Math.min(1.6, Math.max(0.5, base.height / base.width)));
  const rowHeight = height + LABEL + GAP_Y;
  const rows = Math.ceil(doc.pages / columns);
  const row = Math.floor((current - 1) / columns);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const read = () => setAt({ top: el.scrollTop, height: el.clientHeight || 900 });
    read();
    el.addEventListener('scroll', read, { passive: true });
    const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(read) : null;
    sizes?.observe(el);
    return () => {
      el.removeEventListener('scroll', read);
      sizes?.disconnect();
    };
  }, []);

  // The page shown stays in the rail's window.
  useLayoutEffect(() => {
    const el = rail.current;
    if (!el) return;
    const top = PAD + row * rowHeight;
    if (top - PAD < el.scrollTop) el.scrollTop = Math.max(0, top - PAD);
    else if (top + rowHeight > el.scrollTop + el.clientHeight && el.clientHeight > 0)
      el.scrollTop = top + rowHeight - el.clientHeight;
  }, [row, rowHeight]);

  const first = Math.max(0, Math.floor((at.top - PAD) / rowHeight) - 2);
  const last = Math.min(rows - 1, Math.ceil((at.top + at.height - PAD) / rowHeight) + 1);
  const pages: number[] = [];
  for (let n = first * columns + 1; n <= Math.min(doc.pages, (last + 1) * columns); n++)
    pages.push(n);
  return (
    <nav
      ref={rail}
      aria-label="Pages"
      className={`relative overflow-y-auto overscroll-contain bg-slate-900 [scrollbar-color:rgb(255_255_255/0.25)_transparent] [scrollbar-width:thin] ${className}`}
    >
      <div className="relative" style={{ height: PAD * 2 + rows * rowHeight - GAP_Y }}>
        <div
          className="absolute inset-x-0 grid justify-center"
          style={{
            top: PAD + first * rowHeight,
            gridTemplateColumns: `repeat(${columns}, ${width}px)`,
            gridAutoRows: rowHeight - GAP_Y,
            columnGap: GAP_X,
            rowGap: GAP_Y,
          }}
        >
          {pages.map((n) => (
            <Thumb
              key={n}
              doc={doc}
              n={n}
              width={width}
              height={height}
              current={n === current}
              onGo={onGo}
            />
          ))}
        </div>
      </div>
    </nav>
  );
}
