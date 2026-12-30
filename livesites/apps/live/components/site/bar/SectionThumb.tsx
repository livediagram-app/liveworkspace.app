'use client';
// A gallery card's picture (docs/specs/030-site/section-library.md "In the category bar"): the layout drawn by the
// editor's own render in the site's theme at the width of the frame on the canvas (Desktop, Tablet, Phone or the device
// chosen), with the section's own padding, filling the card's width (one card a row), as tall as it is up to a cap; a
// taller section is drawn up to a quarter smaller to show whole, or past that cut round its words, faded where cut
// (plateFit). Loaded with the first gallery opened (SectionGallery's lazy door); each render is cached per
// variant and theme (previewRender), so reopening a gallery draws nothing again.
import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { Site } from '@livesites/design/site';
import { SiteFrame } from '../SiteFrame';
import { previewRender } from '../library/library-preview';
import { useSiteEditor } from '../site-editor-store';
import { frameBreakpoint, frameSize } from '../devices';
import { useConceptDrawer } from '@/lib/concept-drawer';
import { readAt } from '@liveworkspace/workbench/lib/read-at';
import { plateCap, plateFit } from './plate-cap';

const noop = () => {};
const onResize = (change: () => void) => {
  window.addEventListener('resize', change);
  return () => window.removeEventListener('resize', change);
};
const windowHeight = () => window.innerHeight;
const unmeasured = () => 0;

/** An element's size, kept up to date. */
function useSize(ref: React.RefObject<HTMLElement | null>): { width: number; height: number } {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setSize({ width: el.offsetWidth, height: el.offsetHeight });
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

export default function SectionThumb({
  site,
  previewKey,
  plateHeight,
}: {
  site: Site;
  previewKey: string;
  /** A fixed height, the section's top in view and the rest faded out (the Design panel's Template tiles, one
   *  height a row); absent, as tall as the section up to the cap. */
  plateHeight?: number;
}) {
  // A Concept Graphic's card draws its graphic once the drawer is in (concept-drawer.ts).
  const concepts = useConceptDrawer(previewKey.startsWith('concept.'));
  const render = useMemo(
    () => readAt(concepts, () => previewRender(site, previewKey)),
    [site, previewKey, concepts],
  );
  const tallest = plateCap(useSyncExternalStore(onResize, windowHeight, unmeasured));
  const frame = useSiteEditor((s) => s.frame);
  const breakpoint = frameBreakpoint(frame);
  const frameWidth = frameSize(frame).width;
  const box = useRef<HTMLDivElement>(null);
  const drawn = useRef<HTMLDivElement>(null);
  const plate = useSize(box);
  const section = useSize(drawn);
  // Where its words run, from the first to the last button, in its own px: what a cut keeps in view.
  const [words, setWords] = useState<{ top: number; bottom: number } | null>(null);
  useLayoutEffect(() => {
    const host = drawn.current?.querySelector<HTMLElement>('[data-site-frame]');
    const root = host?.shadowRoot;
    if (!host || !root || plateHeight !== undefined) return;
    const box = host.getBoundingClientRect();
    const k = box.height / (host.offsetHeight || 1) || 1;
    let top = Infinity;
    let bottom = -Infinity;
    for (const el of root.querySelectorAll('.ls-text, .ls-btn')) {
      const r = el.getBoundingClientRect();
      if (r.height <= 0) continue;
      top = Math.min(top, (r.top - box.top) / k);
      bottom = Math.max(bottom, (r.bottom - box.top) / k);
    }
    const next = top < bottom ? { top, bottom } : null;
    setWords((was) =>
      was && next && Math.abs(was.top - next.top) < 1 && Math.abs(was.bottom - next.bottom) < 1
        ? was
        : next,
    );
  }, [render, section.height, section.width, plateHeight]);
  // As wide as the card: the section at the frame's width, scaled to fill it; a fixed height keeps its top in view.
  const fill = plate.width > 0 ? plate.width / frameWidth : 0;
  const fit =
    plateHeight === undefined
      ? plateFit(plate.width, frameWidth, section.height, tallest, words)
      : {
          scale: fill,
          height: plateHeight,
          left: 0,
          top: 0,
          cutTop: false,
          cutBottom: section.height * fill > plateHeight + 1,
        };
  const scale = fit.scale;
  const height = plateHeight ?? (section.height > 0 ? fit.height : 128);
  const fade = site.theme.palette.background;
  return (
    <div
      ref={box}
      data-section-preview={previewKey}
      className="pointer-events-none relative block w-full overflow-hidden"
      style={{ height, background: fade }}
    >
      {render ? (
        <div
          ref={drawn}
          className="absolute left-0 top-0 origin-top-left"
          style={{
            width: frameWidth,
            transform: `translate(${fit.left}px, ${-fit.top * scale}px) scale(${scale || 1})`,
            visibility: scale > 0 ? undefined : 'hidden',
          }}
        >
          <SiteFrame
            render={render}
            breakpoint={breakpoint}
            width={frameWidth}
            selectedSection={null}
            selectedNode={null}
            editingNode={null}
            interactive={false}
            onPick={noop}
          />
        </div>
      ) : null}
      {fit.cutTop ? (
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 h-6"
          style={{ background: `linear-gradient(to top, transparent, ${fade})` }}
        />
      ) : null}
      {fit.cutBottom ? (
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-10"
          style={{ background: `linear-gradient(to bottom, transparent, ${fade})` }}
        />
      ) : null}
    </div>
  );
}
