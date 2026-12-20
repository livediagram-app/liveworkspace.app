// The site editor's chrome, drawn for the marketing scenes as livesite/docs/specs/004-interface-design/
// site-editor.md lays it out: floating pills over a dotted canvas, the brand and the site's name top left, the tool
// palette top centre, collaborators, Preview and Publish top right, the tab strip and zoom along the foot. One SVG
// stage (STAGE_W by STAGE_H), so a scene scales to any width with nothing to reflow; light and dark through the
// page's appearance.

import type { CSSProperties, ReactNode } from 'react';
import { capBandBaselineY } from '@liveworkspace/icons';
import { BrandMark } from '@livesite/ui';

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

export function Panel({
  x,
  y,
  w,
  h,
  title,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  children?: ReactNode;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height={h} rx={14} className={PANEL} strokeWidth={1} filter="url(#ss-lift)" />
      <text x={16} y={28} fontSize={13} fontWeight={650} className={INK}>
        {title}
      </text>
      {children}
    </g>
  );
}

/** A tool's glyph in the palette, drawn in a 16 by 16 box. */
function ToolGlyph({ tool }: { tool: string }) {
  const s = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  switch (tool) {
    case 'Select':
      return <path d="M4 2 L4 13 L7 10 L9.5 14.5 L11.3 13.6 L8.8 9.2 L12.8 9 Z" {...s} />;
    case 'Section':
      return (
        <g {...s}>
          <rect x="2" y="2.5" width="12" height="4" rx="1" />
          <rect x="2" y="9.5" width="12" height="4" rx="1" />
        </g>
      );
    case 'Text':
      return <path d="M3 3.5 H13 M8 3.5 V13.5" {...s} />;
    case 'Image':
      return (
        <g {...s}>
          <rect x="2" y="3" width="12" height="10" rx="1.5" />
          <path d="M3.5 11.5 L7 8 L9.5 10.5 L11 9 L13 11" />
        </g>
      );
    case 'Shape':
      return <rect x="3" y="3" width="10" height="10" rx="2" {...s} />;
    case 'Component':
      return (
        <path
          d="M8 1.8 L10.5 4.3 L8 6.8 L5.5 4.3 Z M8 9.2 L10.5 11.7 L8 14.2 L5.5 11.7 Z M4.3 5.5 L6.8 8 L4.3 10.5 L1.8 8 Z M11.7 5.5 L14.2 8 L11.7 10.5 L9.2 8 Z"
          {...s}
        />
      );
    default:
      return <path d="M3 3.5 H13 V10.5 H8 L5 13 V10.5 H3 Z" {...s} />;
  }
}

const TOOLS = ['Select', 'Section', 'Text', 'Image', 'Shape', 'Component', 'Comment'];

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

/** The canvas and the chrome every scene shares; the scene's own frames and panels go in `children`. */
export function SceneChrome({
  siteName,
  children,
  publish,
  tool = 'Select',
}: {
  siteName: string;
  children: ReactNode;
  /** Publish's own beat: a press (the hero's last step), else drawn at rest. */
  publish?: { press: number };
  tool?: string;
}) {
  return (
    <>
      <defs>
        <pattern id="ss-dots" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" className="fill-slate-300 dark:fill-slate-800" />
        </pattern>
        <filter id="ss-lift" x="-10%" y="-10%" width="120%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="4" floodColor="#0f172a" floodOpacity="0.08" />
        </filter>
        <filter id="ss-frame" x="-5%" y="-5%" width="110%" height="110%">
          <feDropShadow dx="0" dy="6" stdDeviation="9" floodColor="#0f172a" floodOpacity="0.12" />
        </filter>
      </defs>
      <rect width={STAGE_W} height={STAGE_H} className="fill-slate-100 dark:fill-slate-950" />
      <rect width={STAGE_W} height={STAGE_H} fill="url(#ss-dots)" />

      {children}

      {/* Top left: the brand pill and menu, then the site's name. */}
      <Pill x={16} y={14} w={250}>
        <svg x={12} y={9} width={22} height={22} overflow="visible">
          <BrandMark />
        </svg>
        <text x={40} y={25} fontSize={14} fontWeight={650} className={INK}>
          livesite
        </text>
        <line x1={102} x2={102} y1={11} y2={29} className={HAIRLINE} />
        <text x={114} y={25} fontSize={13} fontWeight={550} className={INK}>
          {siteName}
        </text>
      </Pill>

      {/* Top centre: the tool palette. */}
      <Pill x={STAGE_W / 2 - 139} y={14} w={278}>
        {TOOLS.map((name, i) => (
          <g key={name} transform={`translate(${12 + i * 37} 6)`}>
            {name === tool ? <rect width={32} height={28} rx={9} className={BRAND_SOFT} /> : null}
            <g
              transform="translate(8 6)"
              className={
                name === tool
                  ? 'text-brand-700 dark:text-brand-300'
                  : 'text-slate-600 dark:text-slate-300'
              }
            >
              <ToolGlyph tool={name} />
            </g>
          </g>
        ))}
      </Pill>

      {/* Top right: who is here, Preview and Publish. */}
      <Pill x={STAGE_W - 286} y={14} w={270}>
        <Avatar x={24} y={20} initials="PK" color="#d97706" />
        <Avatar x={44} y={20} initials="SW" color="#7c3aed" />
        <text x={102} y={25} fontSize={13} fontWeight={550} className={INK}>
          Preview
        </text>
        <g
          className={publish ? 'ss-a ss-press' : undefined}
          style={publish ? at(publish.press) : undefined}
        >
          <rect x={170} y={5} width={92} height={30} rx={15} className={BRAND} />
          <text x={216} y={25} fontSize={13} fontWeight={650} textAnchor="middle" fill="#ffffff">
            Publish
          </text>
        </g>
      </Pill>

      {/* Bottom: the tab strip and zoom. */}
      <Pill x={16} y={STAGE_H - 50} w={120} h={36}>
        <rect
          x={6}
          y={6}
          width={74}
          height={24}
          rx={8}
          className="fill-white stroke-brand-400 dark:fill-slate-900"
          strokeWidth={1}
        />
        <text x={43} y={22} fontSize={12} fontWeight={600} textAnchor="middle" className={INK}>
          Site
        </text>
        <text x={100} y={23} fontSize={16} textAnchor="middle" className={MUTED}>
          +
        </text>
      </Pill>
      <Pill x={STAGE_W - 128} y={STAGE_H - 50} w={112} h={36}>
        <text x={20} y={23} fontSize={15} textAnchor="middle" className={MUTED}>
          −
        </text>
        <text x={56} y={23} fontSize={12} fontWeight={600} textAnchor="middle" className={INK}>
          36%
        </text>
        <text x={92} y={23} fontSize={15} textAnchor="middle" className={MUTED}>
          +
        </text>
      </Pill>
    </>
  );
}
