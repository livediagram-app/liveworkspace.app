// The site editor itself, for the help articles every app shares (liveworkspace/docs/specs/017-help/help-centre.md
// "livesite"): undo and redo, following someone, live cursors, a teammate's selection and the devices. Drawn from
// livesite/docs/specs/004-interface-design/site-editor.md "The chrome" and "The canvas": the brand pill and menu at the
// top left, the site toolbar in the middle (Pages, Add Section, Theme, Shuffle, Show Tablet), Share and the account at
// the top right, a page drawn at Desktop, Tablet and Phone side by side, the corner controls and the tab strip. The
// livedesign scenes these articles used draw the fork's wireframe page, its palette strip and its Pages rail, none of
// which a site tab has.

import { Cursor, Label, Scene, TextBar } from '@liveworkspace/help-site/art/primitives';
import {
  BottomBar,
  Card,
  HAIR,
  VDivider,
} from '@/editions/livedesign/components/illustrations/editor-chrome';
import { Glyph } from '@/editions/livedesign/components/illustrations/editor-glyphs';
import {
  CommandIcon,
  HelpIcon,
  SearchOverlay,
} from '@liveworkspace/help-site/art/illustrations/search-panel-frame';
import { FrameLabel, SitePage, type Breakpoint, type PagePart } from '../site-art';

type Colour = 'brand' | 'emerald' | 'violet' | 'amber' | 'rose';

const BAR_H = 24;
const PILL_H = 25;

/** The site toolbar's names, in its order, with the width each takes at the art's size. */
const TOOLBAR: { name: string; w: number }[] = [
  { name: 'Pages', w: 40 },
  { name: 'Add Section', w: 66 },
  { name: 'Theme', w: 42 },
  { name: 'Shuffle', w: 46 },
  { name: 'Tablet', w: 42 },
];

/** The brand pill and the menu button, top left. */
function BrandPill({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <Card x={x} y={y} w={62} h={PILL_H} />
      <text
        x={x + 8}
        y={y + PILL_H / 2}
        fontSize={10}
        fontWeight={700}
        dominantBaseline="middle"
        letterSpacing={-0.2}
        style={{ fontFamily: 'system-ui, sans-serif' }}
      >
        <tspan className="fill-brand-600">live</tspan>
        <tspan className="fill-slate-800">site</tspan>
      </text>
      <Card x={x + 67} y={y} w={PILL_H} h={PILL_H} />
      <Glyph name="menu" x={x + 67 + PILL_H / 2} y={y + PILL_H / 2} />
    </g>
  );
}

/** The site toolbar, in the palette's card: its work, one name after another. `on` picks one out, as pressed. */
function SiteToolbarCard({ x, y, on }: { x: number; y: number; on?: string }) {
  const total = TOOLBAR.reduce((a, t) => a + t.w, 0) + 6;
  const lefts = TOOLBAR.map((_, i) => x + 3 + TOOLBAR.slice(0, i).reduce((a, t) => a + t.w, 0));
  return (
    <g>
      <Card x={x} y={y} w={total} h={PILL_H} />
      {TOOLBAR.map((t, i) => {
        const left = lefts[i] ?? x;
        return (
          <g key={t.name}>
            {on === t.name && (
              <rect
                x={left + 1}
                y={y + 3}
                width={t.w - 2}
                height={PILL_H - 6}
                rx={4}
                className="fill-brand-50"
              />
            )}
            {i > 0 && <VDivider x={left} y={y + 6} h={PILL_H - 12} />}
            <Label
              x={left + t.w / 2}
              y={y + PILL_H / 2 + 0.5}
              size={8.5}
              weight={on === t.name ? 700 : 500}
              anchor="middle"
              tone={on === t.name ? 'accent' : 'body'}
            >
              {t.name}
            </Label>
          </g>
        );
      })}
    </g>
  );
}

function toolbarWidth(): number {
  return TOOLBAR.reduce((a, t) => a + t.w, 0) + 6;
}

/** Share and the account, top right, its right edge at `right`. */
function AccountPill({ right, y }: { right: number; y: number }) {
  return (
    <g>
      <Card x={right - 48} y={y} w={48} h={PILL_H} />
      <Glyph name="share" x={right - 36} y={y + PILL_H / 2} />
      <Glyph name="signIn" x={right - 13} y={y + PILL_H / 2} />
    </g>
  );
}

