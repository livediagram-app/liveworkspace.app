'use client';
// A site template's home page, live (docs/specs/030-site/section-library.md "Site templates"): the template built once
// per page load, the first time its card comes near the view, and drawn by the canvas's own frame at Desktop width,
// scaled down to the card and clipped to its top. The frame is a picture here: it takes no presses and no focus.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BREAKPOINT_WIDTHS, googleFontsHref, themeFonts } from '@livesites/design/site';
import { buildSiteFromTemplate, type SiteTemplate } from '@livesites/templates/site';
import { SiteFrame, loadSiteFonts } from '../SiteFrame';
import { renderEditorPage, type EditorPageRender } from '../site-render-cache';

const FRAME_WIDTH = BREAKPOINT_WIDTHS.desktop;
const NO_PICK = () => {};

const renders = new Map<string, EditorPageRender>();

/** A template's home page render, built the first time it is asked for and kept for the page's life. */
function templateRender(t: SiteTemplate): EditorPageRender | null {
  const held = renders.get(t.id);
  if (held) return held;
  const site = buildSiteFromTemplate(t);
  const home = site.pages[0];
  if (!home) return null;
  loadSiteFonts(googleFontsHref(themeFonts(site.theme)));
  const out = renderEditorPage(site, home.id);
  renders.set(t.id, out);
  return out;
}

/** Whether the element has come within a screen of the view (true at once where there is no observer). */
function useNearView(ref: React.RefObject<Element | null>): boolean {
  // No observer (an old browser, a test): near at once.
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = ref.current;
    if (near || !el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setNear(true);
      },
      { rootMargin: '400px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [near, ref]);
  return near;
}

/** The box's width, kept up to date. */
function useWidth(ref: React.RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

export function SiteTemplatePreview({ template }: { template: SiteTemplate }) {
  return (
    <TopOfPage
      render={(near) => (near ? templateRender(template) : null)}
      className="aspect-[16/10] w-full bg-slate-100 dark:bg-slate-800"
      data={{ 'data-template-preview': template.id }}
    />
  );
}

/** The top of a page, drawn by the canvas's own frame at Desktop width, scaled down to the box and clipped to it: a
 *  picture, taking no presses and no focus. Its render is asked for only once the box comes near the view. */
export function TopOfPage({
  render: renderFor,
  className,
  data,
}: {
  render: (near: boolean) => EditorPageRender | null;
  className: string;
  data?: Record<string, string>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const near = useNearView(box);
  const width = useWidth(box);
  const render = renderFor(near);
  const scale = width / FRAME_WIDTH;
  return (
    <div
      ref={box}
      aria-hidden="true"
      inert
      {...data}
      className={`pointer-events-none relative overflow-hidden ${className}`}
    >
      {render && width > 0 ? (
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{ width: FRAME_WIDTH, transform: `scale(${scale})` }}
        >
          <SiteFrame
            render={render}
            breakpoint="desktop"
            width={FRAME_WIDTH}
            interactive={false}
            selectedSection={null}
            selectedNode={null}
            editingNode={null}
            onPick={NO_PICK}
          />
        </div>
      ) : null}
    </div>
  );
}
