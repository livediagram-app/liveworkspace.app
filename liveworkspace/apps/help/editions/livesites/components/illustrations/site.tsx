// Illustrations for livesites's own articles (liveworkspace/docs/specs/017-help/help-centre.md "livesites"): Start a
// Site, Pages and Routes, Breakpoints and Overrides, the Section Library, Components, Style and Connected
// Content, each drawn from what livesites/docs/specs/004-interface-design/site-editor.md and
// livesites/docs/specs/030-site/site-model.md describe. Composed from the shared primitives; every connector is an
// elbow, and none crosses another.

import { Arrow, Cursor, Label, Scene } from '@liveworkspace/help-site/art/primitives';
import { Card, Chip, TickDisc } from '@liveworkspace/help-site/art/parts';
import {
  MiniBlog,
  MiniLandingPage,
  MiniPortfolio,
  MiniWireframe,
} from '@liveworkspace/help-site/art/work';
import { FrameLabel, SitePage } from '../site-art';
import {
  PANEL_W,
  PageLine,
  PagesSidebar,
  StyleCluster,
  SiteToolbar,
  StylePanel,
  TOOLBAR_W,
  type MapPage,
} from '../site-chrome';

// --- About ----------------------------------------------------------------------------------

/** What livesites is: the work a team already has, in four apps, flowing into one site's sections. */
export function WhatIsLivesitesScene() {
  const sources = [
    { app: 'livedocuments', what: 'Articles', y: 30 },
    { app: 'liveknowledge', what: 'Docs', y: 82 },
    { app: 'liveplanner', what: 'Forms', y: 134 },
    { app: 'livedesign', what: 'Wireframes', y: 186 },
  ];
  return (
    <Scene>
      {sources.map((s) => (
        <g key={s.app}>
          <Card x={16} y={s.y} w={118} h={36} r={8}>
            <Label x={28} y={s.y + 13} size={9} weight={700} tone="strong">
              {s.what}
            </Label>
            <Label x={28} y={s.y + 26} size={8} tone="muted">
              {s.app}
            </Label>
          </Card>
          <Arrow from={[134, s.y + 18]} to={[214, 60 + sources.indexOf(s) * 44]} kind="elbow" />
        </g>
      ))}
      <SitePage x={220} y={28} w={164} h={190} at="desktop" title="Harbour" />
    </Scene>
  );
}

/** Why livesites: one change in the source app shows on the live site, with no second copy to keep in step. */
export function WhyLivesitesScene() {
  return (
    <Scene>
      <Card x={20} y={52} w={150} h={136} r={10}>
        <Label x={34} y={72} size={9.5} weight={700} tone="strong">
          Spring Menu
        </Label>
        <Label x={34} y={86} size={8} tone="muted">
          An article in livedocuments
        </Label>
        {[0, 1, 2, 3].map((i) => (
          <rect
            key={i}
            x={34}
            y={100 + i * 12}
            width={i === 3 ? 70 : 118}
            height={5}
            rx={2.5}
            className={i === 1 ? 'fill-brand-300' : 'fill-slate-200'}
          />
        ))}
        <Chip x={34} y={160} label="Edited just now" tone="amber" h={16} size={8} />
      </Card>
      <Arrow from={[170, 120]} to={[222, 120]} kind="elbow" />
      <SitePage x={226} y={40} w={156} h={160} at="desktop" pick="cards" />
      <Chip x={262} y={210} label="The site shows it" tone="emerald" h={18} size={8.5} />
    </Scene>
  );
}

// --- Getting started ------------------------------------------------------------------------

/** Start a Site: a template, a livedesign wireframe or a blank site, and the site it makes. */
export function StartASiteScene() {
  const starts = [
    { label: 'A Template', y: 26 },
    { label: 'A livedesign Wireframe', y: 92 },
    { label: 'Blank Site', y: 158 },
  ];
  return (
    <Scene>
      {starts.map((s, i) => (
        <g key={s.label}>
          <Card x={16} y={s.y} w={150} h={56} r={9}>
            <rect
              x={24}
              y={s.y + 8}
              width={50}
              height={40}
              rx={4}
              className="fill-slate-50 stroke-slate-200"
              strokeWidth={0.75}
            />
            {i === 0 && <MiniLandingPage x={27} y={s.y + 11} w={44} h={34} />}
            {i === 1 && <MiniWireframe x={36} y={s.y + 10} w={26} h={36} />}
            {i === 2 && (
              <path
                d={`M49 ${s.y + 20} v16 M41 ${s.y + 28} h16`}
                className="stroke-brand-500"
                strokeWidth={1.6}
                strokeLinecap="round"
              />
            )}
            <Label x={82} y={s.y + 28} size={8.5} weight={600} tone="strong">
              {s.label}
            </Label>
          </Card>
        </g>
      ))}
      <Arrow from={[166, 54]} to={[218, 120]} kind="elbow" />
      <Arrow from={[166, 120]} to={[218, 120]} kind="elbow" head={false} />
      <Arrow from={[166, 186]} to={[218, 120]} kind="elbow" head={false} />
      <FrameLabel x={222} y={30} route="/" at="desktop" active />
      <SitePage x={222} y={38} w={164} h={170} at="desktop" title="My Site" />
    </Scene>
  );
}