/** The corner controls, bottom right: Undo and Redo, then the zoom. `press` outlines Undo or Redo as pressed. */
export function SiteCorner({
  right,
  y,
  level = '40%',
  press,
}: {
  right: number;
  y: number;
  level?: string;
  press?: 'undo' | 'redo';
}) {
  const x = right - 124;
  const mid = y + 11;
  return (
    <g>
      <Card x={x} y={y} w={45} h={22} r={6} />
      <VDivider x={x + 22.5} y={y + 4} h={14} />
      <Glyph name="undo" x={x + 11} y={mid} />
      <Glyph name="redo" x={x + 34} y={mid} />
      <Card x={x + 50} y={y} w={74} h={22} r={6} />
      <path
        d={`M${x + 58} ${mid} h6`}
        className="stroke-slate-600"
        strokeWidth={1}
        strokeLinecap="round"
      />
      <Label x={x + 87} y={mid + 0.5} size={9} weight={500} anchor="middle" tone="strong">
        {level}
      </Label>
      <path
        d={`M${x + 110} ${mid} h6 M${x + 113} ${mid - 3} v6`}
        className="stroke-slate-600"
        strokeWidth={1}
        strokeLinecap="round"
      />
      {press && (
        <rect
          x={press === 'undo' ? x - 1 : x + 23}
          y={y - 1}
          width={23.5}
          height={24}
          rx={6}
          fill="none"
          className="stroke-brand-500"
          strokeWidth={1.25}
        />
      )}
    </g>
  );
}

type PresenceDot = { initial: string; colour: Colour };

/** The whole editor window at `w` by `h`: the chrome, the page row on the canvas, the corner controls and the tab
 *  strip. `children` draws over the canvas (cursors, a pill); `pick` outlines a part of the page at every frame. */
export function SiteEditorWindow({
  w,
  h,
  frames = ['desktop', 'tablet', 'phone'],
  pick,
  presence = [],
  tabs = ['Landing'],
  level = '40%',
  press,
  on,
  screen = false,
  children,
}: {
  w: number;
  h: number;
  frames?: Breakpoint[];
  pick?: PagePart;
  presence?: PresenceDot[];
  tabs?: string[];
  level?: string;
  press?: 'undo' | 'redo';
  /** A toolbar button drawn as pressed. */
  on?: string;
  /** Fill the window's own ground: the screen of a device, rather than the help canvas under it. */
  screen?: boolean;
  children?: React.ReactNode;
}) {
  const barY = h - BAR_H;
  const top = 6;
  const widths: Record<Breakpoint, number> = { desktop: 0.4, tablet: 0.26, phone: 0.12 };
  const gap = 12;
  const total = frames.reduce((a, f) => a + widths[f] * w, 0) + gap * (frames.length - 1);
  const start = (w - total) / 2;
  const frameY = top + PILL_H + 38;
  const frameH = barY - frameY - 40;
  return (
    <g>
      {screen && <rect width={w} height={h} className="fill-slate-50" />}
      {frames.map((f, i) => {
        const fw = widths[f] * w;
        const fx = start + frames.slice(0, i).reduce((a, g) => a + widths[g] * w + gap, 0);
        return (
          <g key={f}>
            <FrameLabel
              x={fx}
              y={frameY - 5}
              route={f === 'desktop' ? '/' : undefined}
              at={f}
              active={f === 'desktop'}
            />
            <SitePage
              x={fx}
              y={frameY}
              w={fw}
              h={frameH}
              at={f}
              pick={pick}
              ghost={f !== 'desktop'}
            />
          </g>
        );
      })}
      <BrandPill x={6} y={top} />
      <SiteToolbarCard x={Math.max(104, (w - toolbarWidth()) / 2)} y={top} on={on} />
      <AccountPill right={w - 6} y={top} />
      <SiteCorner right={w - 6} y={barY - 30} level={level} press={press} />
      <BottomBar y={barY} w={w} tabs={tabs} presence={presence} />
      {children}
    </g>
  );
}

// --- Undo and Redo ----------------------------------------------------------------------------------------------

