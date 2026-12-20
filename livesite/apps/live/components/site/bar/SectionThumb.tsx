'use client';
// A gallery card's picture (docs/specs/030-site/section-library.md "In the category bar"): the layout drawn by the
// editor's own render at Desktop width in the site's theme, scaled to the card's plate and set at its top, so a tall
// section shows its opening. Loaded with the first gallery opened (SectionGallery's lazy door); each render is cached
// per variant and theme (previewRender), so reopening a gallery draws nothing again.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BREAKPOINT_WIDTHS, type Site } from '@livesite/design/site';
import { SiteFrame } from '../SiteFrame';
import { previewRender } from '../library/library-preview';

const DESKTOP = BREAKPOINT_WIDTHS.desktop;
const noop = () => {};

export default function SectionThumb({ site, previewKey }: { site: Site; previewKey: string }) {
  const render = useMemo(() => previewRender(site, previewKey), [site, previewKey]);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={box}
      data-section-preview={previewKey}
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {render && width > 0 ? (
        <div style={{ zoom: width / DESKTOP }}>
          <div style={{ width: DESKTOP }}>
            <SiteFrame
              render={render}
              breakpoint="desktop"
              width={DESKTOP}
              selectedSection={null}
              selectedNode={null}
              editingNode={null}
              interactive={false}
              onPick={noop}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
