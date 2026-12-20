// The site editor's panels, drawn for the marketing scenes from livesite/docs/specs/004-interface-design/
// site-editor.md: the Pages sidebar's site map on the left; in the right panel, one at a time, Design (with its
// breakpoint switch), Style, the Section Library, Connect Content, Publish and Ask AI. Each is drawn in its own
// coordinates: the site map from under the menu card's row, a right panel from under the corner card's row, LANE.w
// wide.

import { type ExampleSite, type SiteTheme } from '../site-mock/sites';
import { AppDot, Body, type ConnectedApp, Heading, Segmented, Tick, W } from './scene-panel-parts';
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
  SIDEBAR,
} from './scene-chrome';
/**
 * The Pages sidebar's site map (site-editor.md "Pages sidebar"): Home with its house, then each page by route, a
 * page nested under the page whose route is its parent path; each page in the header's navigation carries its place
 * in it as a small number, one left out shows an eye struck through and a quieter title. The current page is
 * highlighted.
 */
export function SiteMap({ site, active = 0 }: { site: ExampleSite; active?: number }) {
  const routes = new Set(site.routes.map((r) => r.route));
  const parentOf = (route: string) => route.slice(0, route.lastIndexOf('/')) || '/';
  return (
    <g transform={`translate(0 ${SIDEBAR.row})`}>
      <text x={16} y={32} fontSize={10.5} fontWeight={650} letterSpacing={0.6} className={MUTED}>
        PAGES
      </text>
      {site.routes.map((r, i) => {
        const nested =
          r.route !== '/' && parentOf(r.route) !== '/' && routes.has(parentOf(r.route));
        const navAt = site.nav.indexOf(r.title);
        const indent = nested ? 18 : 0;
        const on = i === active;
        const hidden = i > 0 && navAt < 0;
        return (
          <g key={r.route} transform={`translate(8 ${44 + i * 34})`}>
            {on ? <rect width={SIDEBAR.w - 16} height={30} rx={8} className={BRAND_SOFT} /> : null}
            <g transform={`translate(${12 + indent} 8)`}>
              {i === 0 ? (
                <path
                  d="M1 7 L7 1.8 L13 7 V13 H1 Z"
                  fill="none"
                  strokeWidth={1.5}
                  strokeLinejoin="round"
                  className={on ? 'stroke-brand-700 dark:stroke-brand-300' : 'stroke-slate-500'}
                />
              ) : navAt >= 0 ? (
                <text
                  x={7}
                  y={11}
                  fontSize={11}
                  fontWeight={650}
                  textAnchor="middle"
                  className={MUTED}
                >
                  {navAt + 1}
                </text>
              ) : (
                <g
                  fill="none"
                  strokeWidth={1.3}
                  strokeLinecap="round"
                  className="stroke-slate-400 dark:stroke-slate-500"
                >
                  <path d="M1 7 Q7 1 13 7 Q7 13 1 7 Z" />
                  <path d="M2 12 L12 2" />
                </g>
              )}
            </g>
            <text
              x={36 + indent}
              y={19.5}
              fontSize={12.5}
              fontWeight={on ? 650 : 500}
              className={on ? BRAND_INK : hidden ? MUTED : INK}
            >
              {r.title}
            </text>
            {r.connected ? (
              <AppDot x={SIDEBAR.w - 44 - r.route.length * 6.2} y={10} app={r.connected} />
            ) : null}
            <text x={SIDEBAR.w - 28} y={19.5} fontSize={11} textAnchor="end" className={MUTED}>
              {r.route}
            </text>
          </g>
        );
      })}
    </g>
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
  const tw = (W - 44) / 2;
  const tile = (x: number, y: number, name: string, i: number, app?: ConnectedApp) => (
    <g key={name} transform={`translate(${x} ${y})`}>
      <rect
        width={tw}
        height={58}
        rx={9}
        fill={theme.bg}
        className={i === picked ? BRAND_LINE : 'stroke-slate-200 dark:stroke-slate-700'}
        strokeWidth={i === picked ? 2 : 1}
      />
      <rect x={10} y={10} width={44} height={6} rx={2} fill={theme.ink} />
      <rect x={10} y={21} width={70} height={3} rx={1.5} fill={theme.muted} opacity={0.5} />
      <rect x={10} y={29} width={52} height={3} rx={1.5} fill={theme.muted} opacity={0.5} />
      <rect
        x={10}
        y={39}
        width={26}
        height={9}
        rx={Math.min(4.5, theme.radius)}
        fill={theme.accent}
      />
      {app ? <AppDot x={tw - 20} y={10} app={app} /> : null}
      <text x={tw / 2} y={74} fontSize={10.5} textAnchor="middle" className={MUTED}>
        {name}
      </text>
    </g>
  );
  return (
    <Body title="Section Library">
      {KINDS.map((k, i) => tile(16 + (i % 2) * (tw + 12), 48 + Math.floor(i / 2) * 86, k, i))}
      <Heading y={322} label="Connected" />
      {CONNECTED.map((c, i) =>
        tile(
          16 + (i % 2) * (tw + 12),
          334 + Math.floor(i / 2) * 86,
          c.name,
          KINDS.length + i,
          c.app,
        ),
      )}
    </Body>
  );
}

/**
 * The Design panel: the breakpoint switch at its top (the same setting as the toolbar's, a dot on Phone for the
 * override it holds), a line saying what Phone has of its own, then the selection's text style, the size overridden
 * at Phone with its dot and its own Reset to Desktop.
 */
export function DesignPanel({ dot }: { dot: number }) {
  return (
    <Body title="Heading in Hero">
      <Segmented
        y={44}
        options={['Desktop', 'Tablet', 'Phone']}
        on={2}
        dot={{ at: 2, delay: dot }}
      />
      <text x={16} y={92} fontSize={10.5} className={MUTED}>
        Edits here apply to Phone only.
      </text>
      <text x={16} y={106} fontSize={10.5} className={MUTED}>
        Phone has its own size.
      </text>
      {[
        ['Font', 'Georgia'],
        ['Weight', 'Regular'],
        ['Size', '42'],
        ['Line', '0.98'],
      ].map(([k, v], i) => (
        <g key={k} transform={`translate(16 ${128 + i * 34 + (i > 2 ? 18 : 0)})`}>
          <rect width={W - 32} height={28} rx={7} className={FAINT} />
          <text x={10} y={18} fontSize={11.5} className={MUTED}>
            {k}
          </text>
          <text x={W - 54} y={18} fontSize={11.5} fontWeight={600} textAnchor="end" className={INK}>
            {v}
          </text>
          {k === 'Size' ? (
            <circle
              cx={W - 44}
              cy={14}
              r={4}
              className="ss-a ss-pop fill-brand-500"
              style={at(dot)}
            />
          ) : null}
          {k === 'Size' ? (
            <text
              x={W - 32}
              y={44}
              fontSize={10.5}
              fontWeight={600}
              textAnchor="end"
              className={`${BRAND_INK} ss-a ss-fade`}
              style={at(dot)}
            >
              Reset to Desktop
            </text>
          ) : null}
        </g>
      ))}
    </Body>
  );
}

/** Connect Content: the app, then the item, then how it shows. */
export function ConnectPanel({ start }: { start: number }) {
  const apps: ConnectedApp[] = ['livedocuments', 'liveknowledge', 'liveplanner', 'livedesign'];
  return (
    <Body title="Connect Content">
      {apps.map((app, i) => (
        <g key={app} transform={`translate(12 ${44 + i * 32})`}>
          {i === 0 ? (
            <rect
              width={W - 24}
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
      <line x1={16} x2={W - 16} y1={180} y2={180} className={HAIRLINE} />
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
        <rect width={W - 32} height={36} rx={18} className={BRAND} />
        <text
          x={(W - 32) / 2}
          y={23}
          fontSize={12.5}
          fontWeight={650}
          fill="#ffffff"
          textAnchor="middle"
        >
          Connect
        </text>
      </g>
    </Body>
  );
}

/** Publish: progress, the addresses with their states, and the speed checks. */
export function PublishPanel({ site, start }: { site: ExampleSite; start: number }) {
  const steps = ['Building', 'Checking', 'Publishing'];
  const domain = site.address.replace('.livesite.app', '.com');
  return (
    <Body title="Publish">
      {steps.map((s, i) => (
        <g key={s} transform={`translate(16 ${44 + i * 28})`}>
          <Tick x={9} y={9} delay={start + i * 0.5} />
          <text x={26} y={13} fontSize={12} className={INK}>
            {s}
          </text>
        </g>
      ))}
      <line x1={16} x2={W - 16} y1={136} y2={136} className={HAIRLINE} />
      <Heading y={158} label="Addresses" />
      <g transform="translate(16 168)">
        <rect width={W - 32} height={44} rx={9} className={FAINT} />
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
        <rect width={W - 32} height={70} rx={9} className={FAINT} />
        <text x={10} y={19} fontSize={11.5} fontWeight={600} className={INK}>
          {domain}
        </text>
        <rect
          x={W - 66}
          y={7}
          width={24}
          height={14}
          rx={7}
          className="fill-amber-100 dark:fill-amber-500/20"
        />
        <text
          x={W - 54}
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
      <line x1={16} x2={W - 16} y1={306} y2={306} className={HAIRLINE} />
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
          <text x={W - 32} y={12} fontSize={11.5} fontWeight={600} textAnchor="end" className={INK}>
            {v}
          </text>
        </g>
      ))}
    </Body>
  );
}

/** Ask AI: a question about the site and an answer that names the pages it read. */
export function AskPanel({ start }: { start: number }) {
  return (
    <Body title="Ask AI">
      <g transform="translate(40 44)">
        <rect width={W - 56} height={46} rx={12} className={BRAND} />
        <text x={12} y={19} fontSize={11.5} fill="#ffffff">
          Which pages still say
        </text>
        <text x={12} y={35} fontSize={11.5} fill="#ffffff">
          v4.1?
        </text>
      </g>
      <g transform="translate(16 104)">
        <g className="ss-a ss-rise" style={at(start)}>
          <rect width={W - 48} height={120} rx={12} className={FAINT} />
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
          width={W - 32}
          height={32}
          rx={16}
          className={`${FAINT} ${HAIRLINE}`}
          strokeWidth={1}
        />
        <text x={14} y={20} fontSize={11.5} className={MUTED}>
          Ask about this site
        </text>
      </g>
    </Body>
  );
}
