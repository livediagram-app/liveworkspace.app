// livesites's editor chrome as the help draws it (livesites/docs/specs/004-interface-design/site-editor.md "The chrome",
// built as livesites/docs/specs/004-interface-design/blueprints/site-editor-chrome.md says): one page at one breakpoint
// in the middle; the Pages sidebar down the left, headed by the mark, the site's name and the menu, the site map its
// body, Add Page and Collapse Pages pinned in a row under it, then Tools, Settings, Send Feedback, the bell and Light
// and Dark; the site toolbar centred at the top (the device selector at its left, the section galleries, More,
// Describe's wand and Preview Dark); Share and Sign In at the top right, heading the right panel while it is open; and
// Undo and Redo, Style and the zoom at the bottom right. No tab bar and no bottom bar: a site has one tab.
//
// Drawn in base units about a third of the real editor's CSS pixels (a 1440 x 900 window is about 470 x 225 with the
// words nudged up to stay legible); a scene scales a piece up as it needs. Built from the shared help-site kit and
// livedesign's chrome cards and glyphs, which the fork's editor still wears, in their colour classes, so each reads
// in light and dark.

import type { ReactNode } from 'react';
import { Label, Lift } from '@liveworkspace/help-site/art/primitives';
import {
  Card,
  HAIR,
  VDivider,
  textW,
} from '@/editions/livedesign/components/illustrations/editor-chrome';
import {
  Glyph,
  INK,
  LogoCube,
  type GlyphName,
} from '@/editions/livedesign/components/illustrations/editor-glyphs';
import { DEVICE_NAME, type Breakpoint } from './site-art';

export { DEVICE_NAME };

/** The height of the top row's cards (the toolbar, the corner card) and of the sidebars' joined first row. */
export const ROW_H = 22;
/** The Pages sidebar's and the right panel's width, in base units. */
export const SIDEBAR_W = 104;
export const PANEL_W = 104;

// --- Glyphs the fork's kit does not have --------------------------------------------------------------------------

type SiteGlyphName =
  | 'plus'
  | 'house'
  | 'page'
  | 'eyeOff'
  | 'collapse'
  | 'smiley'
  | 'previewDark'
  | 'tablet'
  | 'phone'
  | 'shuffle'
  | 'close'
  | 'chevron'
  | 'chevronDown'
  | 'sparkles'
  | 'layers'
  | 'quote'
  | 'wand';

