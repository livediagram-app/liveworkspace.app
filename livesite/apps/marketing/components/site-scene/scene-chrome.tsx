// The site editor's chrome, drawn for the marketing scenes as livesite/docs/specs/004-interface-design/
// site-editor.md lays it out: the Pages sidebar down the left with the menu card (the brand mark, the site's name and the
// menu) as its top row, the site toolbar centred over the frame (Add Section and the Desktop, Tablet and Phone switch), the
// corner card at the top right (who is here, Share and Publish), joined to the right panel as its top row while the
// panel is open, and Undo, Redo, Style and Zoom at the bottom right. No tool palette, no tab strip, no bottom bar. One
// SVG stage (STAGE_W by STAGE_H), so a scene scales to any width with nothing to reflow; light and dark through the
// page's appearance.

import type { CSSProperties, ReactNode } from 'react';
import { capBandBaselineY } from '@liveworkspace/icons';
import { BrandMark } from '@livesite/ui';
import { BREAKPOINT_LABEL, type Breakpoint } from '../site-mock/sites';

export const STAGE_W = 1200;
export const STAGE_H = 700;

// The chrome's surfaces and words, the editor's slate in each appearance.
export const PANEL = 'fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700';
export const INK = 'fill-slate-800 dark:fill-slate-100';
export const MUTED = 'fill-slate-500 dark:fill-slate-400';
export const FAINT = 'fill-slate-100 dark:fill-slate-800';
export const HAIRLINE = 'stroke-slate-200 dark:stroke-slate-700';
// The brand: cyan, white words on its 600 step (5.4:1).
export const BRAND = 'fill-brand-600';
export const BRAND_SOFT = 'fill-brand-50 dark:fill-brand-950';
export const BRAND_INK = 'fill-brand-700 dark:fill-brand-300';
export const BRAND_LINE = 'stroke-brand-500';

/** The Pages sidebar, full height at the left; its first row is the menu card. */
export const SIDEBAR = { w: 232, row: 56 };
/** The right panel's lane, full height at the right; its first row is the corner card. */
export const LANE = { x: 944, w: STAGE_W - 944, row: 56 };
/**
 * The room between them, where Fit sets the frame: the same in every scene, as an Editor's Fit keeps the right
 * panel's lane free even while nothing is selected.
 */
export const ROOM = { x: SIDEBAR.w + 24, w: LANE.x - SIDEBAR.w - 48, y: 96 };

/** A delay for one beat of a scene's play (app/hero-scenes/site.css). */
export const at = (seconds: number): CSSProperties => ({ '--d': `${seconds}s` }) as CSSProperties;

export function Pill({
  x,
  y,
  w,
  h = 40,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  children?: ReactNode;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        width={w}
        height={h}
        rx={h / 2}
        className={PANEL}
        strokeWidth={1}
        filter="url(#ss-lift)"
      />
      {children}
    </g>
  );
}

export function Avatar({
  x,
  y,
  initials,
  color,
  r = 13,
}: {
  x: number;
  y: number;
  initials: string;
  color: string;
  r?: number;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill={color} className="stroke-white dark:stroke-slate-900" strokeWidth={2} />
      <text
        y={capBandBaselineY(0, r * 0.78)}
        textAnchor="middle"
        fontSize={r * 0.78}
        fontWeight={700}
        fill="#ffffff"
      >
        {initials}
      </text>
    </g>
  );
}

const STROKE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** A breakpoint's device, drawn in a 16 by 16 box. */
function DeviceGlyph({ bp }: { bp: Breakpoint }) {
  switch (bp) {
    case 'desktop':
      return <path d="M2 3 H14 V11 H2 Z M6 14 H10 M8 11 V14" {...STROKE} />;
    case 'tablet':
      return <rect x={3.5} y={2} width={9} height={12} rx={1.5} {...STROKE} />;
    case 'phone':
      return <rect x={5} y={2} width={6} height={12} rx={1.5} {...STROKE} />;
  }
}

const BREAKPOINTS: Breakpoint[] = ['desktop', 'tablet', 'phone'];
const SEGMENT_W = 88;

/**
 * The site toolbar, centred over the room: Add Section, then the breakpoint switch. With `from`, the switch starts on
 * that breakpoint and moves to `bp` at `at` (the press of 1, 2 or 3).
 */
