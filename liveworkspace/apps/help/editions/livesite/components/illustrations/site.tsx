// Illustrations for livesite's own articles (liveworkspace/docs/specs/017-help/help-centre.md "livesite"): Start a
// Site, Pages and Routes, Breakpoints and Overrides, the Section Library, Components, Theme Studio and Connected
// Content, each drawn from what livesite/docs/specs/004-interface-design/site-editor.md and
// livesite/docs/specs/030-site/site-model.md describe. Composed from the shared primitives; every connector is an
// elbow, and none crosses another.

import { Arrow, Cursor, Label, Scene } from '@liveworkspace/help-site/art/primitives';
import { Card, Chip, TickDisc } from '@liveworkspace/help-site/art/parts';
import {
  MiniBlog,
  MiniLandingPage,
  MiniPortfolio,
  MiniWireframe,
} from '@liveworkspace/help-site/art/work';
import { FrameLabel, Lock, PanelRow, Segmented, SitePage, Swatch } from '../site-art';

// --- About ----------------------------------------------------------------------------------

/** What livesite is: the work a team already has, in four apps, flowing into one site's sections. */
export function WhatIsLivesiteScene() {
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

/** Why livesite: one change in the source app shows on the live site, with no second copy to keep in step. */
export function WhyLivesiteScene() {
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

const ROUTES = [
  { route: '/', title: 'Home' },
  { route: '/menu', title: 'Menu' },
  { route: '/our-story', title: 'Our Story' },
  { route: '/journal/*', title: 'Journal', connected: true },
];

/** Pages and Routes: the Pages panel listing the routes in nav order, the chosen one's row on the canvas. */
export function PagesAndRoutesScene() {
  return (
    <Scene>
      <Card x={14} y={18} w={150} h={142} r={10}>
        <Label x={26} y={34} size={9} weight={700} tone="muted">
          PAGES
        </Label>
        {ROUTES.map((r, i) => (
          <PanelRow
            key={r.route}
            x={20}
            y={44 + i * 22}
            w={138}
            label={r.route}
            aside={r.title}
            on={i === 1}
            mark={r.connected ? 'connected' : 'page'}
          />
        ))}
        <rect
          x={26}
          y={136}
          width={70}
          height={16}
          rx={8}
          className="fill-slate-100 stroke-slate-200"
          strokeWidth={0.5}
        />
        <Label x={61} y={144.5} anchor="middle" size={8} weight={600} tone="body">
          New Page
        </Label>
      </Card>
      <Arrow from={[158, 76]} to={[196, 104]} kind="elbow" />
      <FrameLabel x={200} y={92} route="/menu" at="desktop" active />
      <SitePage x={200} y={100} w={120} h={100} at="desktop" />
      <FrameLabel x={330} y={92} at="phone" />
      <SitePage x={330} y={100} w={50} h={100} at="phone" />
      <Label x={89} y={186} anchor="middle" size={8} tone="muted">
        Drag to reorder the navigation
      </Label>
    </Scene>
  );
}

/** Breakpoints: one page at Desktop, Tablet and Phone, the cards reflowing from four across to two to one. */
export function BreakpointsScene() {
  return (
    <Scene>
      <FrameLabel x={14} y={26} route="/" at="desktop" />
      <SitePage x={14} y={34} w={200} h={150} at="desktop" pick="cards" ghost />
      <FrameLabel x={226} y={26} at="tablet" />
      <SitePage x={226} y={34} w={100} h={150} at="tablet" pick="cards" ghost />
      <FrameLabel x={338} y={26} at="phone" active />
      <SitePage x={338} y={34} w={48} h={150} at="phone" pick="cards" />
      <Label x={200} y={208} anchor="middle" size={8.5} weight={600} tone="muted">
        Four across · two across · one column
      </Label>
    </Scene>
  );
}

/** Overrides: the Design panel at Phone, a dot beside the property set here, and its menu's Clear Override. */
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
        <Segmented x={134} y={48} w={144} items={['Desktop', 'Tablet', 'Phone']} active={2} />
        {rows.map((r, i) => (
          <g key={r.name}>
            {r.dot && <circle cx={140} cy={88 + i * 24} r={3} className="fill-brand-500" />}
            <Label x={148} y={88.5 + i * 24} size={9} weight={600} tone="strong">
              {r.name}
            </Label>
            <rect
              x={226}
              y={80 + i * 24}
              width={52}
              height={17}
              rx={5}
              className="fill-slate-50 stroke-slate-200"
              strokeWidth={0.5}
            />
            <Label x={232} y={88.5 + i * 24} size={8.5} tone="body">
              {r.value}
            </Label>
          </g>
        ))}
      </Card>
      <Card x={296} y={70} w={96} h={48} r={8}>
        <Label x={306} y={86} size={8.5} weight={700} tone="accent">
          Clear Override
        </Label>
        <Label x={306} y={104} size={8} tone="muted">
          Back to Tablet
        </Label>
      </Card>
      <Arrow from={[278, 88]} to={[296, 88]} kind="elbow" />
    </Scene>
  );
}

