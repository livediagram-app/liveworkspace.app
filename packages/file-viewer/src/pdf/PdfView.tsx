'use client';

// A PDF on the stage (liveworkspace/docs/specs/006-media/file-viewer.md "How each file opens"): its pages down the screen,
// only those near it drawn; the page number, zoom, thumbnails and Find in the viewer's bars. The place being read is kept
// whatever changes the pages' size: a zoom, a window made narrower, a page that turns out to be another shape.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FindBar } from '../chrome/FindBar';
import { Opening } from '../chrome/Opening';
import { Sheet } from '../chrome/Sheet';
import { PhoneTool, Rule, Tool, ZoomTools } from '../chrome/controls';
import { PagesIcon, SearchIcon } from '../chrome/glyphs';
import { useFrame, useFrameFind, useFrameKeys, useLayer } from '../frame';
import type { ViewerFile } from '../types';
import { PageNumber } from './PageNumber';
import { PdfPage } from './PdfPage';
import { PdfThumbs } from './PdfThumbs';
import type { PdfDoc } from './doc';
import {
  FIT,
  PDF_ZOOM_MAX,
  PDF_ZOOM_MIN,
  clampScale,
  currentRow,
  fitScale,
  keepPlace,
  layoutPages,
  nearRows,
  nextStop,
  rowOfPage,
  type PageLayout,
  type PageSize,
} from './page-layout';
import { usePdfFind } from './use-find';
import { usePdf } from './use-pdf';
import { usePinch } from './use-pinch';

/** A double-tap's zoom, over the fitted page. */
const DOUBLE_TAP_ZOOM = 2.5;
const ARROW_PX = 60;

export function PdfView({ file }: { file: ViewerFile }) {
  const { tools, layout, report } = useFrame();
  const { doc, progress, renew } = usePdf(file);
  const [base, setBase] = useState<PageSize | null>(null);

  // The first page says how large a page is; its failure is the document's.
  useEffect(() => {
    if (!doc || base) return;
    let live = true;
    doc.page(1).then(
      (page) => live && setBase(page.size),
      () => live && report(file.id, 'broken'),
    );
    return () => {
      live = false;
    };
  }, [doc, base, report, file.id]);

  if (doc && base) return <PdfPages key={file.id} doc={doc} base={base} renew={renew} />;
  return (
    <>
      <Opening name={file.name} progress={progress} />
      {tools && !layout.phone && !layout.tablet
        ? createPortal(
            <>
              <ZoomTools
                percent={100}
                canOut={false}
                canIn={false}
                onZoom={() => {}}
                onFit={() => {}}
              />
              <Rule />
              <Tool icon={SearchIcon} label="Find" named disabled onClick={() => {}} />
            </>,
            tools,
          )
        : null}
    </>
  );
}