/** One of livesites's own chrome glyphs (lucide in apps/live), centred at (x, y), about 10 units across at s = 1. */
export function SiteGlyph({
  name,
  x,
  y,
  s = 1,
  brand = false,
}: {
  name: SiteGlyphName | GlyphName;
  x: number;
  y: number;
  s?: number;
  brand?: boolean;
}) {
  const p = brand ? { ...INK, className: 'stroke-brand-600' } : INK;
  let body: ReactNode;
  switch (name) {
    case 'plus':
      body = <path d="M0 -4.5 V4.5 M-4.5 0 H4.5" {...p} />;
      break;
    case 'house':
      body = <path d="M-4.5 -0.5 L0 -4.5 L4.5 -0.5 V4.5 H1.5 V1 H-1.5 V4.5 H-4.5 Z" {...p} />;
      break;
    case 'page':
      body = (
        <path d="M-3.5 -4.5 H1.5 L3.5 -2.5 V4.5 H-3.5 Z M-1.5 -0.5 H1.5 M-1.5 2 H1.5" {...p} />
      );
      break;
    case 'eyeOff':
      body = (
        <>
          <path d="M-5 0 Q0 -5.5 5 0 Q0 5.5 -5 0 Z" {...p} />
          <circle cx={0} cy={0} r={1.6} {...p} />
          <path d="M-4.5 -4.5 L4.5 4.5" {...p} />
        </>
      );
      break;
    case 'collapse':
      body = (
        <>
          <rect x={-4.5} y={-4.5} width={9} height={9} rx={1.2} {...p} />
          <path d="M-1.5 -4.5 V4.5 M2.2 -1.6 L0.6 0 L2.2 1.6" {...p} />
        </>
      );
      break;
    case 'smiley':
      body = (
        <>
          <circle cx={0} cy={0} r={4.6} {...p} />
          <path d="M-2.2 1.4 Q0 3.4 2.2 1.4 M-1.7 -1.4 V-1.2 M1.7 -1.4 V-1.2" {...p} />
        </>
      );
      break;
    case 'previewDark':
      body = (
        <>
          <path d="M1.5 -4.2 A4.4 4.4 0 1 0 4.4 1.2 A3.4 3.4 0 0 1 1.5 -4.2 Z" {...p} />
          <path d="M3.4 -4.6 V-3.6 M5 -2.8 H4.2" {...p} />
        </>
      );
      break;
    case 'tablet':
      body = (
        <>
          <rect x={-3.5} y={-4.5} width={7} height={9} rx={1} {...p} />
          <path d="M-0.5 3 H0.5" {...p} />
        </>
      );
      break;
    case 'phone':
      body = (
        <>
          <rect x={-2.6} y={-4.5} width={5.2} height={9} rx={1} {...p} />
          <path d="M-0.4 3 H0.4" {...p} />
        </>
      );
      break;
    case 'shuffle':
      body = (
        <path
          d="M-5 -3 H-2.5 L2.5 3 H5 M-5 3 H-2.5 L-1 1.2 M1 -1.2 L2.5 -3 H5 M3.5 -4.5 L5 -3 L3.5 -1.5 M3.5 1.5 L5 3 L3.5 4.5"
          {...p}
        />
      );
      break;
    case 'close':
      body = <path d="M-3.5 -3.5 L3.5 3.5 M3.5 -3.5 L-3.5 3.5" {...p} />;
      break;
    case 'chevron':
      body = <path d="M-1.5 -3 L1.5 0 L-1.5 3" {...p} />;
      break;
    case 'chevronDown':
      body = <path d="M-2.6 -1.3 L0 1.3 L2.6 -1.3" {...p} />;
      break;
    case 'sparkles':
      body = (
        <path
          d="M-1 -4.5 L0 -1.5 L3 -0.5 L0 0.5 L-1 3.5 L-2 0.5 L-5 -0.5 L-2 -1.5 Z M3.5 -4.5 V-2.5 M2.5 -3.5 H4.5 M3.5 2.5 V4.5 M2.5 3.5 H4.5"
          {...p}
        />
      );
      break;
    case 'layers':
      body = (
        <path
          d="M0 -4.5 L4.8 -2 L0 0.5 L-4.8 -2 Z M-4.8 0.6 L0 3.1 L4.8 0.6 M-4.8 3 L0 5.5 L4.8 3"
          {...p}
        />
      );
      break;
    case 'quote':
      body = (
        <path
          d="M-4.5 -2.8 H-1.2 V0.4 Q-1.2 3.2 -3.8 3.8 M1.2 -2.8 H4.5 V0.4 Q4.5 3.2 1.9 3.8"
          {...p}
        />
      );
      break;
    case 'wand':
      body = (
        <path
          d="M-4.5 4.5 L2.2 -2.2 M0.8 -0.8 L2.2 0.6 M-1 -4.5 V-2.5 M-2 -3.5 H0 M3.8 -4.6 L4.2 -3.6 L5 -3.2 L4.2 -2.8 L3.8 -1.8 L3.4 -2.8 L2.6 -3.2 L3.4 -3.6 Z M3.5 2 V4 M2.5 3 H4.5"
          {...p}
        />
      );
      break;
    default:
      return <Glyph name={name} x={x} y={y} s={s} brand={brand} />;
  }
  return <g transform={`translate(${x} ${y})${s !== 1 ? ` scale(${s})` : ''}`}>{body}</g>;
}

// --- The Pages sidebar --------------------------------------------------------------------------------------------

/** A page in the site map: its title and route, its place in the navigation (or hidden from it), how deep it sits. */
export type MapPage = {
  title: string;
  route: string;
  /** Its place in the header's navigation; left out when the page is hidden from it. */
  nav?: number;
  depth?: 0 | 1;
  /** A collection route, filled by a connected section: marked with the source app's violet. */
  connected?: boolean;
};