// --- Your Site ------------------------------------------------------------------------------

/** The site map the Pages and Routes article draws: Menu shown, Specials inside it and left out of the navigation,
 *  and a page per Journal article, connected. */
const SITE_MAP: MapPage[] = [
  { title: 'Home', route: '/', nav: 1 },
  { title: 'Menu', route: '/menu', nav: 2 },
  { title: 'Specials', route: '/menu/specials', depth: 1 },
  { title: 'Our Story', route: '/our-story', nav: 3 },
  { title: 'Journal', route: '/journal/[slug]', connected: true },
];

/** Pages and Routes: the Pages sidebar down the left, the site map by route with a page inside another, Add Page and
 *  Collapse Pages pinned at its foot, and the page picked in it on the canvas at Desktop. */
export function PagesAndRoutesScene() {
  const k = 1.42;
  return (
    <Scene>
      <g transform={`scale(${k})`}>
        <PagesSidebar h={240 / k} pages={SITE_MAP} current={1} />
      </g>
      <PageLine x={176} y={22} page="Menu" size={8.5} />
      <SitePage x={176} y={32} w={210} h={194} at="desktop" />
    </Scene>
  );
}

/** Breakpoints: one page at a time, the device selector at the toolbar's left on iPad Pro 11" (Tablet), the cards two
 *  across, and the other two breakpoints' default devices as small ghosts of what one pick away shows (four across on
 *  Desktop, one column on iPhone 17). */
export function BreakpointsScene() {
  const k = 1.2;
  const toolbarX = (400 - TOOLBAR_W * k) / 2;
  return (
    <Scene>
      <g transform={`translate(${toolbarX} 8) scale(${k})`}>
        <SiteToolbar x={0} y={0} at="tablet" />
      </g>
      <PageLine x={146} y={56} page="Home" at="tablet" size={8.5} />
      <SitePage x={146} y={64} w={108} h={150} at="tablet" pick="cards" />
      <g opacity={0.7}>
        <Label x={14} y={104} size={7.5} weight={600} tone="muted">
          Desktop
        </Label>
        <SitePage x={14} y={110} w={112} h={72} at="desktop" pick="cards" ghost />
        <Label x={342} y={104} size={7.5} weight={600} tone="muted">
          iPhone 17
        </Label>
        <SitePage x={342} y={110} w={44} h={96} at="phone" pick="cards" ghost />
      </g>
      <Label x={200} y={230} anchor="middle" size={8.5} weight={600} tone="muted">
        Four across · two across · one column
      </Label>
    </Scene>
  );
}

/** Overrides: the Design panel on iPhone 17, its Editing line (the Phone chip, what is set here, Reset to Desktop), a
 *  dot beside each property set at Phone, and a property's menu's Clear Override. */
export function OverridesScene() {
  const rows = [
    { name: 'Font Size', value: '32', dot: true },
    { name: 'Padding', value: '24' },
    { name: 'Alignment', value: 'Centre', dot: true },
    { name: 'Visible', value: 'Yes' },
  ];
  return (
    <Scene>
      <FrameLabel x={20} y={30} route="/" at="phone" active />
      <SitePage x={20} y={38} w={84} h={180} at="phone" pick="hero" />
      <Card x={124} y={22} w={164} h={196} r={10}>
        <Label x={136} y={38} size={9} weight={700} tone="muted">
          DESIGN
        </Label>
        {/* The Editing line: which breakpoint an edit goes to, as the device selector chose it; no switch. */}
        <rect x={134} y={49} width={30} height={14} rx={7} className="fill-slate-100" />
        <Label x={149} y={56.5} anchor="middle" size={7.5} weight={700} tone="strong">
          Phone
        </Label>
        <circle cx={170} cy={56} r={2} className="fill-brand-500" />
        <Label x={176} y={56.5} size={7.5} tone="body">
          Own size, alignment
        </Label>
        <Label x={278} y={70.5} anchor="end" size={7.5} weight={700} tone="accent">
          Reset to Desktop
        </Label>
        {rows.map((r, i) => (
          <g key={r.name}>
            {r.dot && <circle cx={140} cy={96 + i * 24} r={3} className="fill-brand-500" />}
            <Label x={148} y={96.5 + i * 24} size={9} weight={600} tone="strong">
              {r.name}
            </Label>
            <rect
              x={226}
              y={88 + i * 24}
              width={52}
              height={17}
              rx={5}
              className="fill-slate-50 stroke-slate-200"
              strokeWidth={0.5}
            />
            <Label x={232} y={96.5 + i * 24} size={8.5} tone="body">
              {r.value}
            </Label>
          </g>
        ))}
      </Card>
      <Card x={296} y={78} w={96} h={48} r={8}>
        <Label x={306} y={94} size={8.5} weight={700} tone="accent">
          Clear Override
        </Label>
        <Label x={306} y={112} size={8} tone="muted">
          Back to Tablet
        </Label>
      </Card>
      <Arrow from={[278, 96]} to={[296, 96]} kind="elbow" />
    </Scene>
  );
}