function PdfPages({ doc, base, renew }: { doc: PdfDoc; base: PageSize; renew: () => boolean }) {
  const { layout: view, tools, lead, rail, say } = useFrame();
  const two = view.wide;
  const rule = view.phone
    ? FIT.phone
    : view.tablet
      ? FIT.tablet
      : view.wide
        ? FIT.wide
        : FIT.desktop;

  const scroller = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState({ top: 0, left: 0, width: 0, height: 0 });
  // Null: fitted to the stage.
  const [chosen, setChosen] = useState<number | null>(null);
  const [sizes, setSizes] = useState<ReadonlyMap<number, PageSize>>(() => new Map([[1, base]]));
  const [picked, setPicked] = useState(1);
  const [finding, setFinding] = useState(false);
  const [query, setQuery] = useState('');
  const [thumbs, setThumbs] = useState(false);

  const fit = fitScale(base, at.width || 800, two, rule);
  const scale = chosen ?? fit;
  const pages = doc.pages;
  const layout = useMemo(
    () =>
      layoutPages({
        count: pages,
        sizeOf: (n) => sizes.get(n) ?? base,
        scale,
        two,
        stageWidth: at.width,
        top: rule.top,
      }),
    [pages, sizes, base, scale, two, at.width, rule.top],
  );
  const row = currentRow(layout, at);
  const here = layout.rows[row]!.pages;
  const current = here.some((box) => box.n === picked) ? picked : here[0]!.n;
  const [firstRow, lastRow] = nearRows(layout, at);

  // The scroll as it was before a change of size, which the browser may already have cut short.
  const held = useRef({ top: 0, left: 0 });
  const before = useRef<PageLayout>(layout);
  // Where a zoom is about, from the stage's corner; the top of the screen otherwise.
  const focus = useRef<{ x: number; y: number } | null>(null);

  const read = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    held.current = { top: el.scrollTop, left: el.scrollLeft };
    setAt((was) =>
      was.top === el.scrollTop &&
      was.left === el.scrollLeft &&
      was.width === el.clientWidth &&
      was.height === el.clientHeight
        ? was
        : {
            top: el.scrollTop,
            left: el.scrollLeft,
            width: el.clientWidth,
            height: el.clientHeight,
          },
    );
  }, []);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    read();
    let frame = 0;
    const onScroll = () => {
      held.current = { top: el.scrollTop, left: el.scrollLeft };
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(read) : null;
    sizes?.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('scroll', onScroll);
      sizes?.disconnect();
    };
  }, [read]);

  useLayoutEffect(() => {
    const el = scroller.current;
    const was = before.current;
    before.current = layout;
    if (!el || was === layout) return;
    const about = focus.current ?? { x: el.clientWidth / 2, y: 0 };
    focus.current = null;
    // The very top stays the top.
    const to =
      held.current.top === 0 && about.y === 0
        ? { top: 0, left: (layout.width - el.clientWidth) / 2 }
        : keepPlace(was, layout, { ...at, ...held.current }, about);
    el.scrollTop = to.top;
    el.scrollLeft = to.left;
    read();
  }, [layout, at, read]);

  const zoomTo = (next: number | null, about?: { x: number; y: number }) => {
    const el = scroller.current;
    focus.current = about ?? (el ? { x: el.clientWidth / 2, y: el.clientHeight / 2 } : null);
    setChosen(next === null ? null : clampScale(next));
  };
  const zoom = (dir: 1 | -1) => zoomTo(nextStop(scale, dir));

  const goTo = useCallback(
    (n: number) => {
      const el = scroller.current;
      const to = before.current.rows[rowOfPage(n, two)];
      if (!el || !to) return;
      setPicked(n);
      el.scrollTop = Math.max(0, to.top - before.current.rows[0]!.top);
      held.current.top = el.scrollTop;
      read();
    },
    [two, read],
  );
  const step = (dir: 1 | -1) => {
    const to = layout.rows[rowOfPage(current, two) + dir]?.pages[0];
    if (to) goTo(to.n);
  };

  const onSize = useCallback((n: number, size: PageSize) => {
    setSizes((was) => {
      const known = was.get(n);
      if (known?.width === size.width && known.height === size.height) return was;
      return new Map(was).set(n, size);
    });
  }, []);

  // Find: the current match is gone to once, then the reader scrolls as they like.
  const find = usePdfFind(doc, finding ? query : '', current);
  const wanted = find.at < 0 ? null : `${query} ${find.at}`;
  const went = useRef<string | null>(null);
  useEffect(() => {
    if (wanted === null || find.page === null || went.current === wanted) return;
    const box = layout.rows[rowOfPage(find.page, two)];
    // Near enough to be drawn, its mark is brought into view as it is (onNow).
    if (box && (box.top > at.top + at.height || box.top + box.height < at.top)) goTo(find.page);
  }, [wanted, find.page, layout, two, at, goTo]);
  const onNow = useCallback(
    (mark: HTMLElement) => {
      const el = scroller.current;
      const key = mark.dataset.key ?? '';
      if (!el || went.current === key) return;
      went.current = key;
      const box = mark.getBoundingClientRect();
      const stage = el.getBoundingClientRect();
      const up = box.top - stage.top;
      if (up < 72 || up > stage.height - 72) el.scrollTop += up - stage.height / 3;
      const across = box.left - stage.left;
      if (across < 24 || across + box.width > stage.width - 24)
        el.scrollLeft += across - stage.width / 3;
      read();
    },
    [read],
  );

  const openFind = () => setFinding(true);
  const closeFind = () => {
    setFinding(false);
    scroller.current?.focus({ preventScroll: true });
  };
  useFrameFind(openFind);

  const scrollBy = (px: number) => {
    scroller.current?.scrollBy({ top: px });
    return true;
  };
  useFrameKeys((e) => {
    const screen = Math.max(ARROW_PX, at.height - ARROW_PX);
    switch (e.key) {
      case '+':
      case '=':
        zoom(1);
        return true;
      case '-':
        zoom(-1);
        return true;
      case '0':
        zoomTo(null);
        return true;
      case 'Home':
        goTo(1);
        return true;
      case 'End':
        goTo(pages);
        return true;
      case 'PageDown':
        return scrollBy(screen);
      case 'PageUp':
        return scrollBy(-screen);
      case 'ArrowDown':
        return scrollBy(ARROW_PX);
      case 'ArrowUp':
        return scrollBy(-ARROW_PX);
      default:
        return false;
    }
  });

  usePinch(scroller, {
    scale,
    onScale: zoomTo,
    onDoubleTap: (about) => zoomTo(scale > fit * 1.05 ? null : fit * DOUBLE_TAP_ZOOM, about),
  });

  // The tablet's rail is a layer: Escape puts it away first.
  useLayer(view.tablet && thumbs, () => setThumbs(false));
  const railOpen = !view.phone && (view.tablet ? thumbs : true);
  const named = !view.tablet;

  const toolbar = (
    <>
      {view.tablet ? (
        <Tool
          icon={PagesIcon}
          label="Pages"
          expanded={thumbs}
          onClick={() => setThumbs((was) => !was)}
        />
      ) : null}
      <PageNumber current={current} pages={pages} onStep={step} onGo={goTo} />
      <Rule />
      {view.tablet ? null : (
        <>
          <ZoomTools
            percent={Math.round(scale * 100)}
            canOut={scale > PDF_ZOOM_MIN}
            canIn={scale < PDF_ZOOM_MAX}
            onZoom={zoom}
            onFit={() => zoomTo(null)}
          />
          <Rule />
        </>
      )}
      <Tool
        icon={SearchIcon}
        label="Find"
        named={named}
        pressed={finding}
        onClick={finding ? closeFind : openFind}
      />
    </>
  );
  return (
    <>
      {tools && !view.phone ? createPortal(toolbar, tools) : null}
      {lead
        ? createPortal(
            <>
              <PhoneTool
                icon={PagesIcon}
                label="Pages"
                expanded={thumbs}
                onClick={() => setThumbs(true)}
              />
              <PhoneTool icon={SearchIcon} label="Find" expanded={finding} onClick={openFind} />
            </>,
            lead,
          )
        : null}
      {rail && railOpen
        ? createPortal(
            <PdfThumbs
              doc={doc}
              base={base}
              current={current}
              width={view.wide ? 116 : 104}
              columns={view.wide ? 2 : 1}
              onGo={goTo}
              className={`h-full shrink-0 border-r border-white/10 ${view.wide ? 'w-80' : 'w-[172px]'}`}
            />,
            rail,
          )
        : null}
      <div
        ref={scroller}
        data-pdf-pages=""
        tabIndex={0}
        role="group"
        aria-label={`${pages} ${pages === 1 ? 'page' : 'pages'}`}
        className="absolute inset-0 overflow-auto overscroll-contain outline-none [overflow-anchor:none] [scrollbar-color:rgb(255_255_255/0.3)_transparent] [touch-action:pan-x_pan-y] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white/40"
      >
        <div className="relative" style={{ width: layout.width, height: layout.height }}>
          {layout.rows.slice(firstRow, lastRow + 1).flatMap((r) =>
            r.pages.map((box) => {
              const found = find.byPage.get(box.n);
              const inPage =
                found && find.at >= found.first && find.at < found.first + found.matches.length;
              return (
                <PdfPage
                  key={box.n}
                  doc={doc}
                  left={box.left}
                  top={box.top}
                  width={box.width}
                  height={box.height}
                  n={box.n}
                  scale={scale}
                  pages={pages}
                  found={found}
                  at={inPage ? find.at : -1}
                  nowKey={inPage ? wanted : null}
                  onSize={onSize}
                  onGo={goTo}
                  onNow={onNow}
                  onFailed={renew}
                />
              );
            }),
          )}
        </div>
      </div>
      {view.phone && !finding ? (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-slate-900/85 px-3 py-1.5 text-xs font-semibold tabular-nums ring-1 ring-white/15"
        >
          <span className="text-optical-line">
            {current} of {pages}
          </span>
        </span>
      ) : null}
      {finding ? (
        <FindBar
          label="Find in This PDF"
          query={query}
          onQuery={setQuery}
          total={find.total}
          at={find.at}
          searching={find.searching}
          onStep={find.step}
          onClose={closeFind}
        />
      ) : null}
      {view.phone && thumbs ? (
        <Sheet title="Pages" onClose={() => setThumbs(false)}>
          <PdfThumbs
            doc={doc}
            base={base}
            current={current}
            width={96}
            columns={3}
            onGo={(n) => {
              goTo(n);
              setThumbs(false);
              say(`Page ${n} of ${pages}`);
            }}
            className="h-[62vh]"
          />
        </Sheet>
      ) : null}
    </>
  );
}
