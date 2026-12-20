// The Pages beat's card art (lib/landing-content.tsx "pages"): the Pages sidebar's site map, a page at one breakpoint
// with the switch between them, an override's dot, and a site started from a livedesign wireframe.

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

/**
 * Pages: the Pages sidebar's site map. Home with its house, the pages by route, a page nested under the one its
 * address sits in, each one in the menu numbered in its order, and a collection page out of it (an eye struck
 * through); the header's menu follows those numbers.
 */
export function RoutesArt() {
  const rows = BAKERY.routes;
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <rect x={20} y={8} width={120} height={80} rx={6} className={CHROME} strokeWidth={0.7} />
        <text x={28} y={20} fontSize={7} fontWeight={700} className={TEXT}>
          Pages
        </text>
        {rows.map((r, i) => {
          const nested = r.route.split('/').filter(Boolean).length > 1;
          const navAt = BAKERY.nav.indexOf(r.title);
          const indent = nested ? 9 : 0;
          return (
            <g key={r.route} transform={`translate(24 ${25 + i * 12})`}>
              {i === 0 ? (
                <rect
                  width={112}
                  height={11}
                  rx={3}
                  className="fill-brand-50 dark:fill-brand-950"
                />
              ) : null}
              {i === 0 ? (
                <path
                  d="M4.6 6 L7.6 3.4 L10.6 6 V8.6 H4.6 Z"
                  fill="none"
                  strokeWidth={0.8}
                  strokeLinejoin="round"
                  className="stroke-brand-700 dark:stroke-brand-300"
                />
              ) : navAt >= 0 ? (
                <text
                  x={7.6}
                  y={7.8}
                  fontSize={5}
                  fontWeight={700}
                  textAnchor="middle"
                  className={SOFT}
                >
                  {navAt + 1}
                </text>
              ) : (
                <g
                  transform={`translate(${indent + 4.6} 3.2)`}
                  fill="none"
                  strokeWidth={0.7}
                  strokeLinecap="round"
                  className="stroke-slate-400 dark:stroke-slate-500"
                >
                  <path d="M0 2.4 Q3 -0.6 6 2.4 Q3 5.4 0 2.4 Z" />
                  <path d="M0.4 4.6 L5.6 0.2" />
                </g>
              )}
              <text
                x={13 + indent}
                y={7.8}
                fontSize={6}
                fontWeight={i === 0 ? 700 : 500}
                className={i === 0 ? CYAN_TEXT : navAt < 0 && i > 0 ? SOFT : TEXT}
              >
                {r.title}
              </text>
              {r.connected ? <AppMark x={70} y={2.5} app={r.connected} size={6} /> : null}
              <text x={108} y={7.8} fontSize={5.6} textAnchor="end" className={SOFT}>
                {r.route}
              </text>
            </g>
          );
        })}
        {/* The site's menu follows the numbers. */}
        <Flow x1={148} x2={170} y={48} />
        <g className="fa-e-pop" style={at(0.6)}>
          <rect
            x={172}
            y={34}
            width={116}
            height={28}
            rx={4}
            fill="#F6EFE4"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth={0.6}
          />
          <text x={177} y={51} fontSize={6} fontFamily="Georgia, serif" fill="#2B1D14">
            Harbour &amp; Hearth
          </text>
          {['Menu', 'Visit', 'Journal'].map((n, i) => (
            <text key={n} x={235 + i * 15} y={51} fontSize={4.6} fill="#5A4636">
              {n}
            </text>
          ))}
        </g>
      </svg>
    </Frame>
  );
}

/**
 * Breakpoints: the editor shows one page on one device at a time. The device selector at the toolbar's left, on
 * iPad Pro 11" here (or the keys 1, 2 and 3 for the three defaults), decides the breakpoint, and the frame below is
 * the page at Tablet with its line naming the device.
 */
export function BreakpointsArt() {
  const on = 1;
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <g transform="translate(76 6)">
          <rect width={136} height={15} rx={4.5} className={CHROME} strokeWidth={0.7} />
          {/* The device selector: the tablet, its name and a caret, on the brand tint. */}
          <rect
            x={1.5}
            y={1.5}
            width={62}
            height={12}
            rx={3.5}
            className="fill-brand-50 dark:fill-brand-950"
          />
          <rect
            x={6}
            y={4}
            width={5}
            height={7}
            rx={1}
            fill="none"
            className="stroke-brand-600 dark:stroke-brand-300"
            strokeWidth={0.7}
          />
          <text x={14} y={9.9} fontSize={5.6} fontWeight={700} className={CYAN_TEXT}>
            iPad Pro 11"
          </text>
          <path
            d="M56 6.5 l2 2 l2 -2"
            fill="none"
            className="stroke-brand-600 dark:stroke-brand-300"
            strokeWidth={0.7}
          />
          {/* The galleries. */}
          {['Heroes', 'Content'].map((name, i) => (
            <text
              key={name}
              x={70 + i * 30}
              y={9.9}
              fontSize={5.6}
              fontWeight={500}
              className={SOFT}
            >
              {name}
            </text>
          ))}
        </g>
        {/* The keys that pick them. */}
        {['1', '2', '3'].map((key, i) => (
          <g key={key} transform={`translate(${220 + i * 13} 8)`}>
            <rect
              width={10}
              height={10}
              rx={2.5}
              className={i === on ? 'fill-brand-50 stroke-brand-400 dark:fill-brand-950' : CHROME}
              strokeWidth={0.7}
            />
            <text
              x={5}
              y={7.1}
              fontSize={5.6}
              fontWeight={700}
              textAnchor="middle"
              className={i === on ? CYAN_TEXT : SOFT}
            >
              {key}
            </text>
          </g>
        ))}
        <text x={102} y={31} fontSize={5.2} className={SOFT}>
          <tspan fontWeight={700} className={TEXT}>
            Home
          </tspan>
          <tspan dx={3} fontWeight={600} className={CYAN_TEXT}>
            · iPad Pro 11"
          </tspan>
        </text>
        <MiniSite x={102} y={34} w={96} h={56} bp="tablet" />
      </svg>
    </Frame>
  );
}

/** Overrides: the Design panel's Editing line on Phone (as the device chose it), and a size set there marked with a
 *  dot, Reset to Desktop beside it. */
export function OverrideArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <MiniSite x={24} y={10} w={40} h={78} bp="phone" />
        <rect x={26} y={34} width={36} height={14} fill="none" stroke={CYAN} strokeWidth={0.9} />
        <rect x={86} y={10} width={190} height={78} rx={6} className={CHROME} strokeWidth={0.7} />
        <g transform="translate(94 18)">
          <rect width={28} height={13} rx={6.5} className={WELL} />
          <text x={14} y={8.8} fontSize={5.6} fontWeight={700} textAnchor="middle" className={TEXT}>
            Phone
          </text>
          <circle cx={34} cy={6.5} r={1.8} fill={CYAN} />
          <text x={40} y={8.8} fontSize={5.6} className={SOFT}>
            Own size.
          </text>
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
        <circle cx={240} cy={44} r={2.4} fill={CYAN} className="fa-e-pop" style={at(0.5)} />
        <text x={94} y={81} fontSize={5.8} fontWeight={700} className={CYAN_TEXT}>
          Reset to Desktop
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
