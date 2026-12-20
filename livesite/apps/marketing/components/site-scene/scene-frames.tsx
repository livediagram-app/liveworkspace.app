// A page on the scene's canvas at one breakpoint, as the site editor draws it
// (livesite/docs/specs/004-interface-design/site-editor.md "The canvas"): one frame, Fit across the room between the
// Pages sidebar and the right panel's lane at the largest zoom that fits its width and never over 100%, its top just
// under the toolbar, and over it a quiet line naming the page, the breakpoint and its width ("Home · Desktop 1440").
// The page runs on below the stage, as a page scrolls in the editor.

import type { CSSProperties, ReactNode } from 'react';
import { sitePage } from '../site-mock/SiteFrame';
import {
  BREAKPOINT_LABEL,
  BREAKPOINT_WIDTH,
  type Breakpoint,
  type ExampleSite,
  type SiteTheme,
} from '../site-mock/sites';
import { at, BRAND_INK, INK, MUTED, ROOM, STAGE_H } from './scene-chrome';

export type FrameLayout = {
  bp: Breakpoint;
  x: number;
  y: number;
  w: number;
  h: number;
  scale: number;
};

/** Where Fit sets a breakpoint's frame in the room: as wide as it allows, never over 100%, centred. */
export function fitFrame(bp: Breakpoint): FrameLayout {
  const scale = Math.min(1, ROOM.w / BREAKPOINT_WIDTH[bp]);
  const w = BREAKPOINT_WIDTH[bp] * scale;
  return { bp, x: ROOM.x + (ROOM.w - w) / 2, y: ROOM.y, w, h: STAGE_H - ROOM.y + 12, scale };
}

function OneFrame({
  id,
  site,
  route,
  frame,
  theme,
  under,
  build,
  overlay,
}: {
  id: string;
  site: ExampleSite;
  route: string;
  frame: FrameLayout;
  theme?: SiteTheme;
  under?: { theme: SiteTheme; topClassName: string; delay: number };
  build?: number;
  overlay?: (frame: FrameLayout, anchors: { list: number; band: number }) => ReactNode;
}) {
  const page = sitePage(site, frame.bp, theme, build);
  const clip = `${id}-${frame.bp}`;
  return (
    <g>
      <text x={frame.x} y={frame.y - 10} fontSize={12} className={MUTED}>
        <tspan fontWeight={650} className={INK}>
          {route}
        </tspan>
        <tspan dx={4}>·</tspan>
        <tspan dx={4} fontWeight={600} className={BRAND_INK}>
          {`${BREAKPOINT_LABEL[frame.bp]} ${BREAKPOINT_WIDTH[frame.bp]}`}
        </tspan>
      </text>
      <clipPath id={clip}>
        <rect x={frame.x} y={frame.y} width={frame.w} height={frame.h} rx={8} />
      </clipPath>
      <rect
        x={frame.x}
        y={frame.y}
        width={frame.w}
        height={frame.h}
        rx={8}
        fill="#ffffff"
        filter="url(#ss-frame)"
      />
      <g clipPath={`url(#${clip})`}>
        <g transform={`translate(${frame.x} ${frame.y}) scale(${frame.scale})`}>
          {under ? (
            <>
              <g>{sitePage(site, frame.bp, under.theme).body}</g>
              <g
                className={under.topClassName}
                style={{ '--d': `${under.delay}s` } as CSSProperties}
              >
                {page.body}
              </g>
            </>
          ) : (
            page.body
          )}
          {overlay?.(frame, page.anchors)}
        </g>
      </g>
    </g>
  );
}

/**
 * The page at `bp`. With `from`, the frame starts at that breakpoint and the switch shows `bp` at `from.at`: the one
 * fades as the other comes, the way 1, 2 or 3 changes the frame (its resting frame is `bp`).
 */
export function PageFrame({
  id,
  site,
  route = 'Home',
  bp = 'desktop',
  from,
  theme,
  under,
  build,
  overlay,
}: {
  /** Unique on the page: the frame's clip path is named from it. */
  id: string;
  site: ExampleSite;
  route?: string;
  bp?: Breakpoint;
  from?: { bp: Breakpoint; at: number };
  /** The Theme drawn; `under` is the one it changes to, beneath it, shown as the top one fades. */
  theme?: SiteTheme;
  under?: { theme: SiteTheme; topClassName: string; delay: number };
  build?: number;
  /** Drawn over the frame, in its page units (a selection, a new section's line). */
  overlay?: (frame: FrameLayout, anchors: { list: number; band: number }) => ReactNode;
}) {
  const shown = (
    <OneFrame
      id={id}
      site={site}
      route={route}
      frame={fitFrame(bp)}
      theme={theme}
      under={under}
      build={build}
      overlay={overlay}
    />
  );
  if (!from) return shown;
  return (
    <>
      <g className="ss-a ss-xout" style={at(from.at)}>
        <OneFrame
          id={`${id}-from`}
          site={site}
          route={route}
          frame={fitFrame(from.bp)}
          theme={theme}
        />
      </g>
      <g className="ss-a ss-fade" style={at(from.at)}>
        {shown}
      </g>
    </>
  );
}