function SiteToolbar({
  bp,
  from,
  addSection,
}: {
  bp: Breakpoint;
  from?: { bp: Breakpoint; at: number };
  addSection?: boolean;
}) {
  const w = 128 + SEGMENT_W * 3 + 8;
  const x = ROOM.x + ROOM.w / 2 - w / 2;
  const segment = (b: Breakpoint, className?: string, style?: CSSProperties) => (
    <rect
      key={`${b}-${className ?? ''}`}
      x={128 + BREAKPOINTS.indexOf(b) * SEGMENT_W}
      y={6}
      width={SEGMENT_W}
      height={28}
      rx={9}
      className={`${BRAND_SOFT} ${className ?? ''}`}
      style={style}
    />
  );
  return (
    <Pill x={x} y={14} w={w}>
      {addSection ? (
        <rect x={6} y={6} width={112} height={28} rx={9} className={BRAND_SOFT} />
      ) : null}
      <text x={20} y={25} fontSize={13} fontWeight={600} className={addSection ? BRAND_INK : INK}>
        <tspan fontSize={16} dy={1}>
          +
        </tspan>
        <tspan dx={6} dy={-1}>
          Add Section
        </tspan>
      </text>
      <line x1={123} x2={123} y1={11} y2={29} className={HAIRLINE} />
      {from ? (
        <>
          {segment(from.bp, 'ss-a ss-xout', at(from.at))}
          {segment(bp, 'ss-a ss-fade', at(from.at))}
        </>
      ) : (
        segment(bp)
      )}
      {BREAKPOINTS.map((b, i) => {
        const on = b === bp;
        return (
          <g key={b} transform={`translate(${128 + i * SEGMENT_W} 0)`}>
            <g
              transform="translate(12 12)"
              className={
                on ? 'text-brand-700 dark:text-brand-300' : 'text-slate-600 dark:text-slate-300'
              }
            >
              <DeviceGlyph bp={b} />
            </g>
            <text
              x={34}
              y={25}
              fontSize={12.5}
              fontWeight={on ? 650 : 500}
              className={on ? BRAND_INK : INK}
            >
              {BREAKPOINT_LABEL[b]}
            </text>
          </g>
        );
      })}
    </Pill>
  );
}

/** The corner card's contents, CORNER_W wide, right aligned at `right`: who is here, Share and Publish. */
const CORNER_W = 236;
function CornerActions({ right, publish }: { right: number; publish?: { press: number } }) {
  return (
    <g transform={`translate(${right - CORNER_W} 0)`}>
      <Avatar x={22} y={20} initials="PK" color="#d97706" />
      <Avatar x={42} y={20} initials="RH" color="#7c3aed" />
      <text x={78} y={25} fontSize={13} fontWeight={550} className={INK}>
        Share
      </text>
      <g
        className={publish ? 'ss-a ss-press' : undefined}
        style={publish ? at(publish.press) : undefined}
      >
        <rect x={136} y={5} width={92} height={30} rx={15} className={BRAND} />
        <text x={182} y={25} fontSize={13} fontWeight={650} textAnchor="middle" fill="#ffffff">
          Publish
        </text>
      </g>
    </g>
  );
}

/** A small glyph for the sidebar's foot, in a 16 by 16 box. */
function FootGlyph({ name }: { name: 'tools' | 'settings' | 'bell' | 'appearance' }) {
  switch (name) {
    case 'tools':
      return (
        <g {...STROKE}>
          <rect x={2} y={2} width={5} height={5} rx={1} />
          <rect x={9} y={2} width={5} height={5} rx={1} />
          <rect x={2} y={9} width={5} height={5} rx={1} />
          <rect x={9} y={9} width={5} height={5} rx={1} />
        </g>
      );
    case 'settings':
      return (
        <g {...STROKE}>
          <circle cx={8} cy={8} r={2.4} />
          <circle cx={8} cy={8} r={5.6} strokeDasharray="2.2 1.6" />
        </g>
      );
    case 'bell':
      return <path d="M4 11 V7.5 a4 4 0 0 1 8 0 V11 L13 12 H3 Z M6.6 14 H9.4" {...STROKE} />;
    case 'appearance':
      return (
        <g {...STROKE}>
          <circle cx={8} cy={8} r={5.6} />
          <path d="M8 2.4 V13.6 A5.6 5.6 0 0 0 8 2.4 Z" fill="currentColor" />
        </g>
      );
  }
}

