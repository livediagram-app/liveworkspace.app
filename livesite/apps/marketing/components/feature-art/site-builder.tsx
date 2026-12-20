// The Pages beat's card art (lib/landing-content.tsx "pages"): a site's pages as routes, a page at its three
// breakpoints, an override's dot, and a site started from a livedesign wireframe.

import { Frame } from '@liveworkspace/marketing-site/components/feature-art/shared';
import { at } from '@liveworkspace/marketing-site/components/feature-art/page-kit';
import { BAKERY } from '../site-mock/sites';
import {
  AppMark,
  Chip,
  CHROME,
  CYAN,
  CYAN_TEXT,
  Flow,
  MiniSite,
  SOFT,
  TEXT,
  WELL,
} from './site-kit';

/** Pages: the site's routes in nav order, one dragged to a new place, a connected route marked with its app. */
export function RoutesArt() {
  const rows = BAKERY.routes;
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <rect x={20} y={8} width={120} height={80} rx={6} className={CHROME} strokeWidth={0.7} />
        <text x={28} y={20} fontSize={7} fontWeight={700} className={TEXT}>
          Pages
        </text>
        {rows.map((r, i) => (
          <g key={r.route} transform={`translate(24 ${25 + i * 12})`}>
            {i === 0 ? (
              <rect width={112} height={11} rx={3} className="fill-brand-50 dark:fill-brand-950" />
            ) : null}
            <text
              x={5}
              y={7.8}
              fontSize={6}
              fontWeight={i === 0 ? 700 : 500}
              className={i === 0 ? CYAN_TEXT : TEXT}
            >
              {r.title}
            </text>
            {r.connected ? <AppMark x={66} y={2.5} app={r.connected} size={6} /> : null}
            <text x={108} y={7.8} fontSize={5.6} textAnchor="end" className={SOFT}>
              {r.route}
            </text>
          </g>
        ))}
        {/* The site's nav follows the list's order. */}
        <Flow x1={148} x2={170} y={48} />
        <g className="fa-e-pop" style={at(0.6)}>
          <rect
            x={176}
            y={34}
            width={104}
            height={28}
            rx={4}
            fill="#F6EFE4"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth={0.6}
          />
          <text x={182} y={51} fontSize={6.4} fontFamily="Georgia, serif" fill="#2B1D14">
            Harbour &amp; Hearth
          </text>
          {['Menu', 'Visit', 'Journal'].map((n, i) => (
            <text key={n} x={232 + i * 15} y={51} fontSize={4.6} fill="#5A4636">
              {n}
            </text>
          ))}
        </g>
      </svg>
    </Frame>
  );
}

/** Breakpoints: one page at Desktop, Tablet and Phone side by side, top aligned. */
export function BreakpointsArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        {[
          { bp: 'desktop' as const, x: 22, w: 128, label: 'Desktop · 1280' },
          { bp: 'tablet' as const, x: 160, w: 84, label: 'Tablet · 834' },
          { bp: 'phone' as const, x: 254, w: 39, label: 'Phone · 402' },
        ].map((f) => (
          <g key={f.bp}>
            <text
              x={f.x}
              y={12}
              fontSize={5.4}
              fontWeight={600}
              className={f.bp === 'desktop' ? CYAN_TEXT : SOFT}
            >
              {f.label}
            </text>
            <MiniSite x={f.x} y={16} w={f.w} h={74} bp={f.bp} />
          </g>
        ))}
      </svg>
    </Frame>
  );
}

/** Overrides: the breakpoint switch on Phone, and a size set there marked with a dot, Clear Override beside it. */
export function OverrideArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <MiniSite x={24} y={10} w={40} h={78} bp="phone" />
        <rect x={26} y={34} width={36} height={14} fill="none" stroke={CYAN} strokeWidth={0.9} />
        <rect x={86} y={10} width={190} height={78} rx={6} className={CHROME} strokeWidth={0.7} />
        <g transform="translate(94 18)">
          <rect width={174} height={13} rx={4} className={WELL} />
          {['Desktop', 'Tablet', 'Phone'].map((n, i) => (
            <g key={n}>
              {i === 2 ? (
                <rect
                  x={i * 58 + 1.5}
                  y={1.5}
                  width={55}
                  height={10}
                  rx={3}
                  className="fill-white dark:fill-slate-700"
                />
              ) : null}
              <text
                x={i * 58 + 29}
                y={8.8}
                fontSize={5.6}
                fontWeight={i === 2 ? 700 : 500}
                textAnchor="middle"
                className={i === 2 ? TEXT : SOFT}
              >
                {n}
              </text>
            </g>
          ))}
        </g>
        {[
          ['Size', '42'],
          ['Line', '0.98'],
        ].map(([k, v], i) => (
          <g key={k} transform={`translate(94 ${38 + i * 16})`}>
            <rect width={174} height={12} rx={3} className={WELL} />
            <text x={6} y={8.2} fontSize={5.8} className={SOFT}>
              {k}
            </text>
            <text x={160} y={8.2} fontSize={5.8} fontWeight={700} textAnchor="end" className={TEXT}>
              {v}
            </text>
          </g>
        ))}
        <circle cx={166} cy={44} r={2.4} fill={CYAN} className="fa-e-pop" style={at(0.5)} />
        <text x={94} y={81} fontSize={5.8} fontWeight={700} className={CYAN_TEXT}>
          Clear Override
        </text>
      </svg>
    </Frame>
  );
}

/** Started From: a livedesign wireframe becoming the site's page, the link to it kept. */
export function StartedFromArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <g>
          <rect
            x={22}
            y={14}
            width={100}
            height={68}
            rx={3}
            className="fill-white stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-600"
            strokeWidth={0.7}
          />
          <rect
            x={30}
            y={22}
            width={30}
            height={4}
            rx={1}
            className="fill-slate-300 dark:fill-slate-600"
          />
          <rect
            x={30}
            y={32}
            width={46}
            height={8}
            rx={1}
            className="fill-slate-200 dark:fill-slate-700"
          />
          <rect
            x={30}
            y={44}
            width={40}
            height={3}
            rx={1}
            className="fill-slate-200 dark:fill-slate-700"
          />
          <rect
            x={84}
            y={30}
            width={30}
            height={22}
            rx={2}
            className="fill-slate-200 dark:fill-slate-700"
          />
          {[0, 1, 2].map((i) => (
            <rect
              key={i}
              x={30 + i * 29}
              y={60}
              width={25}
              height={14}
              rx={2}
              className="fill-slate-200 dark:fill-slate-700"
            />
          ))}
          <AppMark x={22} y={4} app="livedesign" size={6} />
          <text x={31} y={9} fontSize={5.4} className={SOFT}>
            livedesign wireframe
          </text>
        </g>
        <Flow x1={130} x2={156} y={48} />
        <g className="fa-e-pop" style={at(0.5)}>
          <MiniSite x={164} y={14} w={112} h={68} />
        </g>
        <Chip
          x={196}
          y={84}
          w={74}
          label="Started From"
          className="fill-brand-50 dark:fill-brand-950"
          textClassName={CYAN_TEXT}
        />
      </svg>
    </Frame>
  );
}
