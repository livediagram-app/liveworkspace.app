// The site editor itself, for the help articles every app shares (liveworkspace/docs/specs/017-help/help-centre.md
// "livesite"): undo and redo, following someone, live cursors, a teammate's selection and the devices. Drawn from
// livesite/docs/specs/004-interface-design/site-editor.md "The chrome" and blueprints/site-editor-chrome.md, through the
// pieces in ../site-chrome.tsx: the Pages sidebar down the left, the site toolbar at the top centre, Share and Sign In
// at the top right with who else is here beside them, one page at one breakpoint in the middle, and Undo and Redo,
// Style and the zoom at the bottom right. No tab bar and no bottom bar: a site has one tab.

import { Avatar, Cursor, Label, Scene, TextBar } from '@liveworkspace/help-site/art/primitives';
import { Card, HAIR } from '@/editions/livedesign/components/illustrations/editor-chrome';
import {
  CommandIcon,
  HelpIcon,
  SearchOverlay,
} from '@liveworkspace/help-site/art/illustrations/search-panel-frame';
import { SitePage, type Breakpoint, type PagePart } from '../site-art';
import {
  CORNER_W,
  CornerCard,
  PageLine,
  PagesSidebar,
  SIDEBAR_W,
  SiteGlyph,
  SiteToolbar,
  StyleCluster,
  TOOLBAR_W,
} from '../site-chrome';

type Colour = 'brand' | 'emerald' | 'violet' | 'amber' | 'rose';

/** The editor's width in the chrome's base units (site-chrome.tsx: a 1440 wide window is about 470). */
const BASE_W = 470;
/** The page's width in the lane between the sidebar and the right edge, at each breakpoint. */
const PAGE_W: Record<Breakpoint, number> = { desktop: 230, tablet: 150, phone: 84 };
const PAGE_NAME = { desktop: 'Home', tablet: 'Home', phone: 'Home' } as const;

type PresenceDot = { initial: string; colour: Colour };

/** The whole editor window at `w` by `h`: the chrome in its base units scaled to fit, one page at the breakpoint `at`
 *  in the middle. `children` draw over the window in its own units (cursors, a pill); `pick` outlines a part of the
 *  page; `presence` is who else is here, beside Share; `style` draws Style as open; `press` outlines Undo or Redo. */