export const HARBOUR_PAGES: MapPage[] = [
  { title: 'Home', route: '/', nav: 1 },
  { title: 'Menu', route: '/menu', nav: 2 },
  { title: 'Visit', route: '/visit', nav: 3 },
  { title: 'Journal', route: '/journal', nav: 4 },
  { title: 'Order', route: '/order', nav: 5 },
];

const ROW = 17;

/** The last part of a page's address, as the editor's rows show it (SiteMapList's routeTail): "/specials" for
 *  /menu/specials, "/journal/*" for a collection's /journal/[slug]. */
function routeTail(route: string): string {
  const parts = route.split('/').filter(Boolean);
  const last = parts[parts.length - 1];
  if (!last) return '/';
  if (last.startsWith('[') && parts.length > 1) return `/${parts[parts.length - 2]}/*`;
  return `/${last}`;
}
const MONO = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' };

/** The sidebar's joined first row: the mark, the site's name and the menu button, a hairline under it. */
function SidebarHead({ x, y, w, site }: { x: number; y: number; w: number; site: string }) {
  return (
    <g>
      <LogoCube x={x + 12} y={y + ROW_H / 2 + 3} s={0.82} />
      <Label x={x + 20} y={y + ROW_H / 2 + 3} size={6.5} weight={700} tone="strong">
        {site}
      </Label>
      <SiteGlyph name="menu" x={x + w - 12} y={y + ROW_H / 2 + 3} s={0.85} />
      <line
        x1={x + 6}
        y1={y + ROW_H + 6}
        x2={x + w - 6}
        y2={y + ROW_H + 6}
        className="stroke-slate-200"
        strokeWidth={HAIR}
      />
    </g>
  );
}

/** One row of the site map: the house or a page glyph, the title, and its route quiet at the right, as the editor's
 *  rows have it (no navigation marks). `current` is the page in the frame: the pale brand ground, the title in the
 *  accent, and its More where the route was. */
function MapRow({
  x,
  y,
  w,
  page,
  current,
}: {
  x: number;
  y: number;
  w: number;
  page: MapPage;
  current: boolean;
}) {
  const ind = (page.depth ?? 0) * 8;
  const home = page.route === '/';
  return (
    <g>
      {current && (
        <rect x={x + 3} y={y} width={w - 6} height={ROW - 2} rx={4} className="fill-brand-50" />
      )}
      {ind > 0 && (
        <line
          x1={x + 8}
          y1={y + 1}
          x2={x + 8}
          y2={y + ROW - 3}
          className="stroke-slate-200"
          strokeWidth={HAIR}
        />
      )}
      {page.connected ? (
        <circle cx={x + 12 + ind} cy={y + ROW / 2 - 1} r={2.8} className="fill-violet-400" />
      ) : (
        <SiteGlyph
          name={home ? 'house' : 'page'}
          x={x + 12 + ind}
          y={y + ROW / 2 - 1}
          s={0.72}
          brand={current}
        />
      )}
      <Label
        x={x + 20 + ind}
        y={y + ROW / 2 - 0.5}
        size={6.5}
        weight={current ? 600 : 500}
        tone={current ? 'accent' : 'strong'}
      >
        {page.title}
      </Label>
      {current ? (
        <SiteGlyph name="dots" x={x + w - 11} y={y + ROW / 2 - 1} s={0.7} />
      ) : home ? null : (
        <text
          x={x + w - 8}
          y={y + ROW / 2 - 0.5}
          fontSize={5}
          textAnchor="end"
          dominantBaseline="middle"
          className="fill-slate-500"
          style={MONO}
        >
          {routeTail(page.route)}
        </text>
      )}
    </g>
  );
}

/** The Pages sidebar, full height from (x, y): its outer corner square against the window, its inner top corner
 *  rounded. The site map lists `pages`, `current` (an index) highlighted; Add Page and Collapse Pages pinned in a row
 *  under the list; the editor's own controls at its foot. */
