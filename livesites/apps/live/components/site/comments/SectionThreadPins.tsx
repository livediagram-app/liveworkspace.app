'use client';
// The pins of a frame's section threads (docs/specs/030-site/section-comments.md "On the canvas"): one on the top
// right corner of each section with an open thread, straddling the frame's edge so it covers none of the page, drawn
// at screen size whatever the zoom: a speech bubble in the latest commenter's colour with their initials, the count
// in a chip past one. The open thread's pin is lifted, and a thread opened on a section with no pin yet (a new one,
// a resolved one) gets one while it is open, for its popover to sit beside. Measured from the frame's own drawing
// after each render, and again when the frame changes size (a font arriving, an edit reflowing it).
import { useLayoutEffect, useState } from 'react';
import { initialsOf } from '@liveworkspace/model-core/names';
import { lucideGlyph } from '@livesites/ui';
import { lucideMessageCircle } from '@liveworkspace/icons/lucide';
import type { Breakpoint, SectionThreadHost, Site } from '@livesites/design/site';
import { kindLabel } from '@livesites/templates/site';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useSiteEditor } from '../site-editor-store';
import { openCount } from './useSectionThreads';
import { pinTops, PIN_PX, type PinSpot } from './pin-layout';

const Bubble = lucideGlyph(lucideMessageCircle, 14);

type Props = {
  site: Site;
  pageId: string;
  frame: Breakpoint;
  frameWidth: number;
  zoom: number;
  hosts: ReadonlyMap<string, SectionThreadHost>;
  onToggle: (sectionId: string) => void;
};

/** Each drawn section's top in the frame, in frame px, in page order. */
function measure(pageId: string, frame: Breakpoint): PinSpot[] {
  const host = document.querySelector<HTMLElement>(
    `[data-site-page="${CSS.escape(pageId)}"] [data-site-frame="${frame}"]`,
  );
  const root = host?.shadowRoot;
  if (!host || !root) return [];
  const h = host.getBoundingClientRect();
  const scale = h.width / host.offsetWidth || 1;
  const out: PinSpot[] = [];
  for (const el of root.querySelectorAll<HTMLElement>('[data-section]')) {
    const id = el.getAttribute('data-section');
    if (!id) continue;
    out.push({ sectionId: id, top: (el.getBoundingClientRect().top - h.top) / scale });
  }
  return out;
}

function sameSpots(a: readonly PinSpot[], b: readonly PinSpot[]): boolean {
  return (
    a.length === b.length &&
    a.every((s, i) => s.sectionId === b[i]!.sectionId && Math.abs(s.top - b[i]!.top) < 0.5)
  );
}

export function SectionThreadPins(props: Props) {
  const { site, pageId, frame, frameWidth, zoom, hosts } = props;
  const open = useSiteEditor((s) => s.thread);
  const [spots, setSpots] = useState<readonly PinSpot[]>([]);
  // On a phone the one frame fills the screen, so a pin straddling its right edge would be cut in half: it sits
  // just inside the edge instead.
  const inside = useIsMobileViewport();

  // After the frame has drawn the site's sections (its layout effect runs first: it is the earlier sibling), and
  // again whenever the frame changes size: a font arriving, an edit reflowing the page.
  useLayoutEffect(() => {
    const remeasure = () => {
      const next = measure(pageId, frame);
      setSpots((prev) => (sameSpots(next, prev) ? prev : next));
    };
    remeasure();
    const host = document.querySelector<HTMLElement>(
      `[data-site-page="${CSS.escape(pageId)}"] [data-site-frame="${frame}"]`,
    );
    if (!host || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(remeasure);
    ro.observe(host);
    return () => ro.disconnect();
  }, [site, pageId, frame, frameWidth]);

  const openHere = open && open.pageId === pageId && open.frame === frame ? open.sectionId : null;
  const shown = spots.filter(
    (s) => openCount(hosts.get(s.sectionId)) > 0 || s.sectionId === openHere,
  );
  if (shown.length === 0) return null;
  const tops = pinTops(shown, zoom);
  return (
    <div
      className="pointer-events-none absolute top-0"
      style={{ left: frameWidth }}
      data-section-pins=""
    >
      {shown.map((spot, i) => {
        const host = hosts.get(spot.sectionId);
        const section = site.sections.find((s) => s.id === spot.sectionId);
        const thread = host?.commentThread;
        const count = openCount(host);
        const latestComment = thread?.comments.reduce(
          (a, c) => (c.createdAt >= a.createdAt ? c : a),
          thread.comments[0]!,
        );
        const lifted = spot.sectionId === openHere;
        const what = section ? kindLabel(section.kind) : 'this section';
        const label =
          count > 0 && latestComment
            ? `${count} ${count === 1 ? 'comment' : 'comments'} on ${what}, latest from ${latestComment.authorName}`
            : `Comments on ${what}`;
        return (
          <button
            key={spot.sectionId}
            type="button"
            data-comment-trigger=""
            data-toolbar-obstacle=""
            data-section-pin={spot.sectionId}
            {...(lifted ? { 'data-thread-anchor': spot.sectionId } : {})}
            aria-label={label}
            aria-expanded={lifted}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              props.onToggle(spot.sectionId);
            }}
            className="pointer-events-auto absolute left-0 origin-top-left rounded-full outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 [@media(pointer:coarse)]:p-2"
            style={{
              top: tops[i],
              transform: `scale(${1 / zoom}) translateX(${inside ? 'calc(-100% - 6px)' : '-50%'})`,
            }}
          >
            <span
              className={`relative flex items-center justify-center rounded-full rounded-bl-[4px] border-2 border-white text-[11px] font-semibold leading-none text-white shadow-[0_2px_6px_rgb(15_23_42/0.28)] transition-transform duration-150 ease-out motion-reduce:transition-none dark:border-slate-900 ${
                lifted
                  ? 'scale-110 ring-2 ring-cyan-500 ring-offset-1 dark:ring-offset-slate-900'
                  : ''
              }`}
              style={{
                width: PIN_PX,
                height: PIN_PX,
                background: latestComment ? latestComment.authorColor : '#0e7490',
              }}
            >
              {latestComment ? (
                <span aria-hidden>{initialsOf(latestComment.authorName, '?')}</span>
              ) : (
                <Bubble aria-hidden />
              )}
              {count > 1 ? (
                <span
                  aria-hidden
                  className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-900 px-1 text-[10px] font-semibold text-white ring-2 ring-white dark:bg-white dark:text-slate-900 dark:ring-slate-900"
                >
                  <span className="text-optical-centre">{count}</span>
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