export function SiteEditorWindow({
  w,
  h,
  at = 'desktop',
  pick,
  presence = [],
  level = '57%',
  press,
  style = false,
  screen = false,
  children,
}: {
  w: number;
  h: number;
  at?: Breakpoint;
  pick?: PagePart;
  presence?: PresenceDot[];
  level?: string;
  press?: 'undo' | 'redo';
  style?: boolean;
  /** Fill the window's own ground: the screen of a device, rather than the help canvas under it. */
  screen?: boolean;
  children?: React.ReactNode;
}) {
  const k = w / BASE_W;
  const bh = h / k;
  const lane = BASE_W - SIDEBAR_W;
  const pw = PAGE_W[at];
  const fx = SIDEBAR_W + (lane - pw) / 2;
  const toolbarX = SIDEBAR_W + (lane - TOOLBAR_W) / 2;
  const clusterY = bh - 6 - 20;
  const pageY = 44;
  const pageH = Math.max(60, clusterY - pageY - 8);
  const dots = presence.map((p, i) => ({
    ...p,
    cx: BASE_W - 6 - CORNER_W - 11 - i * 11,
  }));
  return (
    <g>
      <g transform={`scale(${k})`}>
        {screen && <rect width={BASE_W} height={bh} className="fill-slate-50" />}
        <PageLine x={fx} y={37} page={PAGE_NAME[at]} at={at} />
        <SitePage x={fx} y={pageY} w={pw} h={pageH} at={at} pick={pick} />
        <PagesSidebar h={bh} />
        <SiteToolbar x={toolbarX} y={6} at={at} />
        {dots.map((d) => (
          <Avatar key={d.initial} cx={d.cx} cy={17} r={5.2} initial={d.initial} colour={d.colour} />
        ))}
        <CornerCard right={BASE_W - 6} y={6} />
        <StyleCluster right={BASE_W - 6} y={clusterY} level={level} style={style} press={press} />
      </g>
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
      <PageLine x={40} y={24} page="Home" size={8.5} />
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
      <g transform="translate(410 188) scale(1.35)">
        <StyleCluster right={0} y={0} press={redo ? 'redo' : 'undo'} />
      </g>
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
      <PageLine x={110} y={18} page="Home" size={8.5} />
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

/** Following Sam: the pill at the top of the canvas with its Stop, and Sam's avatar beside Share. */
export function SiteFollowing() {
  const w = 420;
  const h = 240;
  return (
    <Scene w={w} h={h}>
      <SiteEditorWindow w={w} h={h} presence={[{ initial: 'S', colour: 'violet' }]}>
        <g>
          <rect
            x={w / 2 + 40 - 62}
            y={40}
            width={124}
            height={20}
            rx={10}
            className="fill-violet-500 dark:fill-violet-700"
          />
          <Label x={w / 2 + 40 - 50} y={50.5} size={9} weight={600} tone="onAccent">
            Following Sam
          </Label>
          <rect
            x={w / 2 + 40 + 22}
            y={43.5}
            width={34}
            height={13}
            rx={6.5}
            className="fill-white/25"
          />
          <Label x={w / 2 + 40 + 39} y={50.5} size={8} weight={700} anchor="middle" tone="onAccent">
            Stop
          </Label>
        </g>
      </SiteEditorWindow>
    </Scene>
  );
}

/** Live cursors over a site's pages, each with its name, and the avatars of who else is here beside Share. */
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
        <Cursor x={206} y={104} name="Aria" colour="emerald" />
        <Cursor x={296} y={150} name="Jae" colour="violet" />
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

// --- Supported devices ------------------------------------------------------------------------------------------

/** On a computer: the whole editor in a monitor. */
export function SiteDesktopEditor() {
  const s = 0.56;
  return (
    <Scene w={420} h={270} bg="plain">
      <rect x={20} y={12} width={380} height={236} rx={10} className="fill-slate-800" />
      <g transform={`translate(30 22) scale(${s})`}>
        <SiteEditorWindow w={640} h={384} screen />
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
        <SiteEditorWindow w={640} h={396} screen />
      </g>
      <circle cx={377} cy={125} r={2.5} className="fill-slate-600" />
    </Scene>
  );
}

/** On a phone: the page at Phone, Pages and the Desktop, Tablet and Phone switch across the top, Style at the bottom
 *  right. */
export function SitePhoneEditor() {
  const x = 150;
  const y = 10;
  const w = 120;
  const h = 236;
  const items = ['Desktop', 'Tablet', 'Phone'];
  const sw = (w - 36) / 3;
  return (
    <Scene w={420} h={256} bg="plain">
      <rect x={x - 6} y={y - 6} width={w + 12} height={h + 12} rx={20} className="fill-slate-800" />
      <rect x={x} y={y} width={w} height={h} rx={14} className="fill-slate-50" />
      <rect x={x + w / 2 - 16} y={y + 4} width={32} height={6} rx={3} className="fill-slate-800" />
      {/* The top row: Pages, then the breakpoint switch. */}
      <rect
        x={x + 5}
        y={y + 16}
        width={17}
        height={17}
        rx={4}
        className="fill-white stroke-slate-200"
        strokeWidth={HAIR}
      />
      <SiteGlyph name="page" x={x + 13.5} y={y + 24.5} s={0.8} />
      <rect
        x={x + 25}
        y={y + 16}
        width={w - 30}
        height={17}
        rx={4}
        className="fill-white stroke-slate-200"
        strokeWidth={HAIR}
      />
      {items.map((t, i) => (
        <g key={t}>
          {t === 'Phone' && (
            <rect
              x={x + 28 + i * sw}
              y={y + 18}
              width={sw - 1}
              height={13}
              rx={3}
              className="fill-brand-50"
            />
          )}
          <Label
            x={x + 28 + i * sw + (sw - 1) / 2}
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
      <PageLine x={x + 8} y={y + 46} page="Home" at="phone" size={6} />
      <SitePage x={x + 8} y={y + 52} w={w - 16} h={h - 52 - 34} at="phone" />
      {/* Style, bottom right. */}
      <Card x={x + w - 46} y={y + h - 26} w={38} h={18} r={6} />
      <SiteGlyph name="palette" x={x + w - 36} y={y + h - 17} s={0.7} />
      <Label x={x + w - 29} y={y + h - 16.5} size={6.5} weight={500} tone="strong">
        Style
      </Label>
    </Scene>
  );
}