export function PagesSidebar({
  x = 0,
  y = 0,
  w = SIDEBAR_W,
  h,
  site = 'Harbour & Hearth',
  pages = HARBOUR_PAGES,
  current = 0,
  foot = true,
}: {
  x?: number;
  y?: number;
  w?: number;
  h: number;
  site?: string;
  pages?: MapPage[];
  current?: number;
  /** Draw the foot: the Add Page row and the controls (Tools, Settings, Send Feedback, the bell, Light and Dark). */
  foot?: boolean;
}) {
  const listY = y + 45;
  const footY = y + h - 17;
  const rowY = footY - 20;
  const addW = w - 12 - 4 - 13;
  return (
    <g>
      <Lift x={x} y={y} w={w} h={h} r={10} />
      <path
        d={`M${x} ${y} H${x + w - 10} a10 10 0 0 1 10 10 V${y + h} H${x} Z`}
        className="fill-white stroke-slate-200"
        strokeWidth={HAIR}
      />
      <SidebarHead x={x} y={y} w={w} site={site} />
      <Label x={x + 8} y={y + 37} size={6} weight={700} tone="strong">
        Pages
      </Label>
      <Label x={x + 8 + textW('Pages', 6) + 9} y={y + 37} size={5.5} weight={500} tone="muted">
        {String(pages.length)}
      </Label>
      {pages.map((page, i) => (
        <MapRow
          key={page.route}
          x={x}
          y={listY + i * ROW}
          w={w}
          page={page}
          current={i === current}
        />
      ))}
      {foot && (
        <g>
          <line
            x1={x}
            y1={rowY}
            x2={x + w}
            y2={rowY}
            className="stroke-slate-200"
            strokeWidth={HAIR}
          />
          <rect
            x={x + 6}
            y={rowY + 4}
            width={addW}
            height={13}
            rx={3.5}
            className="fill-white stroke-slate-200"
            strokeWidth={0.6}
          />
          <SiteGlyph
            name="plus"
            x={x + 6 + addW / 2 - textW('Add Page', 6) / 2 - 4}
            y={rowY + 10.5}
            s={0.55}
          />
          <Label
            x={x + 6 + addW / 2 + 3}
            y={rowY + 11}
            size={6}
            weight={500}
            anchor="middle"
            tone="strong"
          >
            Add Page
          </Label>
          <rect
            x={x + w - 6 - 13}
            y={rowY + 4}
            width={13}
            height={13}
            rx={3.5}
            className="fill-white stroke-slate-200"
            strokeWidth={0.6}
          />
          <SiteGlyph name="collapse" x={x + w - 6 - 6.5} y={rowY + 10.5} s={0.58} />
          <line
            x1={x}
            y1={footY}
            x2={x + w}
            y2={footY}
            className="stroke-slate-200"
            strokeWidth={HAIR}
          />
          {(['tools', 'settings', 'smiley', 'bell', 'monitor'] as const).map((g, i) => (
            <SiteGlyph key={g} name={g} x={x + 11 + i * ((w - 22) / 4)} y={footY + 8.5} s={0.7} />
          ))}
        </g>
      )}
    </g>
  );
}

// --- The top row ----------------------------------------------------------------------------------------------------

const TOOL_SIZE = 6.5;

const DEVICE_GLYPH: Record<Breakpoint, SiteGlyphName | GlyphName> = {
  desktop: 'monitor',
  tablet: 'tablet',
  phone: 'phone',
};
/** The galleries a window this size shows by name; the rest fold into More, as the editor's bar folds them. */
const GALLERIES: { name: string; glyph: SiteGlyphName | GlyphName }[] = [
  { name: 'Heroes', glyph: 'sparkles' },
  { name: 'Content', glyph: 'layers' },
];
const itemW = (name: string) => Math.round(5 + 7 + 3 + textW(name, TOOL_SIZE) + 5);
/** The device selector: one width whichever device it shows (the longest name's), its caret at its right end. */
const DEVICE_W = Math.round(5 + 7 + 3 + textW(DEVICE_NAME.tablet, TOOL_SIZE) * 1.12 + 4 + 5 + 4);
const GALLERIES_W = GALLERIES.reduce((a, g) => a + itemW(g.name), 0);
/** More, Describe's wand and Preview Dark, each a square. */
const SQUARE = 16;

