// livesite's editor chrome as the help draws it (livesite/docs/specs/004-interface-design/site-editor.md "The chrome",
// built as livesite/docs/specs/004-interface-design/blueprints/site-editor-chrome.md says): one page at one breakpoint
// in the middle; the Pages sidebar down the left, headed by the mark, the site's name and the menu, its foot holding
// Tools, Settings, Send Feedback, the bell and Light and Dark; the site toolbar centred at the top (Add Section, the
// Desktop, Tablet and Phone switch, Preview Dark); Share and Sign In at the top right, heading the right panel while it
// is open; and Undo and Redo, Style and the zoom at the bottom right. No tab bar and no bottom bar.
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
import { BREAKPOINTS, type Breakpoint } from './site-art';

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
  | 'chevron';

/** One of livesite's own chrome glyphs (lucide in apps/live), centred at (x, y), about 10 units across at s = 1. */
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

/** One row of the site map: the house or a page, the title over its route, and the navigation number or the
 *  struck eye. `current` is the page in the frame: the pale brand ground, the title in the accent, and its More. */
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
  const right = x + w - (current ? 18 : 12);
  return (
    <g>
      {current && (
        <rect x={x + 3} y={y} width={w - 6} height={ROW - 1} rx={4} className="fill-brand-50" />
      )}
      {ind > 0 && (
        <line
          x1={x + 8}
          y1={y + 1}
          x2={x + 8}
          y2={y + ROW - 2}
          className="stroke-slate-200"
          strokeWidth={HAIR}
        />
      )}
      {page.connected ? (
        <circle cx={x + 12 + ind} cy={y + ROW / 2 - 0.5} r={2.8} className="fill-violet-400" />
      ) : (
        <SiteGlyph
          name={home ? 'house' : 'page'}
          x={x + 12 + ind}
          y={y + ROW / 2 - 0.5}
          s={0.72}
          brand={home || current}
        />
      )}
      <Label
        x={x + 20 + ind}
        y={y + 5.5}
        size={6.5}
        weight={600}
        tone={current ? 'accent' : page.nav ? 'strong' : 'body'}
      >
        {page.title}
      </Label>
      <text
        x={x + 20 + ind}
        y={y + 11.8}
        fontSize={5}
        dominantBaseline="middle"
        className="fill-slate-500"
        style={MONO}
      >
        {page.route}
      </text>
      {page.nav ? (
        <g>
          <circle cx={right} cy={y + ROW / 2 - 0.5} r={3.6} className="fill-slate-100" />
          <Label x={right} y={y + ROW / 2} size={4.8} weight={600} anchor="middle" tone="body">
            {String(page.nav)}
          </Label>
        </g>
      ) : (
        <SiteGlyph name="eyeOff" x={right} y={y + ROW / 2 - 0.5} s={0.6} />
      )}
      {current && <SiteGlyph name="dots" x={x + w - 9} y={y + ROW / 2 - 0.5} s={0.7} />}
    </g>
  );
}