/** The Pages sidebar's frame: the menu card as its top row, then `children` (the site map), then its foot. */
function PagesSidebar({ siteName, children }: { siteName: string; children: ReactNode }) {
  const w = SIDEBAR.w;
  return (
    <g>
      <path
        d={`M-1 -1 H${w - 16} Q${w} -1 ${w} 15 V${STAGE_H + 1} H-1 Z`}
        className={PANEL}
        strokeWidth={1}
        filter="url(#ss-side)"
      />
      {/* The menu card, its first row: the brand, the site's name and the menu. */}
      <svg x={16} y={17} width={22} height={22} overflow="visible">
        <BrandMark />
      </svg>
      <text x={48} y={33} fontSize={14} fontWeight={650} className={INK}>
        {siteName}
      </text>
      <g className="text-slate-500 dark:text-slate-400" transform={`translate(${w - 34} 20)`}>
        <path d="M2 4 H14 M2 8 H14 M2 12 H14" {...STROKE} />
      </g>
      <line x1={0} x2={w} y1={SIDEBAR.row} y2={SIDEBAR.row} className={HAIRLINE} />
      {children}
      {/* Its foot: Add Page, then the editor's own controls. */}
      <line x1={0} x2={w} y1={STAGE_H - 104} y2={STAGE_H - 104} className={HAIRLINE} />
      <text x={20} y={STAGE_H - 74} fontSize={12.5} fontWeight={600} className={BRAND_INK}>
        <tspan fontSize={15} dy={1}>
          +
        </tspan>
        <tspan dx={6} dy={-1}>
          Add Page
        </tspan>
      </text>
      {(['tools', 'settings', 'bell', 'appearance'] as const).map((name, i) => (
        <g
          key={name}
          transform={`translate(${20 + i * 36} ${STAGE_H - 44})`}
          className="text-slate-500 dark:text-slate-400"
        >
          <FootGlyph name={name} />
        </g>
      ))}
    </g>
  );
}