/** The site toolbar's width: the device selector, the galleries and More, Describe and Preview Dark. */
export const TOOLBAR_W = 3 + DEVICE_W + 5 + GALLERIES_W + SQUARE + 5 + SQUARE * 2 + 2 + 3;

/** The site toolbar, top-left at (x, y): the device selector at its far left (`at`'s default device, on the brand
 *  tint, its name alone and a caret), the section galleries and More (its dots, as a narrower bar has it), then
 *  Describe's wand and Preview Dark. */
export function SiteToolbar({ x, y, at = 'desktop' }: { x: number; y: number; at?: Breakpoint }) {
  const mid = y + ROW_H / 2;
  const dw = DEVICE_W;
  const galX = x + 3 + DEVICE_W + 5;
  const moreX = galX + GALLERIES_W;
  const tailX = moreX + SQUARE + 5;
  return (
    <g>
      <Card x={x} y={y} w={TOOLBAR_W} h={ROW_H} r={7} />
      <rect x={x + 3} y={y + 3} width={dw} height={ROW_H - 6} rx={4} className="fill-brand-50" />
      <SiteGlyph name={DEVICE_GLYPH[at]} x={x + 3 + 9} y={mid} s={0.62} brand />
      <Label x={x + 3 + 16} y={mid + 0.5} size={TOOL_SIZE} weight={600} tone="accent">
        {DEVICE_NAME[at]}
      </Label>
      <SiteGlyph name="chevronDown" x={x + 3 + dw - 6} y={mid} s={0.6} brand />
      <VDivider x={galX - 2.5} y={y + 6} h={ROW_H - 12} />
      {GALLERIES.map((g, i) => {
        const left = galX + GALLERIES.slice(0, i).reduce((a, s) => a + itemW(s.name), 0);
        return (
          <g key={g.name}>
            <SiteGlyph name={g.glyph} x={left + 9} y={mid} s={0.62} />
            <Label x={left + 16} y={mid + 0.5} size={TOOL_SIZE} weight={500} tone="strong">
              {g.name}
            </Label>
          </g>
        );
      })}
      <SiteGlyph name="dots" x={moreX + SQUARE / 2} y={mid} s={0.68} />
      <VDivider x={tailX - 2.5} y={y + 6} h={ROW_H - 12} />
      <SiteGlyph name="wand" x={tailX + SQUARE / 2} y={mid} s={0.68} />
      <SiteGlyph name="previewDark" x={tailX + SQUARE + 2 + SQUARE / 2} y={mid} s={0.7} />
    </g>
  );
}

/** The corner card's width: Share and Sign In. */
export const CORNER_W = Math.round(
  8 + 7 + 3 + textW('Share', TOOL_SIZE) + 10 + 7 + 3 + textW('Sign In', TOOL_SIZE) + 8,
);

/** Share and Sign In, their right edge at `right`. `joined` drops the card's own frame, as it heads the open right
 *  panel. */
export function CornerCard({
  right,
  y,
  joined = false,
}: {
  right: number;
  y: number;
  joined?: boolean;
}) {
  const x = right - CORNER_W;
  const mid = y + ROW_H / 2;
  const signX = x + 8 + 7 + 3 + textW('Share', TOOL_SIZE) + 10;
  return (
    <g>
      {!joined && <Card x={x} y={y} w={CORNER_W} h={ROW_H} r={7} />}
      <SiteGlyph name="share" x={x + 11} y={mid} s={0.68} />
      <Label x={x + 18} y={mid + 0.5} size={TOOL_SIZE} weight={500} tone="body">
        Share
      </Label>
      <SiteGlyph name="signIn" x={signX + 3} y={mid} s={0.68} />
      <Label x={signX + 10} y={mid + 0.5} size={TOOL_SIZE} weight={500} tone="body">
        Sign In
      </Label>
    </g>
  );
}