/** The Pages sidebar, full height from (x, y): its outer corner square against the window, its inner top corner
 *  rounded. The site map lists `pages`, `current` (an index) highlighted; Add Page under them; the editor's own
 *  controls at its foot. */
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
  /** Draw the foot's controls (Tools, Settings, Send Feedback, the bell, Light and Dark). */
  foot?: boolean;
}) {
  const listY = y + 45;
  const addY = listY + pages.length * ROW + 3;
  const footY = y + h - 17;
  return (
    <g>
      <Lift x={x} y={y} w={w} h={h} r={10} />
      <path
        d={`M${x} ${y} H${x + w - 10} a10 10 0 0 1 10 10 V${y + h} H${x} Z`}
        className="fill-white stroke-slate-200"
        strokeWidth={HAIR}
      />
      <SidebarHead x={x} y={y} w={w} site={site} />
      <Label x={x + 8} y={y + 37} size={5.5} weight={700} tone="muted">
        {`PAGES · ${pages.length}`}
      </Label>
      <SiteGlyph name="plus" x={x + w - 22} y={y + 37} s={0.62} />
      <SiteGlyph name="collapse" x={x + w - 10} y={y + 37} s={0.62} />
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
      <SiteGlyph name="plus" x={x + 12} y={addY + 5} s={0.62} />
      <Label x={x + 20} y={addY + 5.5} size={6.5} weight={500} tone="body">
        Add Page
      </Label>
      {foot && (
        <g>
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
const SEG_ITEMS: { name: string; glyph: SiteGlyphName | GlyphName }[] = [
  { name: 'Desktop', glyph: 'monitor' },
  { name: 'Tablet', glyph: 'tablet' },
  { name: 'Phone', glyph: 'phone' },
];
const segW = (name: string) => Math.round(6 + 7 + 3 + textW(name, TOOL_SIZE) + 5);
const ADD_W = Math.round(6 + 7 + 3 + textW('Add Section', TOOL_SIZE) + 5);

/** The site toolbar's width: Add Section, a divider, the switch, a divider and Preview Dark. */
export const TOOLBAR_W =
  3 + ADD_W + 5 + SEG_ITEMS.reduce((a, s) => a + segW(s.name), 0) + 4 + 5 + 18 + 3;

/** The site toolbar, top-left at (x, y): Add Section, the Desktop, Tablet and Phone switch (`at` chosen) and
 *  Preview Dark. */
export function SiteToolbar({ x, y, at = 'desktop' }: { x: number; y: number; at?: Breakpoint }) {
  const mid = y + ROW_H / 2;
  const segX = x + 3 + ADD_W + 5;
  const lefts = SEG_ITEMS.map(
    (_, i) => segX + 2 + SEG_ITEMS.slice(0, i).reduce((a, s) => a + segW(s.name), 0),
  );
  const segEnd = segX + 4 + SEG_ITEMS.reduce((a, s) => a + segW(s.name), 0);
  const active = BREAKPOINTS.findIndex((b) => b.id === at);
  return (
    <g>
      <Card x={x} y={y} w={TOOLBAR_W} h={ROW_H} r={7} />
      <SiteGlyph name="plus" x={x + 3 + 9} y={mid} s={0.68} />
      <Label x={x + 3 + 16} y={mid + 0.5} size={TOOL_SIZE} weight={500} tone="strong">
        Add Section
      </Label>
      <VDivider x={segX - 2.5} y={y + 6} h={ROW_H - 12} />
      <rect
        x={segX}
        y={y + 3}
        width={segEnd - segX}
        height={ROW_H - 6}
        rx={4}
        className="fill-slate-100"
      />
      {SEG_ITEMS.map((s, i) => {
        const left = lefts[i] ?? segX;
        const on = i === active;
        return (
          <g key={s.name}>
            {on && (
              <rect
                x={left}
                y={y + 4.5}
                width={segW(s.name)}
                height={ROW_H - 9}
                rx={3.5}
                className="fill-white stroke-slate-200"
                strokeWidth={0.5}
              />
            )}
            <SiteGlyph name={s.glyph} x={left + 9} y={mid} s={0.62} />
            <Label
              x={left + 16}
              y={mid + 0.5}
              size={TOOL_SIZE}
              weight={on ? 600 : 500}
              tone={on ? 'strong' : 'body'}
            >
              {s.name}
            </Label>
          </g>
        );
      })}
      <VDivider x={segEnd + 2.5} y={y + 6} h={ROW_H - 12} />
      <SiteGlyph name="previewDark" x={segEnd + 14} y={mid} s={0.7} />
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
}: {
  right: number;
  y: number;
  level?: string;
  style?: boolean;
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

// --- Style in the right panel -------------------------------------------------------------------------------------

/** A preset: its name, its swatch, and the colours of its small live picture (drawn as they are in both
 *  appearances, since a preset's colours are what it is). */
type Preset = { name: string; ground: string; ink: string; accent: string; picture: string };

export const PRESETS: Preset[] = [
  {
    name: 'Warm Craft',
    ground: 'fill-orange-50',
    ink: 'fill-stone-800',
    accent: 'fill-orange-700',
    picture: 'fill-stone-800',
  },
  {
    name: 'Brutal',
    ground: 'fill-zinc-100',
    ink: 'fill-zinc-900',
    accent: 'fill-red-600',
    picture: 'fill-zinc-900',
  },
  {
    name: 'Gallery',
    ground: 'fill-white',
    ink: 'fill-neutral-800',
    accent: 'fill-neutral-900',
    picture: 'fill-neutral-900',
  },
  {
    name: 'Broadsheet',
    ground: 'fill-stone-100',
    ink: 'fill-stone-800',
    accent: 'fill-red-800',
    picture: 'fill-stone-900',
  },
];

/** One preset's tile: a small picture of the site's header and hero in its look, its swatch and name under it.
 *  `on` rings it, as the preset in use is. */
function PresetTile({
  x,
  y,
  w,
  preset,
  on,
}: {
  x: number;
  y: number;
  w: number;
  preset: Preset;
  on: boolean;
}) {
  const h = w * 0.55;
  return (
    <g>
      <g className="help-art-as-drawn">
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={3}
          className={`${preset.ground} stroke-slate-200`}
          strokeWidth={0.5}
        />
        <rect
          x={x + w / 2 - 6}
          y={y + 2.5}
          width={12}
          height={1.4}
          rx={0.7}
          className={preset.ink}
        />
        <rect
          x={x + 3.5}
          y={y + h * 0.36}
          width={w * 0.38}
          height={2.4}
          rx={1}
          className={preset.ink}
        />
        <rect
          x={x + 3.5}
          y={y + h * 0.36 + 3.6}
          width={w * 0.3}
          height={2.4}
          rx={1}
          className={preset.ink}
        />
        <rect
          x={x + 3.5}
          y={y + h * 0.36 + 8.5}
          width={8}
          height={2.6}
          rx={1.3}
          className={preset.accent}
        />
        <rect
          x={x + w * 0.56}
          y={y + h * 0.3}
          width={w * 0.36}
          height={h * 0.6}
          rx={1.5}
          className={preset.picture}
        />
        <circle cx={x + w * 0.74} cy={y + h * 0.6} r={w * 0.11} className="fill-white" />
        <circle cx={x + w * 0.73} cy={y + h * 0.6} r={w * 0.05} className={preset.accent} />
      </g>
      {on && (
        <rect
          x={x - 1.2}
          y={y - 1.2}
          width={w + 2.4}
          height={h + 2.4}
          rx={4}
          className="fill-none stroke-brand-500"
          strokeWidth={1.1}
        />
      )}
      <rect
        x={x + 1}
        y={y + h + 3.4}
        width={3.6}
        height={3.6}
        rx={0.8}
        className={`${preset.accent} stroke-slate-300 help-art-as-drawn`}
        strokeWidth={0.4}
      />
      <Label x={x + 7} y={y + h + 5.5} size={5.5} weight={500} tone="strong">
        {preset.name}
      </Label>
    </g>
  );
}

/** One Fine Tune row: a small picture of the site's own setting, the part's name over what it is now, a chevron. */
function FineTuneRow({
  x,
  y,
  w,
  name,
  now,
  picture,
}: {
  x: number;
  y: number;
  w: number;
  name: string;
  now: string;
  picture: ReactNode;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={17}
        rx={4}
        className="fill-white stroke-slate-200"
        strokeWidth={0.5}
      />
      <rect x={x + 3} y={y + 3} width={14} height={11} rx={2} className="fill-slate-50" />
      <g transform={`translate(${x + 10} ${y + 8.5})`}>{picture}</g>
      <Label x={x + 20} y={y + 5.8} size={5.2} weight={600} tone="strong">
        {name}
      </Label>
      <Label x={x + 20} y={y + 11.8} size={5} tone="muted">
        {now}
      </Label>
      <SiteGlyph name="chevron" x={x + w - 5} y={y + 8.5} s={0.55} />
    </g>
  );
}

/** The right panel holding Style, from (x, y), its outer corner square against the window and its inner top corner
 *  rounded: the corner card as its first row, the header with Shuffle and Close, the presets (Warm Craft in use), Keep
 *  While Shuffling and the Fine Tune rows. */
export function StylePanel({
  x,
  y = 0,
  w = PANEL_W,
  h,
}: {
  x: number;
  y?: number;
  w?: number;
  h: number;
}) {
  const pad = 7;
  const tileW = (w - pad * 2 - 6) / 2;
  const tileH = tileW * 0.55 + 10;
  const presetsY = y + 56;
  const keepY = presetsY + tileH * 2 + 6;
  const tuneY = keepY + 22;
  const chips = ['Type', 'Colours', 'Shape', 'Layout'];
  const chipX = chips.map(
    (_, i) => x + pad + chips.slice(0, i).reduce((a, c) => a + textW(c, 5) + 9, 0),
  );
  return (
    <g>
      <Lift x={x} y={y} w={w} h={h} r={10} />
      <path
        d={`M${x + w} ${y} H${x + 10} a10 10 0 0 0 -10 10 V${y + h} H${x + w} Z`}
        className="fill-white stroke-slate-200"
        strokeWidth={HAIR}
      />
      <CornerCard right={x + w - 2} y={y + 3} joined />
      <line
        x1={x + 6}
        y1={y + ROW_H + 6}
        x2={x + w - 6}
        y2={y + ROW_H + 6}
        className="stroke-slate-200"
        strokeWidth={HAIR}
      />
      <Label x={x + pad} y={y + 40} size={8} weight={700} tone="strong">
        Style
      </Label>
      <SiteGlyph name="shuffle" x={x + w - 44} y={y + 40} s={0.6} />
      <Label x={x + w - 39} y={y + 40.5} size={6} weight={500} tone="strong">
        Shuffle
      </Label>
      <circle cx={x + w - 9} cy={y + 40} r={5.5} className="fill-slate-100" />
      <SiteGlyph name="close" x={x + w - 9} y={y + 40} s={0.55} />
      <Label x={x + pad} y={presetsY - 6} size={5} weight={700} tone="muted">
        PRESETS
      </Label>
      {PRESETS.map((p, i) => (
        <PresetTile
          key={p.name}
          x={x + pad + (i % 2) * (tileW + 6)}
          y={presetsY + Math.floor(i / 2) * tileH}
          w={tileW}
          preset={p}
          on={i === 0}
        />
      ))}
      <Label x={x + pad} y={keepY} size={5.5} weight={500} tone="body">
        Keep While Shuffling
      </Label>
      {chips.map((c, i) => {
        const on = c === 'Layout';
        const cw = textW(c, 5) + 7;
        return (
          <g key={c}>
            <rect
              x={chipX[i]}
              y={keepY + 5}
              width={cw}
              height={9}
              rx={4.5}
              className={on ? 'fill-brand-50 stroke-brand-300' : 'fill-white stroke-slate-200'}
              strokeWidth={0.5}
            />
            <Label
              x={(chipX[i] ?? x) + cw / 2}
              y={keepY + 9.8}
              size={5}
              weight={on ? 600 : 500}
              anchor="middle"
              tone={on ? 'accent' : 'body'}
            >
              {c}
            </Label>
          </g>
        );
      })}
      <Label x={x + pad} y={tuneY} size={5} weight={700} tone="muted">
        FINE TUNE
      </Label>
      <FineTuneRow
        x={x + pad}
        y={tuneY + 5}
        w={w - pad * 2}
        name="Type"
        now="Fraunces with Inter"
        picture={
          <Label x={0} y={0.5} size={7} weight={700} anchor="middle" tone="strong">
            Aa
          </Label>
        }
      />
      <FineTuneRow
        x={x + pad}
        y={tuneY + 24}
        w={w - pad * 2}
        name="Colours"
        now="Accent locked"
        picture={
          <g className="help-art-as-drawn">
            <circle cx={-4} cy={0} r={2.6} className="fill-orange-700" />
            <circle
              cx={0}
              cy={0}
              r={2.6}
              className="fill-orange-50 stroke-slate-300"
              strokeWidth={0.4}
            />
            <circle cx={4} cy={0} r={2.6} className="fill-stone-800" />
          </g>
        }
      />
      <FineTuneRow
        x={x + pad}
        y={tuneY + 43}
        w={w - pad * 2}
        name="Dark Mode for Visitors"
        now="Off"
        picture={<SiteGlyph name="previewDark" x={0} y={0} s={0.6} />}
      />
      <FineTuneRow
        x={x + pad}
        y={tuneY + 62}
        w={w - pad * 2}
        name="Shape and Motion"
        now="Soft · Calm"
        picture={
          <rect
            x={-4.5}
            y={-3}
            width={9}
            height={6}
            rx={2}
            className="fill-none stroke-slate-500"
            strokeWidth={0.8}
          />
        }
      />
    </g>
  );
}

// --- The frame --------------------------------------------------------------------------------------------------

/** The quiet line over the frame: the page in ink, then the breakpoint and its width ("Home · Desktop 1440"). */
export function PageLine({
  x,
  y,
  page,
  at = 'desktop',
  size = 6.5,
}: {
  x: number;
  y: number;
  page: string;
  at?: Breakpoint;
  size?: number;
}) {
  const bp = BREAKPOINTS.find((b) => b.id === at)!;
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
        {`  ·  ${bp.name} ${bp.width}`}
      </tspan>
    </text>
  );
}