/** The canvas and the chrome every scene shares; the scene's own frame goes in `children`. */
export function SceneChrome({
  siteName,
  children,
  pages,
  bp,
  from,
  zoom,
  fromZoom,
  right,
  publish,
  addSection,
  style,
}: {
  siteName: string;
  /** The frame (and anything drawn over it). */
  children: ReactNode;
  /** The Pages sidebar's site map. */
  pages: ReactNode;
  /** The breakpoint shown; with `from`, the one the switch moves from at `from.at`. */
  bp: Breakpoint;
  from?: { bp: Breakpoint; at: number };
  /** The zoom the frame is drawn at, as the bottom-right readout says it. */
  zoom: number;
  /** With `from`, the zoom the readout says before the switch. */
  fromZoom?: number;
  /** The right panel's contents, docked in the lane; with `appear`, it opens at that beat (a selection). */
  right?: { panel: ReactNode; appear?: number };
  /** Publish's own beat: a press (the hero's last step), else drawn at rest. */
  publish?: { press: number };
  /** Add Section open (the Section Library in the right panel). */
  addSection?: boolean;
  /** Style open (in the right panel). */
  style?: boolean;
}) {
  const cluster = { w: 262, h: 40 };
  return (
    <>
      <defs>
        <pattern id="ss-dots" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" className="fill-slate-300 dark:fill-slate-800" />
        </pattern>
        <filter id="ss-lift" x="-10%" y="-10%" width="120%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="4" floodColor="#0f172a" floodOpacity="0.08" />
        </filter>
        <filter id="ss-side" x="-10%" y="-5%" width="120%" height="110%">
          <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.07" />
        </filter>
        <filter id="ss-frame" x="-5%" y="-5%" width="110%" height="110%">
          <feDropShadow dx="0" dy="6" stdDeviation="9" floodColor="#0f172a" floodOpacity="0.12" />
        </filter>
      </defs>
      <rect width={STAGE_W} height={STAGE_H} className="fill-slate-100 dark:fill-slate-950" />
      <rect width={STAGE_W} height={STAGE_H} fill="url(#ss-dots)" />

      {children}

      <PagesSidebar siteName={siteName}>{pages}</PagesSidebar>

      <SiteToolbar bp={bp} from={from} addSection={addSection} />

      {/* Top right: the corner card on its own, or the right panel's top row while it is open. */}
      {right ? (
        <g
          className={right.appear === undefined ? undefined : 'ss-a ss-fade'}
          style={right.appear === undefined ? undefined : at(right.appear)}
        >
          <path
            d={`M${LANE.x + 16} -1 H${STAGE_W + 1} V${STAGE_H + 1} H${LANE.x} V15 Q${LANE.x} -1 ${LANE.x + 16} -1 Z`}
            className={PANEL}
            strokeWidth={1}
            filter="url(#ss-side)"
          />
          <g transform="translate(0 8)">
            <CornerActions right={STAGE_W - 8} publish={publish} />
          </g>
          <line x1={LANE.x} x2={STAGE_W} y1={LANE.row} y2={LANE.row} className={HAIRLINE} />
          <g transform={`translate(${LANE.x} ${LANE.row})`}>{right.panel}</g>
        </g>
      ) : null}
      {!right || right.appear !== undefined ? (
        <g
          className={right ? 'ss-a ss-xout' : undefined}
          style={right?.appear === undefined ? undefined : at(right.appear)}
        >
          <Pill x={STAGE_W - 16 - CORNER_W} y={14} w={CORNER_W}>
            <CornerActions right={CORNER_W} publish={right ? undefined : publish} />
          </Pill>
        </g>
      ) : null}

      {/* Bottom right: Undo and Redo, Style, Zoom; left of the right panel's lane. */}
      <Pill
        x={(right ? LANE.x : STAGE_W) - 16 - cluster.w}
        y={STAGE_H - 16 - cluster.h}
        w={cluster.w}
        h={cluster.h}
      >
        <g className="text-slate-600 dark:text-slate-300">
          <path d="M22 16 l-5 4 l5 4 M17 20 H28 a5 5 0 0 1 0 10 H25" {...STROKE} />
          <path d="M52 16 l5 4 l-5 4 M57 20 H46 a5 5 0 0 0 0 10 H49" {...STROKE} />
        </g>
        <line x1={72} x2={72} y1={11} y2={29} className={HAIRLINE} />
        {style ? <rect x={78} y={6} width={82} height={28} rx={9} className={BRAND_SOFT} /> : null}
        <g
          transform="translate(88 12)"
          className={
            style ? 'text-brand-700 dark:text-brand-300' : 'text-slate-600 dark:text-slate-300'
          }
        >
          <g {...STROKE}>
            <path d="M8 1.6 a6.4 6.4 0 1 0 0 12.8 c1.2 0 1.6 -0.8 1.2 -1.8 c-0.5 -1.1 0.2 -2.2 1.4 -2.2 h1.6 a2.4 2.4 0 0 0 2.4 -2.4 C14.6 4.4 11.6 1.6 8 1.6 Z" />
          </g>
          <circle cx={5} cy={7} r={1.1} fill="currentColor" />
          <circle cx={8.5} cy={4.8} r={1.1} fill="currentColor" />
        </g>
        <text x={112} y={25} fontSize={12.5} fontWeight={600} className={style ? BRAND_INK : INK}>
          Style
        </text>
        <line x1={166} x2={166} y1={11} y2={29} className={HAIRLINE} />
        <text x={184} y={26} fontSize={15} textAnchor="middle" className={MUTED}>
          −
        </text>
        {from && fromZoom !== undefined ? (
          <text
            x={213}
            y={25}
            fontSize={12}
            fontWeight={600}
            textAnchor="middle"
            className={`${INK} ss-a ss-xout`}
            style={at(from.at)}
          >
            {`${Math.round(fromZoom * 100)}%`}
          </text>
        ) : null}
        <text
          x={213}
          y={25}
          fontSize={12}
          fontWeight={600}
          textAnchor="middle"
          className={from && fromZoom !== undefined ? `${INK} ss-a ss-fade` : INK}
          style={from && fromZoom !== undefined ? at(from.at) : undefined}
        >
          {`${Math.round(zoom * 100)}%`}
        </text>
        <text x={242} y={26} fontSize={15} textAnchor="middle" className={MUTED}>
          +
        </text>
      </Pill>
    </>
  );
}