function Keycap({ x, y, keys }: { x: number; y: number; keys: string }) {
  const w = keys.length * 7 + 14;
  return (
    <g>
      <rect x={x} y={y + 1.5} width={w} height={20} rx={5} className="fill-slate-200" />
      <rect
        x={x}
        y={y}
        width={w}
        height={20}
        rx={5}
        className="fill-white stroke-slate-300"
        strokeWidth={HAIR}
      />
      <Label x={x + w / 2} y={y + 10.5} size={10} weight={600} anchor="middle" tone="strong">
        {keys}
      </Label>
    </g>
  );
}

function StepScene({ redo }: { redo: boolean }) {
  return (
    <Scene w={420} h={220}>
      {/* The page at Desktop, with the Pricing section the step adds or takes away. */}
      <FrameLabel x={40} y={26} route="/" at="desktop" active />
      <SitePage x={40} y={32} w={170} h={140} at="desktop" />
      <g opacity={redo ? 1 : 0.45}>
        <rect
          x={46}
          y={120}
          width={158}
          height={28}
          rx={3}
          className={redo ? 'fill-brand-50 stroke-brand-500' : 'fill-none stroke-brand-500'}
          strokeWidth={1}
          strokeDasharray={redo ? undefined : '3 2'}
        />
        <Label x={125} y={134.5} size={9} weight={700} anchor="middle" tone="accent">
          Pricing
        </Label>
      </g>
      <Keycap x={246} y={62} keys={redo ? '⌘ ⇧ Z' : '⌘ Z'} />
      <Label x={246} y={96} size={10} tone="body">
        {redo ? 'Redo puts the Pricing section back' : 'Undo takes the Pricing section away'}
      </Label>
      <SiteCorner right={410} y={186} press={redo ? 'redo' : 'undo'} />
    </Scene>
  );
}

/** Undo: the Pricing section just added fades away, ⌘ Z, and Undo pressed in the corner. */
export function SiteUndoStep() {
  return <StepScene redo={false} />;
}

/** Redo: the section comes back, ⌘ ⇧ Z, and Redo pressed in the corner. */
export function SiteRedoStep() {
  return <StepScene redo />;
}

/** A save that did not reach the server: the page at Desktop and the error notice over the bottom of the screen. */
export function SiteSaveFailedToast() {
  return (
    <Scene w={420} h={220}>
      <FrameLabel x={110} y={20} route="/" at="desktop" active />
      <SitePage x={110} y={26} w={200} h={120} at="desktop" />
      <rect
        x={50}
        y={160}
        width={320}
        height={34}
        rx={10}
        className="fill-rose-50 stroke-rose-300"
        strokeWidth={1.5}
      />
      <circle cx={70} cy={177} r={7} className="fill-rose-500" />
      <rect x={69} y={171.5} width={2} height={6.5} rx={1} className="fill-white" />
      <circle cx={70} cy={181} r={1.1} className="fill-white" />
      <Label x={86} y={181} size={10} weight={600} tone="body">
        Couldn't save your changes. Check your connection.
      </Label>
    </Scene>
  );
}

// --- Collaboration ----------------------------------------------------------------------------------------------

/** Following Sam: the pill at the top of the canvas with its Stop, and Sam's initial ringed on the tab. */
export function SiteFollowing() {
  const w = 420;
  const h = 240;
  return (
    <Scene w={w} h={h}>
      <SiteEditorWindow
        w={w}
        h={h}
        frames={['desktop', 'tablet']}
        presence={[{ initial: 'S', colour: 'violet' }]}
      >
        <g>
          <rect
            x={w / 2 - 62}
            y={36}
            width={124}
            height={20}
            rx={10}
            className="fill-violet-500 dark:fill-violet-700"
          />
          <Label x={w / 2 - 50} y={46.5} size={9} weight={600} tone="onAccent">
            Following Sam
          </Label>
          <rect x={w / 2 + 22} y={39.5} width={34} height={13} rx={6.5} className="fill-white/25" />
          <Label x={w / 2 + 39} y={46.5} size={8} weight={700} anchor="middle" tone="onAccent">
            Stop
          </Label>
        </g>
      </SiteEditorWindow>
    </Scene>
  );
}

/** Live cursors over a site's pages, each with its name, and the initials of who is on the open tab. */
export function SiteLiveCursors() {
  const w = 420;
  const h = 240;
  return (
    <Scene w={w} h={h}>
      <SiteEditorWindow
        w={w}
        h={h}
        presence={[
          { initial: 'A', colour: 'emerald' },
          { initial: 'J', colour: 'violet' },
        ]}
      >
        <Cursor x={128} y={104} name="Aria" colour="emerald" />
        <Cursor x={262} y={140} name="Jae" colour="violet" />
      </SiteEditorWindow>
    </Scene>
  );
}

