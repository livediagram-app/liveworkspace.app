'use client';
// A gallery card's picture (docs/specs/030-site/section-library.md "In the category bar"): the layout drawn by the
// editor's own render in the site's theme at the width of the frame on the canvas (Desktop, Tablet, Phone or the device
// chosen), with the section's own padding, filling the card's width (one card a row), as tall as it is up to a cap, past which
// it fades out. Loaded with the first gallery opened (SectionGallery's lazy door); each render is cached per
// variant and theme (previewRender), so reopening a gallery draws nothing again.
import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { Site } from '@livesites/design/site';
import { SiteFrame } from '../SiteFrame';
import { previewRender } from '../library/library-preview';
import { useSiteEditor } from '../site-editor-store';
import { frameBreakpoint, frameSize } from '../devices';
import { useConceptDrawer } from '@/lib/concept-drawer';
import { readAt } from '@liveworkspace/workbench/lib/read-at';
import { plateCap } from './plate-cap';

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
  // As wide as the card: the section at the frame's width, scaled to fill it.
  const scale = plate.width > 0 ? plate.width / frameWidth : 0;
  const full = section.height * scale;
  const cap = plateHeight ?? tallest;
  const height = plateHeight ?? (section.height > 0 ? Math.min(full, tallest) : 128);
  const cut = full > cap + 1;
  return (
    <div
      ref={box}
      data-section-preview={previewKey}
      className="pointer-events-none relative block w-full overflow-hidden"
      style={{ height }}
    >
      {render ? (
        <div
          ref={drawn}
          className="absolute left-0 top-0 origin-top-left"
          style={{
            width: frameWidth,
            transform: `scale(${scale || 1})`,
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
      {cut ? (
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-10"
          style={{
            background: `linear-gradient(to bottom, transparent, ${site.theme.palette.background})`,
          }}
        />
      ) : null}
    </div>
  );
}