const GALLERIES = ['Heroes', 'Content', 'Proof', 'Conversion', 'More'];
const CONVERSION_KINDS = ['Pricing', 'CTA', 'Contact'];

/** The category bar's galleries: Conversion's flyout open under it, its kinds down the side (Pricing chosen) and
 *  Pricing's layouts as cards, each a preview; one dragged into the page under the hero. */
export function SectionLibraryScene() {
  const barW = 214;
  const each = barW / GALLERIES.length;
  return (
    <Scene>
      <Card x={10} y={14} w={barW + 8} h={26} r={9}>
        {GALLERIES.map((g, i) => {
          const on = g === 'Conversion';
          const cx = 14 + i * each + each / 2;
          return (
            <g key={g}>
              {on ? (
                <rect
                  x={14 + i * each + 1}
                  y={18}
                  width={each - 2}
                  height={18}
                  rx={5}
                  className="fill-brand-50 stroke-brand-300"
                  strokeWidth={0.75}
                />
              ) : null}
              <Label
                x={cx}
                y={27.5}
                anchor="middle"
                size={7.5}
                weight={600}
                tone={on ? 'accent' : 'body'}
              >
                {g}
              </Label>
            </g>
          );
        })}
      </Card>
      <Card x={10} y={46} w={214} h={178} r={10}>
        {CONVERSION_KINDS.map((k, i) => {
          const on = i === 0;
          return (
            <g key={k}>
              {on ? (
                <rect
                  x={16}
                  y={54 + i * 20}
                  width={52}
                  height={16}
                  rx={4}
                  className="fill-brand-50"
                />
              ) : null}
              <Label
                x={22}
                y={62.5 + i * 20}
                size={7.5}
                weight={on ? 700 : 500}
                tone={on ? 'accent' : 'body'}
              >
                {k}
              </Label>
            </g>
          );
        })}
        <line x1={74} y1={54} x2={74} y2={216} className="stroke-slate-200" strokeWidth={0.6} />
        {[0, 1, 2, 3, 4, 5].map((n) => {
          const col = n % 2;
          const row = Math.floor(n / 2);
          const x = 82 + col * 70;
          const y = 54 + row * 54;
          const on = n === 0;
          return (
            <g key={n}>
              <rect
                x={x}
                y={y}
                width={64}
                height={40}
                rx={5}
                className={on ? 'fill-white stroke-brand-400' : 'fill-white stroke-slate-200'}
                strokeWidth={on ? 1.4 : 0.75}
              />
              {[0, 1, 2].map((c) => (
                <rect
                  key={c}
                  x={x + 5 + c * 19}
                  y={y + 12 + (c === 1 ? -3 : 0)}
                  width={16}
                  height={c === 1 ? 24 : 20}
                  rx={2}
                  className={
                    c === 1 ? 'fill-brand-100 stroke-brand-300' : 'fill-slate-50 stroke-slate-300'
                  }
                  strokeWidth={0.5}
                />
              ))}
              <rect
                x={x + 18}
                y={y + 5}
                width={28}
                height={3}
                rx={1.5}
                className="fill-slate-300"
              />
              <rect x={x} y={y + 42} width={30} height={3.5} rx={1.75} className="fill-slate-300" />
            </g>
          );
        })}
      </Card>
      <Arrow from={[146, 74]} to={[226, 116]} kind="elbow" />
      <SitePage x={230} y={20} w={156} h={200} at="desktop" />
      <rect
        x={230}
        y={108}
        width={156}
        height={16}
        rx={3}
        className="fill-brand-500/10 stroke-brand-500"
        strokeWidth={1.2}
        strokeDasharray="4 3"
      />
      <Label x={308} y={116.5} anchor="middle" size={8} weight={700} tone="accent">
        Pricing
      </Label>
    </Scene>
  );
}

