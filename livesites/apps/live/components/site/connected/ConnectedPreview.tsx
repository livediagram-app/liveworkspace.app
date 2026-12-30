'use client';
// Connect Content's preview (docs/specs/050-connected-content/connected-content.md "Preview"): the section as it will
// draw, from the real content, in the site's theme, drawn by the editor's own render at a tablet's width and scaled
// to the sheet's. Skeleton blocks while the read runs; the read's failure in words.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ConnectedState, SectionSource, Site, SiteSection } from '@livesites/design/site';
import { SiteFrame } from '../SiteFrame';
import { renderEditorPage } from '../site-render-cache';
import { drawnState } from './connected-store';

const FRAME = 720;
const MAX_HEIGHT = 340;
const noop = () => {};

export function ConnectedPreview({
  site,
  section,
  source,
  state,
}: {
  site: Site;
  section: SiteSection;
  source: SectionSource;
  state: ConnectedState;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(([e]) => e && setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const render = useMemo(() => {
    const page = site.pages.find((p) => p.id === section.pageId);
    const standIn: Site = {
      ...site,
      pages: [{ id: 'preview', route: page?.route ?? '/', title: 'Preview' }, ...site.pages],
      sections: [{ ...section, pageId: 'preview', source }],
    };
    return renderEditorPage(standIn, 'preview', { [section.id]: drawnState(source, state) });
  }, [site, section, source, state]);
  const loading = state === 'loading';
  const scale = width ? width / FRAME : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
        Preview{loading ? ' · Loading' : ''}
      </span>
      <div
        ref={box}
        aria-busy={loading || undefined}
        aria-label="Preview"
        role="img"
        className="relative overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700"
        style={{ height: MAX_HEIGHT }}
      >
        {scale ? (
          <div
            className="pointer-events-none absolute left-0 top-0 origin-top-left"
            style={{ width: FRAME, transform: `scale(${scale})` }}
          >
            <SiteFrame
              render={render}
              breakpoint="tablet"
              width={FRAME}
              selectedSection={null}
              selectedNode={null}
              editingNode={null}
              interactive={false}
              onPick={noop}
            />
          </div>
        ) : null}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-white to-transparent dark:from-slate-900" />
      </div>
    </div>
  );
}