const BAR_KINDS = ['Hero', 'Features', 'Pricing', 'Quotes', 'More'];
const PRICING_CARDS = ['Cards', 'Rows'];

/** The category bar: Pricing's flyout open under it, its layouts as cards, and a Pricing section added under the
 *  hero. */
export function SectionLibraryScene() {
  return (
    <Scene>
      <Card x={14} y={14} w={206} h={28} r={9}>
        {BAR_KINDS.map((k, i) => {
          const on = k === 'Pricing';
          return (
            <g key={k}>
              {on ? (
                <rect
                  x={20 + i * 40}
                  y={19}
                  width={38}
                  height={18}
                  rx={5}
                  className="fill-brand-50 stroke-brand-300"
                  strokeWidth={0.75}
                />
              ) : null}
              <Label
                x={39 + i * 40}
                y={31}
                anchor="middle"
                size={8}
                weight={600}
                tone={on ? 'accent' : 'body'}
              >
                {k}
              </Label>
            </g>
          );
        })}
      </Card>
      <Card x={74} y={48} w={146} h={150} r={10}>
        <Label x={86} y={64} size={8} weight={700} tone="muted">
          PRICING SECTIONS
        </Label>
        {PRICING_CARDS.map((c, i) => {
          const y = 72 + i * 58;
          const on = i === 0;
          return (
            <g key={c}>
              <rect
                x={82}
                y={y}
                width={130}
                height={52}
                rx={6}
                className={on ? 'fill-brand-50 stroke-brand-400' : 'fill-slate-50 stroke-slate-200'}
                strokeWidth={on ? 1.4 : 0.75}
              />
              {[0, 1, 2].map((n) => (
                <rect
                  key={n}
                  x={90 + n * 40}
                  y={y + 8}
                  width={34}
                  height={22}
                  rx={3}
                  className="fill-white stroke-slate-300"
                  strokeWidth={0.6}
                />
              ))}
              <Label x={90} y={y + 43} size={8} weight={600} tone={on ? 'accent' : 'body'}>
                {c}
              </Label>
            </g>
          );
        })}
      </Card>
      <Arrow from={[212, 100]} to={[226, 116]} kind="elbow" />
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

/** Theme Studio: presets, type, the palette with a lock, corners and motion, Shuffle and Remix, and the site in it. */
export function ThemeStudioScene() {
  return (
    <Scene>
      <Card x={12} y={10} w={200} h={220} r={10}>
        <Label x={24} y={26} size={9} weight={700} tone="muted">
          THEME STUDIO
        </Label>
        <Label x={24} y={44} size={8} weight={700} tone="strong">
          Type
        </Label>
        <Label x={24} y={60} size={13} weight={700} tone="strong">
          Aa
        </Label>
        <Label x={50} y={56} size={8.5} weight={600} tone="body">
          Fraunces
        </Label>
        <Label x={50} y={67} size={8} tone="muted">
          with Inter
        </Label>
        <Label x={24} y={86} size={8} weight={700} tone="strong">
          Palette
        </Label>
        <Swatch x={24} y={94} fill="fill-cyan-700" role="Accent" locked />
        <Swatch x={56} y={94} fill="fill-amber-50" role="Background" />
        <Swatch x={88} y={94} fill="fill-slate-900" role="Text" />
        <Swatch x={120} y={94} fill="fill-orange-300" role="Surface" />
        <Label x={24} y={142} size={8} weight={700} tone="strong">
          Corners
        </Label>
        <Segmented
          x={62}
          y={134}
          w={140}
          h={16}
          items={['Square', 'Soft', 'Round']}
          active={1}
          size={8}
        />
        <Label x={24} y={166} size={8} weight={700} tone="strong">
          Motion
        </Label>
        <Segmented
          x={62}
          y={158}
          w={140}
          h={16}
          items={['None', 'Calm', 'Lively', 'Snappy']}
          active={1}
          size={8}
        />
        <rect x={24} y={190} width={80} height={24} rx={8} className="fill-brand-600" />
        <Label x={64} y={202.5} anchor="middle" size={9} weight={700} tone="onAccent">
          Shuffle
        </Label>
        <rect
          x={112}
          y={190}
          width={88}
          height={24}
          rx={8}
          className="fill-white stroke-slate-200"
          strokeWidth={0.75}
        />
        <Label x={156} y={202.5} anchor="middle" size={9} weight={600} tone="body">
          Remix
        </Label>
      </Card>
      <SitePage
        x={226}
        y={34}
        w={162}
        h={176}
        at="desktop"
        accent="fill-cyan-700 help-art-as-drawn"
        title="Harbour"
      />
      <Lock x={384} y={26} />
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