/** Components: one header, made a component, on three pages; the edit in one shows in all. */
export function ComponentsScene() {
  const pages = [
    { route: '/', x: 170 },
    { route: '/menu', x: 244 },
    { route: '/our-story', x: 318 },
  ];
  return (
    <Scene>
      <Card x={14} y={40} w={128} h={92} r={10}>
        <Label x={26} y={56} size={9} weight={700} tone="muted">
          COMPONENTS
        </Label>
        <rect
          x={24}
          y={66}
          width={108}
          height={22}
          rx={4}
          className="fill-white stroke-brand-500"
          strokeWidth={1.4}
        />
        <rect x={30} y={74} width={22} height={5} rx={2.5} className="fill-brand-500" />
        {[0, 1, 2].map((i) => (
          <rect
            key={i}
            x={82 + i * 15}
            y={75}
            width={10}
            height={3}
            rx={1.5}
            className="fill-slate-300"
          />
        ))}
        <Label x={26} y={102} size={8.5} weight={600} tone="strong">
          Site Header
        </Label>
        <Label x={26} y={118} size={8} tone="muted">
          Used on 3 pages
        </Label>
      </Card>
      {pages.map((p) => (
        <g key={p.route}>
          <Label x={p.x} y={60} size={8} weight={600} tone="muted">
            {p.route}
          </Label>
          <SitePage x={p.x} y={68} w={66} h={120} at="desktop" pick="header" />
        </g>
      ))}
      <Arrow from={[142, 77]} to={[168, 77]} kind="elbow" />
      <Label x={278} y={210} anchor="middle" size={8.5} weight={600} tone="muted">
        Change it once, every page follows
      </Label>
    </Scene>
  );
}

/** Style: opened from its button at the bottom right, in the right panel joined to Share and Sign In: the presets
 *  with the one in use ringed, Shuffle, Keep While Shuffling and the Fine Tune rows, beside the site in that look. */
export function StyleScene() {
  const k = 1.3;
  const h = 310;
  const panelX = 400 - PANEL_W * k;
  return (
    <Scene h={h}>
      <PageLine x={16} y={22} page="Home" size={8.5} />
      <SitePage
        x={16}
        y={32}
        w={232}
        h={214}
        at="desktop"
        accent="fill-orange-700 help-art-as-drawn"
      />
      <g transform={`translate(${panelX - 8} ${h - 8 - 20 * k}) scale(${k})`}>
        <StyleCluster right={0} y={0} style />
      </g>
      <g transform={`translate(${panelX} 0) scale(${k})`}>
        <StylePanel x={0} h={h / k} />
      </g>
    </Scene>
  );
}

/** Connected Content: Connect Content's three steps, app then item then how it shows, filling an Articles section. */
export function ConnectedContentScene() {
  const steps = ['livedocuments', 'Spring Journal', 'Latest 3, own pages'];
  return (
    <Scene>
      <Card x={14} y={20} w={170} h={150} r={10}>
        <Label x={26} y={38} size={9.5} weight={700} tone="strong">
          Connect Content
        </Label>
        {steps.map((s, i) => (
          <g key={s}>
            <TickDisc cx={32} cy={62 + i * 32} r={7} />
            <Label x={46} y={57 + i * 32} size={7.5} tone="muted">
              {['App', 'Item', 'How It Shows'][i]}
            </Label>
            <Label x={46} y={69 + i * 32} size={9} weight={600} tone="strong">
              {s}
            </Label>
          </g>
        ))}
      </Card>
      <Arrow from={[184, 95]} to={[222, 140]} kind="elbow" />
      <SitePage x={226} y={20} w={160} h={200} at="desktop" pick="cards" />
      <Chip x={240} y={194} label="Open in livedocuments" tone="violet" h={16} size={7.5} />
      <g transform="translate(36 186)">
        <MiniBlog x={0} y={0} w={60} h={40} />
      </g>
      <Label x={104} y={206} size={8} tone="muted">
        Edits there show here
      </Label>
    </Scene>
  );
}

/** A small gallery of three kinds of site, for the What Is article's examples line. */
export function SiteKindsScene() {
  return (
    <Scene h={160}>
      <MiniLandingPage x={20} y={24} w={110} h={110} />
      <MiniPortfolio x={146} y={24} w={110} h={110} />
      <MiniBlog x={272} y={24} w={110} h={110} />
      <Cursor x={240} y={110} colour="violet" name="Maya" />
    </Scene>
  );
}