/** The command palette: the action a typed verb finds, with the help article beside it. */
export function SiteCommandPalette() {
  return (
    <SearchOverlay
      query="fit"
      groups={[
        {
          title: 'Actions',
          rows: [{ icon: <CommandIcon />, label: 'Fit to Screen', active: true }],
        },
        {
          title: 'Help',
          rows: [{ icon: <HelpIcon />, label: 'Zoom Controls' }],
        },
      ]}
    />
  );
}

// --- Sharing ------------------------------------------------------------------------------------------------------

/** A site embedded in a host page: its page at Desktop, the Open in livesite badge, beside the iframe snippet. */
export function SiteEmbeddedWork() {
  return (
    <Scene w={420} h={220} bg="plain">
      <Card x={16} y={16} w={388} h={190} r={8} />
      <TextBar x={32} y={30} w={90} h={6} tone="muted" />
      <TextBar x={32} y={42} w={350} h={4} tone="faint" />
      <rect
        x={32}
        y={56}
        width={236}
        height={132}
        rx={6}
        className="fill-slate-50 stroke-slate-200"
        strokeWidth={HAIR}
      />
      <SitePage x={46} y={66} w={208} h={92} at="desktop" />
      <rect
        x={40}
        y={164}
        width={92}
        height={16}
        rx={8}
        className="fill-white stroke-slate-200"
        strokeWidth={HAIR}
      />
      <Label x={86} y={172.5} size={8.5} weight={600} anchor="middle" tone="body">
        Open in livesite
      </Label>
      <g className="help-art-as-drawn">
        <rect x={280} y={56} width={110} height={132} rx={6} className="fill-slate-800" />
        {[
          ['<iframe', 'fill-emerald-400'],
          ['  src=".../embed"', 'fill-slate-300'],
          ['  width="800"', 'fill-slate-300'],
          ['  height="500"', 'fill-slate-300'],
          ['></iframe>', 'fill-emerald-400'],
        ].map(([t, c], i) => (
          <text
            key={i}
            x={290}
            y={78 + i * 16}
            fontSize={9}
            className={c}
            style={{ fontFamily: 'ui-monospace, monospace' }}
            xmlSpace="preserve"
          >
            {t}
          </text>
        ))}
      </g>
    </Scene>
  );
}

// --- Tabs ---------------------------------------------------------------------------------------------------------

/** The tab bar along the bottom: a page of the open tab above it, the tabs, + and Tools. */
export function SiteTabBar() {
  return (
    <Scene w={420} h={150}>
      <FrameLabel x={60} y={22} route="/" at="desktop" active />
      <SitePage x={60} y={28} w={150} h={90} at="desktop" />
      <FrameLabel x={228} y={22} at="phone" />
      <SitePage x={228} y={28} w={42} h={90} at="phone" />
      <BottomBar
        y={126}
        w={420}
        tabs={['Landing', 'Pricing', 'Notes']}
        presence={[{ initial: 'A', colour: 'emerald' }]}
      />
    </Scene>
  );
}

/** Side by side: two tabs of a site, each a page in its own pane, over one tab bar. `drag` shows the drop preview on
 *  the right edge instead of the second pane. */
function SideBySide({ drag }: { drag: boolean }) {
  const w = 420;
  const h = 240;
  const barY = h - BAR_H;
  const half = w / 2;
  return (
    <Scene w={w} h={h}>
      <SitePage x={16} y={34} w={half - 32} h={barY - 52} at="desktop" />
      <FrameLabel x={16} y={28} route="/" at="desktop" active />
      {drag ? (
        <g>
          <rect
            x={half + 6}
            y={8}
            width={half - 14}
            height={barY - 16}
            rx={8}
            className="fill-brand-50 stroke-brand-500"
            strokeWidth={1.25}
            strokeDasharray="5 3"
          />
          <Label
            x={half + 6 + (half - 14) / 2}
            y={barY / 2}
            size={11}
            weight={600}
            anchor="middle"
            tone="accent"
          >
            Open Pricing here
          </Label>
        </g>
      ) : (
        <g>
          <line
            x1={half}
            y1={8}
            x2={half}
            y2={barY - 8}
            className="stroke-slate-300"
            strokeWidth={1.5}
          />
          <SitePage x={half + 16} y={34} w={half - 32} h={barY - 52} at="desktop" />
          <FrameLabel x={half + 16} y={28} route="/pricing" at="desktop" />
        </g>
      )}
      <BottomBar y={barY} w={w} tabs={['Landing', 'Pricing']} active={drag ? 0 : 1} />
    </Scene>
  );
}