// --- Bottom right -------------------------------------------------------------------------------------------------

const CLUSTER_H = 20;
const STYLE_W = Math.round(6 + 8 + 4 + textW('Style', TOOL_SIZE) + 7);
/** The cluster's width: Undo and Redo, Style, the zoom. */
export const CLUSTER_W = 38 + 4 + STYLE_W + 4 + 52;

/** The bottom-right cluster, its right edge at `right`: Undo | Redo, Style (`style` pressed, as while it is open),
 *  then the zoom (minus, the level, plus). */
export function StyleCluster({
  right,
  y,
  level = '57%',
  style = false,
  press,
}: {
  right: number;
  y: number;
  level?: string;
  style?: boolean;
  /** Outlines Undo or Redo, as while it is pressed. */
  press?: 'undo' | 'redo';
}) {
  const x = right - CLUSTER_W;
  const mid = y + CLUSTER_H / 2;
  const sx = x + 42;
  const zx = sx + STYLE_W + 4;
  return (
    <g>
      <Card x={x} y={y} w={38} h={CLUSTER_H} r={6} />
      <VDivider x={x + 19} y={y + 4} h={CLUSTER_H - 8} />
      <SiteGlyph name="undo" x={x + 9.5} y={mid} s={0.75} />
      <SiteGlyph name="redo" x={x + 28.5} y={mid} s={0.75} />
      {press && (
        <rect
          x={press === 'undo' ? x - 0.75 : x + 19.5}
          y={y - 0.75}
          width={19.25}
          height={CLUSTER_H + 1.5}
          rx={5.5}
          fill="none"
          className="stroke-brand-500"
          strokeWidth={1}
        />
      )}
      <Card x={sx} y={y} w={STYLE_W} h={CLUSTER_H} r={6} />
      {style && (
        <rect
          x={sx + 2}
          y={y + 2}
          width={STYLE_W - 4}
          height={CLUSTER_H - 4}
          rx={4.5}
          className="fill-brand-50"
        />
      )}
      <SiteGlyph name="palette" x={sx + 10} y={mid} s={0.75} brand={style} />
      <Label
        x={sx + 18}
        y={mid + 0.5}
        size={TOOL_SIZE}
        weight={style ? 600 : 500}
        tone={style ? 'accent' : 'strong'}
      >
        Style
      </Label>
      <Card x={zx} y={y} w={52} h={CLUSTER_H} r={6} />
      <path
        d={`M${zx + 7} ${mid} h5`}
        className="stroke-slate-600"
        strokeWidth={0.9}
        strokeLinecap="round"
      />
      <Label x={zx + 26} y={mid + 0.5} size={TOOL_SIZE} weight={500} anchor="middle" tone="strong">
        {level}
      </Label>
      <path
        d={`M${zx + 40} ${mid} h5 M${zx + 42.5} ${mid - 2.5} v5`}
        className="stroke-slate-600"
        strokeWidth={0.9}
        strokeLinecap="round"
      />
    </g>
  );
}

// --- Style in the right panel: site-chrome-style.tsx ----------------------------------------------------------

export { PRESETS, StylePanel } from './site-chrome-style';

// --- The frame --------------------------------------------------------------------------------------------------

/** The quiet line over the frame: the page in ink, then the device's name, no size ("Home · iPhone 17"). `device`
 *  defaults to `at`'s default device. */
export function PageLine({
  x,
  y,
  page,
  at = 'desktop',
  device,
  size = 6.5,
}: {
  x: number;
  y: number;
  page: string;
  at?: Breakpoint;
  device?: string;
  size?: number;
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      dominantBaseline="middle"
      style={{ fontFamily: 'system-ui, sans-serif' }}
    >
      <tspan className="fill-slate-800" fontWeight={600}>
        {page}
      </tspan>
      <tspan className="fill-slate-500" fontWeight={500}>
        {`  ·  ${device ?? DEVICE_NAME[at]}`}
      </tspan>
    </text>
  );
}
