// The site editor's panels, drawn for the marketing scenes from livesite/docs/specs/004-interface-design/
// site-editor.md: Pages (with Components and Started From), Theme Studio and the Section Library on the left; the
// Design panel, Connect Content and Publish on the right. Each a fixed size on the scene's stage.

import type { ExampleSite, SiteTheme } from '../site-mock/sites';
import {
  at,
  BRAND,
  BRAND_INK,
  BRAND_LINE,
  BRAND_SOFT,
  FAINT,
  HAIRLINE,
  INK,
  MUTED,
  Panel,
} from './scene-chrome';

export const LEFT = { x: 16, y: 70, w: 210 };
export const RIGHT = { x: 974, y: 70, w: 210 };

// Each connected app's colour, for the small mark a connected route or section carries.
export const APP_COLOUR = {
  livedocuments: '#d97706',
  liveknowledge: '#65a30d',
  liveplanner: '#7c3aed',
  livedesign: '#e11d48',
} as const;
export type ConnectedApp = keyof typeof APP_COLOUR;

function AppDot({ x, y, app }: { x: number; y: number; app: ConnectedApp }) {
  return <rect x={x} y={y} width={10} height={10} rx={3} fill={APP_COLOUR[app]} />;
}

function Tick({ x, y, delay }: { x: number; y: number; delay?: number }) {
  return (
    <g
      className={delay === undefined ? undefined : 'ss-a ss-pop'}
      style={delay === undefined ? undefined : at(delay)}
    >
      <circle cx={x} cy={y} r={8} fill="#059669" />
      <path
        d={`M${x - 3.5} ${y} l2.4 2.6 l4.6 -5`}
        stroke="#ffffff"
        strokeWidth={1.8}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

function Heading({ y, label }: { y: number; label: string }) {
  return (
    <text x={16} y={y} fontSize={10.5} fontWeight={650} letterSpacing={0.6} className={MUTED}>
      {label.toUpperCase()}
    </text>
  );
}

/** Pages: the site's routes in nav order, then its Components and what it was Started From. */
export function PagesPanel({
  site,
  active = 0,
  h = 470,
}: {
  site: ExampleSite;
  active?: number;
  h?: number;
}) {
  return (
    <Panel {...LEFT} h={h} title="Pages">
      <text x={LEFT.w - 22} y={28} fontSize={16} className={MUTED}>
        +
      </text>
      {site.routes.map((r, i) => (
        <g key={r.route} transform={`translate(8 ${44 + i * 30})`}>
          {i === active ? (
            <rect width={LEFT.w - 16} height={26} rx={7} className={BRAND_SOFT} />
          ) : null}
          <text
            x={10}
            y={17}
            fontSize={12}
            fontWeight={i === active ? 650 : 500}
            className={i === active ? BRAND_INK : INK}
          >
            {r.title}
          </text>
          {r.connected ? <AppDot x={LEFT.w - 104} y={8} app={r.connected} /> : null}
          <text x={LEFT.w - 26} y={17} fontSize={11} textAnchor="end" className={MUTED}>
            {r.route}
          </text>
        </g>
      ))}
      <line x1={16} x2={LEFT.w - 16} y1={210} y2={210} className={HAIRLINE} />
      <Heading y={234} label="Components" />
      {['Header', 'Card', 'Footer'].map((name, i) => (
        <g key={name} transform={`translate(16 ${246 + i * 30})`}>
          <rect width={34} height={22} rx={4} className={FAINT} />
          <rect
            x={5}
            y={6}
            width={18}
            height={3}
            rx={1.5}
            className="fill-slate-300 dark:fill-slate-600"
          />
          <rect
            x={5}
            y={13}
            width={24}
            height={3}
            rx={1.5}
            className="fill-slate-300 dark:fill-slate-600"
          />
          <text x={44} y={15} fontSize={12} className={INK}>
            {name}
          </text>
        </g>
      ))}
      <line x1={16} x2={LEFT.w - 16} y1={350} y2={350} className={HAIRLINE} />
      <Heading y={374} label="Started From" />
      <g transform="translate(16 386)">
        <rect width={LEFT.w - 32} height={44} rx={9} className={FAINT} />
        <AppDot x={10} y={10} app="livedesign" />
        <text x={28} y={19} fontSize={12} fontWeight={600} className={INK}>
          {`${site.name} wireframe`}
        </text>
        <text x={28} y={35} fontSize={11} className={MUTED}>
          livedesign · Open
        </text>
      </g>
    </Panel>
  );
}

function Swatch({
  x,
  y,
  colour,
  locked,
}: {
  x: number;
  y: number;
  colour: string;
  locked?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        width={30}
        height={30}
        rx={8}
        fill={colour}
        className="stroke-slate-200 dark:stroke-slate-700"
        strokeWidth={1}
      />
      {locked ? (
        <g transform="translate(19 -5)">
          <circle
            cx={6}
            cy={6}
            r={7}
            className="fill-white stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-600"
            strokeWidth={1}
          />
          <rect
            x={3}
            y={5.5}
            width={6}
            height={4.5}
            rx={1}
            className="fill-slate-600 dark:fill-slate-300"
          />
          <path
            d="M4.2 5.5 v-1.4 a1.8 1.8 0 0 1 3.6 0 v1.4"
            fill="none"
            className="stroke-slate-600 dark:stroke-slate-300"
            strokeWidth={1}
          />
        </g>
      ) : null}
    </g>
  );
}

function Segmented({
  y,
  options,
  on,
  delay,
}: {
  y: number;
  options: string[];
  on: number;
  delay?: number;
}) {
  const w = (LEFT.w - 32) / options.length;
  return (
    <g transform={`translate(16 ${y})`}>
      <rect width={LEFT.w - 32} height={26} rx={8} className={FAINT} />
      <rect
        x={on * w + 2}
        y={2}
        width={w - 4}
        height={22}
        rx={6}
        className={`fill-white dark:fill-slate-700 ${delay === undefined ? '' : 'ss-a ss-pop'}`}
        style={delay === undefined ? undefined : at(delay)}
      />
      {options.map((o, i) => (
        <text
          key={o}
          x={i * w + w / 2}
          y={17}
          fontSize={11}
          fontWeight={i === on ? 650 : 500}
          textAnchor="middle"
          className={i === on ? INK : MUTED}
        >
          {o}
        </text>
      ))}
    </g>
  );
}

/** Theme Studio: presets, the type pairing, the palette with its locks, shape, motion, Shuffle and Remix. */
export function ThemePanel({
  from,
  to,
  shuffle,
}: {
  from: SiteTheme;
  to: SiteTheme;
  shuffle: number;
}) {
  return (
    <Panel {...LEFT} h={520} title="Theme Studio">
      <Heading y={54} label="Presets" />
      {[from, to].map((t, i) => (
        <g key={t.name} transform={`translate(${16 + i * 92} 64)`}>
          <rect
            width={84}
            height={50}
            rx={9}
            fill={t.bg}
            className={i === 1 ? BRAND_LINE : 'stroke-slate-200 dark:stroke-slate-700'}
            strokeWidth={i === 1 ? 2 : 1}
          />
          <text
            x={10}
            y={24}
            fontSize={13}
            fontFamily={t.heading}
            fontWeight={t.headingWeight}
            fill={t.ink}
          >
            Aa
          </text>
          <rect x={10} y={32} width={30} height={8} rx={Math.min(4, t.radius)} fill={t.accent} />
          <text x={42} y={66} fontSize={10.5} textAnchor="middle" className={MUTED}>
            {t.name}
          </text>
        </g>
      ))}
      <Heading y={152} label="Type" />
      <g transform="translate(16 162)">
        <rect width={LEFT.w - 32} height={40} rx={9} className={FAINT} />
        <text
          x={12}
          y={26}
          fontSize={17}
          fontFamily={to.heading}
          fontWeight={to.headingWeight}
          className={INK}
        >
          Aa
        </text>
        <text x={44} y={18} fontSize={11} fontWeight={600} className={INK}>
          Heading and body
        </text>
        <text x={44} y={32} fontSize={10.5} className={MUTED}>
          Contrast Between Sizes 1.33
        </text>
      </g>
      <Heading y={226} label="Palette" />
      {[to.bg, to.ink, to.accent, to.band, to.surface].map((c, i) => (
        <Swatch key={i} x={16 + i * 36} y={236} colour={c} locked={i === 2} />
      ))}
      <text x={16} y={290} fontSize={11} className={BRAND_INK} fontWeight={600}>
        From a Photo
      </text>
      <Tick x={LEFT.w - 70} y={286} />
      <text x={LEFT.w - 58} y={290} fontSize={11} className={MUTED}>
        AA passes
      </text>
      <Heading y={320} label="Corners" />
      <Segmented y={330} options={['Square', 'Soft', 'Round']} on={to.radius >= 10 ? 1 : 0} />
      <Heading y={382} label="Motion" />
      <Segmented y={392} options={['None', 'Calm', 'Lively', 'Snappy']} on={1} />
      <g transform="translate(16 450)">
        <g className="ss-a ss-press" style={at(shuffle)}>
          <rect width={84} height={32} rx={16} className={BRAND} />
          <text x={42} y={21} fontSize={12} fontWeight={650} fill="#ffffff" textAnchor="middle">
            Shuffle
          </text>
        </g>
      </g>
      <g transform="translate(108 450)">
        <rect width={86} height={32} rx={16} className={`${FAINT} ${HAIRLINE}`} strokeWidth={1} />
        <text x={43} y={21} fontSize={12} fontWeight={600} textAnchor="middle" className={INK}>
          Remix
        </text>
      </g>
    </Panel>
  );
}

const KINDS = ['Hero', 'Features', 'Work', 'Gallery', 'Team', 'Pricing'];
const CONNECTED: { name: string; app: ConnectedApp }[] = [
  { name: 'Articles', app: 'livedocuments' },
  { name: 'Docs', app: 'liveknowledge' },
  { name: 'Forms', app: 'liveplanner' },
  { name: 'Designs', app: 'livedesign' },
];

/** The Section Library: each kind a small preview in the site's own Theme; the connected kinds below. */
export function SectionsPanel({ theme, picked }: { theme: SiteTheme; picked: number }) {
  const tile = (x: number, y: number, name: string, i: number, app?: ConnectedApp) => (
    <g key={name} transform={`translate(${x} ${y})`}>
      <rect
        width={84}
        height={56}
        rx={9}
        fill={theme.bg}
        className={i === picked ? BRAND_LINE : 'stroke-slate-200 dark:stroke-slate-700'}
        strokeWidth={i === picked ? 2 : 1}
      />
      <rect x={8} y={9} width={34} height={5} rx={2} fill={theme.ink} />
      <rect x={8} y={18} width={52} height={3} rx={1.5} fill={theme.muted} opacity={0.5} />
      <rect x={8} y={26} width={22} height={8} rx={Math.min(4, theme.radius)} fill={theme.accent} />
      {app ? <AppDot x={68} y={8} app={app} /> : null}
      <text x={42} y={72} fontSize={10.5} textAnchor="middle" className={MUTED}>
        {name}
      </text>
    </g>
  );
  return (
    <Panel {...LEFT} h={560} title="Section Library">
      {KINDS.map((k, i) => tile(16 + (i % 2) * 94, 46 + Math.floor(i / 2) * 84, k, i))}
      <Heading y={316} label="Connected" />
      {CONNECTED.map((c, i) =>
        tile(16 + (i % 2) * 94, 328 + Math.floor(i / 2) * 84, c.name, KINDS.length + i, c.app),
      )}
    </Panel>
  );
}

/** The Design panel: the breakpoint switch at its top, then the selection's text style with an override's dot. */
export function DesignPanel({ dot }: { dot: number }) {
  return (
    <Panel {...RIGHT} h={330} title="Heading 1 in Hero">
      <Segmented y={44} options={['Desktop', 'Tablet', 'Phone']} on={2} />
      <text x={16} y={92} fontSize={10.5} className={MUTED}>
        Phone has its own size.
      </text>
      <text x={16} y={106} fontSize={10.5} className={MUTED}>
        Everything else follows Desktop.
      </text>
      {[
        ['Font', 'Georgia'],
        ['Weight', 'Regular'],
        ['Size', '42'],
        ['Line', '0.98'],
      ].map(([k, v], i) => (
        <g key={k} transform={`translate(16 ${128 + i * 34})`}>
          <rect width={RIGHT.w - 32} height={28} rx={7} className={FAINT} />
          <text x={10} y={18} fontSize={11.5} className={MUTED}>
            {k}
          </text>
          <text
            x={RIGHT.w - 54}
            y={18}
            fontSize={11.5}
            fontWeight={600}
            textAnchor="end"
            className={INK}
          >
            {v}
          </text>
          {k === 'Size' ? (
            <circle
              cx={RIGHT.w - 44}
              cy={14}
              r={4}
              className="ss-a ss-pop fill-brand-500"
              style={at(dot)}
            />
          ) : null}
        </g>
      ))}
      <text x={16} y={286} fontSize={11.5} fontWeight={600} className={BRAND_INK}>
        Clear Override
      </text>
    </Panel>
  );
}

/** Connect Content: the app, then the item, then how it shows. */
export function ConnectPanel({ start }: { start: number }) {
  const apps: ConnectedApp[] = ['livedocuments', 'liveknowledge', 'liveplanner', 'livedesign'];
  return (
    <Panel {...RIGHT} h={420} title="Connect Content">
      {apps.map((app, i) => (
        <g key={app} transform={`translate(12 ${44 + i * 32})`}>
          {i === 0 ? (
            <rect
              width={RIGHT.w - 24}
              height={28}
              rx={7}
              className={`${BRAND_SOFT} ss-a ss-fade`}
              style={at(start)}
            />
          ) : null}
          <AppDot x={10} y={9} app={app} />
          <text x={28} y={18} fontSize={12} fontWeight={i === 0 ? 650 : 500} className={INK}>
            {app}
          </text>
        </g>
      ))}
      <line x1={16} x2={RIGHT.w - 16} y1={180} y2={180} className={HAIRLINE} />
      <text x={16} y={204} fontSize={12} fontWeight={650} className={INK}>
        Journal articles
      </text>
      {['Why we bake at 2am', 'A trip to Shipton Mill', 'Our winter rye'].map((t, i) => (
        <g key={t} transform={`translate(16 ${216 + i * 28})`}>
          <Tick x={8} y={10} delay={start + 0.6 + i * 0.25} />
          <text x={24} y={14} fontSize={11.5} className={INK}>
            {t}
          </text>
        </g>
      ))}
      <text x={16} y={322} fontSize={11} className={MUTED}>
        Show the latest 3
      </text>
      <text x={16} y={340} fontSize={11} className={MUTED}>
        Each its own page at /journal/*
      </text>
      <g transform={`translate(16 ${362})`}>
        <rect width={RIGHT.w - 32} height={36} rx={18} className={BRAND} />
        <text
          x={(RIGHT.w - 32) / 2}
          y={23}
          fontSize={12.5}
          fontWeight={650}
          fill="#ffffff"
          textAnchor="middle"
        >
          Connect
        </text>
      </g>
    </Panel>
  );
}

/** Publish: progress, the addresses with their states, and the speed checks. */
export function PublishPanel({ site, start }: { site: ExampleSite; start: number }) {
  const steps = ['Building', 'Checking', 'Publishing'];
  const domain = site.address.replace('.livesite.app', '.com');
  return (
    <Panel {...RIGHT} h={470} title="Publish">
      {steps.map((s, i) => (
        <g key={s} transform={`translate(16 ${44 + i * 28})`}>
          <Tick x={9} y={9} delay={start + i * 0.5} />
          <text x={26} y={13} fontSize={12} className={INK}>
            {s}
          </text>
        </g>
      ))}
      <line x1={16} x2={RIGHT.w - 16} y1={136} y2={136} className={HAIRLINE} />
      <Heading y={158} label="Addresses" />
      <g transform="translate(16 168)">
        <rect width={RIGHT.w - 32} height={44} rx={9} className={FAINT} />
        <text x={10} y={19} fontSize={11.5} fontWeight={600} className={INK}>
          {site.address}
        </text>
        <circle
          cx={14}
          cy={32}
          r={3.5}
          fill="#059669"
          className="ss-a ss-pop"
          style={at(start + 1.6)}
        />
        <text x={22} y={36} fontSize={10.5} className={MUTED}>
          Live
        </text>
      </g>
      <g transform="translate(16 220)">
        <rect width={RIGHT.w - 32} height={70} rx={9} className={FAINT} />
        <text x={10} y={19} fontSize={11.5} fontWeight={600} className={INK}>
          {domain}
        </text>
        <rect
          x={RIGHT.w - 66}
          y={7}
          width={24}
          height={14}
          rx={7}
          className="fill-amber-100 dark:fill-amber-500/20"
        />
        <text
          x={RIGHT.w - 54}
          y={17.5}
          fontSize={8.5}
          fontWeight={700}
          textAnchor="middle"
          className="fill-amber-800 dark:fill-amber-200"
        >
          Pro
        </text>
        <circle cx={14} cy={32} r={3.5} fill="#d97706" />
        <text x={22} y={36} fontSize={10.5} className={MUTED}>
          Waiting for DNS
        </text>
        <text
          x={10}
          y={56}
          fontSize={10}
          fontFamily="ui-monospace, Menlo, monospace"
          className={MUTED}
        >
          CNAME www → {site.address.split('.')[0]}…
        </text>
      </g>
      <line x1={16} x2={RIGHT.w - 16} y1={306} y2={306} className={HAIRLINE} />
      <Heading y={328} label="Speed" />
      {[
        ['Largest paint', '0.8 s'],
        ['Layout shift', '0'],
        ['Response', '40 ms'],
        ['Page weight', '62 KB'],
      ].map(([k, v], i) => (
        <g key={k} transform={`translate(16 ${340 + i * 28})`}>
          <circle cx={6} cy={8} r={4} fill="#059669" />
          <text x={18} y={12} fontSize={11.5} className={INK}>
            {k}
          </text>
          <text
            x={RIGHT.w - 32}
            y={12}
            fontSize={11.5}
            fontWeight={600}
            textAnchor="end"
            className={INK}
          >
            {v}
          </text>
        </g>
      ))}
    </Panel>
  );
}

/** Ask AI: a question about the site and an answer that names the pages it read. */
export function AskPanel({ start }: { start: number }) {
  return (
    <Panel {...RIGHT} h={330} title="Ask AI">
      <g transform="translate(40 44)">
        <rect width={RIGHT.w - 56} height={46} rx={12} className={BRAND} />
        <text x={12} y={19} fontSize={11.5} fill="#ffffff">
          Which pages still say
        </text>
        <text x={12} y={35} fontSize={11.5} fill="#ffffff">
          v4.1?
        </text>
      </g>
      <g transform="translate(16 104)">
        <g className="ss-a ss-rise" style={at(start)}>
          <rect width={RIGHT.w - 48} height={120} rx={12} className={FAINT} />
          {[
            'Two: the Product page and',
            'the Pricing page. The docs',
            'and changelog already say',
            'v4.2.',
          ].map((l, i) => (
            <text key={i} x={12} y={22 + i * 17} fontSize={11.5} className={INK}>
              {l}
            </text>
          ))}
          {['/product', '/pricing'].map((r, i) => (
            <g key={r} transform={`translate(${12 + i * 72} 92)`}>
              <rect width={64} height={18} rx={9} className={BRAND_SOFT} />
              <text
                x={32}
                y={12.5}
                fontSize={10}
                fontWeight={600}
                textAnchor="middle"
                className={BRAND_INK}
              >
                {r}
              </text>
            </g>
          ))}
        </g>
      </g>
      <g transform="translate(16 280)">
        <rect
          width={RIGHT.w - 32}
          height={32}
          rx={16}
          className={`${FAINT} ${HAIRLINE}`}
          strokeWidth={1}
        />
        <text x={14} y={20} fontSize={11.5} className={MUTED}>
          Ask about this site
        </text>
      </g>
    </Panel>
  );
}
