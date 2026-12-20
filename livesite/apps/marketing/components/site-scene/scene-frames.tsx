// A page on the scene's canvas at its three breakpoints, side by side and top aligned, each frame labelled with
// its route's title and its breakpoint's name and width, as the site editor lays a page out
// (livesite/docs/specs/004-interface-design/site-editor.md "The canvas"). The frame last clicked is the one being
// edited: its label is in the brand colour.

import type { CSSProperties, ReactNode } from 'react';
import { sitePage } from '../site-mock/SiteFrame';
import {
  BREAKPOINT_LABEL,
  BREAKPOINT_WIDTH,
  type Breakpoint,
  type ExampleSite,
  type SiteTheme,
} from '../site-mock/sites';
import { BRAND_INK, INK, MUTED } from './scene-chrome';

const ORDER: Breakpoint[] = ['desktop', 'tablet', 'phone'];
const GAP = 18;

export type FrameLayout = {
  bp: Breakpoint;
  x: number;
  y: number;
  w: number;
  h: number;
  scale: number;
};

/** Where each breakpoint's frame sits when a page spans `width` from `x`, its frames `height` tall. */
export function frameLayout(x: number, y: number, width: number, height: number): FrameLayout[] {
  const total = BREAKPOINT_WIDTH.desktop + BREAKPOINT_WIDTH.tablet + BREAKPOINT_WIDTH.phone;
  const scale = (width - GAP * 2) / total;
  let left = x;
  return ORDER.map((bp) => {
    const w = BREAKPOINT_WIDTH[bp] * scale;
    const frame = { bp, x: left, y, w, h: height, scale };
    left += w + GAP;
    return frame;
  });
}

export function PageFrames({
  id,
  site,
  route = 'Home',
  layout,
  editing = 'desktop',
  theme,
  under,
  build,
  overlay,
}: {
  /** Unique on the page: the frames' clip paths are named from it. */
  id: string;
  site: ExampleSite;
  route?: string;
  layout: FrameLayout[];
  editing?: Breakpoint;
  /** The Theme drawn; `under` is the one it changes to, beneath it, shown as the top one fades. */
  theme?: SiteTheme;
  under?: { theme: SiteTheme; topClassName: string; delay: number };
  build?: number;
  /** Drawn over a frame, in that frame's page units (a selection, an override dot, a new section's line). */
  overlay?: (frame: FrameLayout, anchors: { list: number; band: number }) => ReactNode;
}) {
  return (
    <>
      {layout.map((frame) => {
        const page = sitePage(site, frame.bp, theme, build);
        const clip = `${id}-${frame.bp}`;
        const label = `${BREAKPOINT_LABEL[frame.bp]} · ${BREAKPOINT_WIDTH[frame.bp]}`;
        return (
          <g key={frame.bp}>
            <text x={frame.x} y={frame.y - 9} fontSize={12} className={MUTED}>
              <tspan fontWeight={650} className={INK}>
                {route}
              </tspan>
              <tspan
                dx={6}
                className={frame.bp === editing ? BRAND_INK : undefined}
                fontWeight={frame.bp === editing ? 600 : undefined}
              >
                {label}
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
      })}
    </>
  );
}
