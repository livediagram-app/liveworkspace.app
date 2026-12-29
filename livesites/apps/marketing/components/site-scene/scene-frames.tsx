// A page on the scene's canvas at one breakpoint, as the site editor draws it
// (livesites/docs/specs/004-interface-design/site-editor.md "The canvas"): one frame, Fit across the room between the
// Pages sidebar and the right panel's lane at the largest zoom that fits its width and never over 100%, its top just
// under the toolbar, a quiet line over it naming the page and the device ("Home · Desktop"), and at Desktop the
// fold's dashed line where a 900-high window ends. The page runs on below the stage, as a page scrolls in the editor.

import type { CSSProperties, ReactNode } from 'react';
import { sitePage, type PageAnchors } from '../site-mock/SiteFrame';
import {
  BREAKPOINT_WIDTH,
  DEVICE_NAME,
  type Breakpoint,
  type ExampleSite,
  type SiteTheme,
} from '../site-mock/sites';
import { at, BRAND_INK, INK, MUTED, ROOM, STAGE_H, UI } from './scene-kit';

export type FrameLayout = {
  bp: Breakpoint;
  x: number;
  y: number;
  w: number;
  h: number;
  scale: number;
};

/** The window height the fold marks at Desktop, in the page's own px. */
const FOLD = 900;

/** Where Fit sets a breakpoint's frame in the room: as wide as it allows, never over 100%, centred. */
export function fitFrame(bp: Breakpoint): FrameLayout {
  const scale = Math.min(UI, ROOM.w / BREAKPOINT_WIDTH[bp]);
  const w = BREAKPOINT_WIDTH[bp] * scale;
  return { bp, x: ROOM.x + (ROOM.w - w) / 2, y: ROOM.y, w, h: STAGE_H - ROOM.y + 12, scale };
}

/** What a frame's page is drawn in: its Theme, and the hero's heading centred (an alignment set at Phone). */
export type PageLook = { theme?: SiteTheme; centreHeading?: boolean };

export type FrameOverlay = (frame: FrameLayout, anchors: PageAnchors) => ReactNode;

function OneFrame({
  id,
  site,
  route,
  frame,
  look,
  under,
  build,
  overlay,
}: {
  id: string;
  site: ExampleSite;
  route: string;
  frame: FrameLayout;
  look?: PageLook;
  under?: { look: PageLook; topClassName: string; delay: number };
  build?: number;
  overlay?: FrameOverlay;
}) {
  const page = sitePage(site, frame.bp, look?.theme, build, { centreHeading: look?.centreHeading });
  const clip = `${id}-${frame.bp}`;
  const fold = frame.y + FOLD * frame.scale;
  return (
    <g>
      <text x={frame.x} y={frame.y - 11} fontSize={12} className={MUTED}>
        <tspan fontWeight={600} className={INK}>
          {route}
        </tspan>
        <tspan dx={5}>·</tspan>
        <tspan dx={5}>{DEVICE_NAME[frame.bp]}</tspan>
      </text>
      <clipPath id={clip}>
        <rect x={frame.x} y={frame.y} width={frame.w} height={frame.h} />
      </clipPath>
      <rect
        x={frame.x}
        y={frame.y}
        width={frame.w}
        height={frame.h}
        fill="#ffffff"
        filter="url(#ss-frame)"
      />
      <g clipPath={`url(#${clip})`}>
        <g transform={`translate(${frame.x} ${frame.y}) scale(${frame.scale})`}>
          {under ? (
            <>
              <g>
                {
                  sitePage(site, frame.bp, under.look.theme, undefined, {
                    centreHeading: under.look.centreHeading,
                  }).body
                }
              </g>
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
      {frame.bp === 'desktop' && fold < STAGE_H ? (
        <g>
          <line
            x1={frame.x}
            x2={frame.x + frame.w}
            y1={fold}
            y2={fold}
            className="stroke-brand-600/50 dark:stroke-brand-400/50"
            strokeWidth={0.8}
            strokeDasharray="3 3"
          />
          <text
            x={frame.x + frame.w - 5}
            y={fold - 4}
            textAnchor="end"
            fontSize={10}
            fontWeight={600}
            className={BRAND_INK}
          >
            {FOLD}
          </text>
        </g>
      ) : null}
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
  look,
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
  /** How the page is drawn; `under` is the look it changes to, beneath it, shown as the top one fades. */
  look?: PageLook;
  under?: { look: PageLook; topClassName: string; delay: number };
  build?: number;
  /** Drawn over the frame, in its page units (a selection, a new section's line). */
  overlay?: FrameOverlay;
}) {
  const shown = (
    <OneFrame
      id={id}
      site={site}
      route={route}
      frame={fitFrame(bp)}
      look={look}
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
          look={look}
        />
      </g>
      <g className="ss-a ss-fade" style={at(from.at)}>
        {shown}
      </g>
    </>
  );
}