/** Dragging a tab to the right edge: the preview of what will open there. */
export function SiteSideBySideDrag() {
  return <SideBySide drag />;
}

/** Two tabs side by side over one tab bar. */
export function SiteSideBySideOpen() {
  return <SideBySide drag={false} />;
}

// --- Supported devices ------------------------------------------------------------------------------------------

/** On a computer: the whole editor in a monitor. */
export function SiteDesktopEditor() {
  const s = 0.56;
  return (
    <Scene w={420} h={270} bg="plain">
      <rect x={20} y={12} width={380} height={236} rx={10} className="fill-slate-800" />
      <g transform={`translate(30 22) scale(${s})`}>
        <SiteEditorWindow w={640} h={384} tabs={['Landing', 'Pricing']} screen />
      </g>
      <path d="M190 248 L184 262 H236 L230 248 Z" className="fill-slate-300" />
    </Scene>
  );
}

/** On a tablet held sideways: the same full layout. */
export function SiteTabletEditor() {
  const s = 0.52;
  return (
    <Scene w={420} h={250} bg="plain">
      <rect x={36} y={14} width={348} height={222} rx={16} className="fill-slate-800" />
      <g transform={`translate(44 22) scale(${s})`}>
        <SiteEditorWindow w={640} h={396} tabs={['Landing', 'Pricing']} screen />
      </g>
      <circle cx={377} cy={125} r={2.5} className="fill-slate-600" />
    </Scene>
  );
}

/** On a phone: the page at Phone, the toolbar's Desktop, Tablet and Phone buttons and Design, the tab bar below. */
export function SitePhoneEditor() {
  const x = 150;
  const y = 10;
  const w = 120;
  const h = 236;
  return (
    <Scene w={420} h={256} bg="plain">
      <rect x={x - 6} y={y - 6} width={w + 12} height={h + 12} rx={20} className="fill-slate-800" />
      <rect x={x} y={y} width={w} height={h} rx={14} className="fill-slate-50" />
      <rect x={x + w / 2 - 16} y={y + 4} width={32} height={6} rx={3} className="fill-slate-800" />
      {/* The top row: the menu card, then the toolbar's breakpoint buttons and Design. */}
      <rect
        x={x + 5}
        y={y + 16}
        width={17}
        height={17}
        rx={4}
        className="fill-white stroke-slate-200"
        strokeWidth={HAIR}
      />
      <Glyph name="menu" x={x + 13.5} y={y + 24.5} s={0.8} />
      <rect
        x={x + 25}
        y={y + 16}
        width={w - 30}
        height={17}
        rx={4}
        className="fill-white stroke-slate-200"
        strokeWidth={HAIR}
      />
      {['Desktop', 'Tablet', 'Phone', 'Design'].map((t, i) => (
        <g key={t}>
          {t === 'Phone' && (
            <rect
              x={x + 27 + i * 22.5}
              y={y + 18}
              width={22}
              height={13}
              rx={3}
              className="fill-brand-50"
            />
          )}
          <Label
            x={x + 38 + i * 22.5}
            y={y + 25}
            size={5.5}
            weight={t === 'Phone' ? 700 : 500}
            anchor="middle"
            tone={t === 'Phone' ? 'accent' : 'body'}
          >
            {t}
          </Label>
        </g>
      ))}
      <FrameLabel x={x + 8} y={y + 46} route="/" at="phone" active />
      <SitePage x={x + 8} y={y + 52} w={w - 16} h={h - 52 - 36} at="phone" />
      <path
        d={`M${x} ${y + h - 26} h${w} v12 a14 14 0 0 1 -14 14 h-${w - 28} a14 14 0 0 1 -14 -14 z`}
        className="fill-slate-100"
      />
      <Label x={x + 14} y={y + h - 13} size={7} weight={600} tone="accent">
        Home
      </Label>
      <Label x={x + 44} y={y + h - 13} size={7} tone="body">
        Pricing
      </Label>
    </Scene>
  );
}
