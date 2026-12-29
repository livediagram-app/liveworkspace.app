// The Pages beat's card art (lib/landing-content.tsx "pages"): the Pages sidebar's site map, a page at one breakpoint
// with the switch between them, an override's dot, and a site started from a livedesign wireframe.

import { Frame } from '@liveworkspace/marketing-site/components/feature-art/shared';
import { at } from '@liveworkspace/marketing-site/components/feature-art/page-kit';
import { BAKERY } from '../site-mock/sites';
import { Glyph, type GlyphName } from '../site-scene/scene-glyphs';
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
 * Pages: the Pages sidebar's site map, as the editor draws it. Quiet one-line rows: Home with its house, each page
 * with its route at the right, a collection's pages (a database glyph) nested under the page their address sits in,
 * and More on the page open; the header's menu follows the pages' order.
 */
export function RoutesArt() {
  const rows = BAKERY.routes;
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <rect x={20} y={8} width={120} height={80} rx={6} className={CHROME} strokeWidth={0.7} />
        <text x={28} y={20} fontSize={7} fontWeight={650} className={TEXT}>
          Pages
          <tspan dx={3} fontWeight={500} className={SOFT}>
            {rows.length}
          </tspan>
        </text>
        {rows.map((r, i) => {
          const nested = r.route.split('/').filter(Boolean).length > 1;
          const collection = r.route.endsWith('/*');
          const indent = nested ? 7 : 0;
          const glyph: GlyphName = i === 0 ? 'house' : collection ? 'database' : 'page';
          return (
            <g key={r.route} transform={`translate(24 ${25 + i * 12})`}>
              {i === 0 ? (
                <rect
                  width={112}
                  height={11}
                  rx={3}
                  className="fill-brand-50 dark:fill-brand-400/10"
                />
              ) : null}
              {nested ? (
                <line
                  x1={6.5}
                  x2={6.5}
                  y1={-1}
                  y2={12}
                  strokeWidth={0.5}
                  className="stroke-slate-200 dark:stroke-slate-700"
                />
              ) : null}
              <Glyph
                name="chevronRight"
                x={1.5 + indent}
                y={3.5}
                size={4}
                className="text-slate-400 dark:text-slate-500"
              />
              <Glyph
                name={glyph}
                x={7 + indent}
                y={2.5}
                size={6}
                className={
                  i === 0
                    ? 'text-brand-700 dark:text-brand-300'
                    : 'text-slate-500 dark:text-slate-400'
                }
              />
              <text
                x={16 + indent}
                y={7.8}
                fontSize={6}
                fontWeight={i === 0 ? 650 : 500}
                className={i === 0 ? 'fill-brand-950 dark:fill-brand-50' : TEXT}
              >
                {r.title}
              </text>
              {i === 0 ? (
                <Glyph
                  name="ellipsis"
                  x={101}
                  y={2.5}
                  size={6}
                  className="text-slate-500 dark:text-slate-400"
                />
              ) : (
                <text x={108} y={7.8} fontSize={5.2} textAnchor="end" className={SOFT}>
                  {r.route}
                </text>
              )}
            </g>
          );
        })}
        {/* The site's menu follows the pages' order. */}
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
          {['Heroes', 'Content', 'Proof'].map((name, i) => (
            <text
              key={name}
              x={70 + i * 24}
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
          <tspan dx={3} fontWeight={500} className={SOFT}>
            · iPad Pro 11"
          </tspan>
        </text>
        <MiniSite x={102} y={34} w={96} h={56} bp="tablet" />
      </svg>
    </Frame>
  );
}

/** Overrides: the Design panel on Phone (as the device chose it). The heading's Align is set to Centre there, so the
 *  Align label gains its dot and Reset, and the Editing line says what it has of its own with Reset to Desktop. */
export function OverrideArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <MiniSite x={24} y={10} w={40} h={78} bp="phone" />
        <rect x={26} y={21.5} width={36} height={12} fill="none" stroke={CYAN} strokeWidth={0.9} />
        <rect x={86} y={10} width={190} height={78} rx={6} className={CHROME} strokeWidth={0.7} />
        {/* The Editing line: the device's chip, the dot, what is its own, Reset to Desktop. */}
        <g transform="translate(94 17)">
          <rect width={30} height={12} rx={3.5} className={WELL} />
          <Glyph name="phone" x={3} y={3} size={6} className="text-slate-600 dark:text-slate-300" />
          <text x={11} y={8.3} fontSize={5.6} fontWeight={650} className={TEXT}>
            Phone
          </text>
          <circle cx={36} cy={6} r={1.6} fill={CYAN} className="fa-e-pop" style={at(0.5)} />
          <text x={41} y={8.3} fontSize={5.6} className={SOFT}>
            Own alignment.
          </text>
          <text
            x={174}
            y={8.3}
            fontSize={5.6}
            fontWeight={650}
            textAnchor="end"
            className={CYAN_TEXT}
          >
            Reset to Desktop
          </text>
        </g>
        <line
          x1={86}
          x2={276}
          y1={35}
          y2={35}
          strokeWidth={0.5}
          className="stroke-slate-200 dark:stroke-slate-700"
        />
        {/* Align: its label row with the dot and Reset, then the three choices, Centre picked. */}
        <g transform="translate(94 44)">
          <text y={5} fontSize={5.8} fontWeight={600} className={TEXT}>
            Align
          </text>
          <circle cx={20} cy={3} r={1.6} fill={CYAN} className="fa-e-pop" style={at(0.5)} />
          <text
            x={150}
            y={5}
            fontSize={5.6}
            fontWeight={600}
            textAnchor="end"
            className={CYAN_TEXT}
          >
            Reset
          </text>
          <text x={174} y={5} fontSize={5.6} fontWeight={600} textAnchor="end" className={TEXT}>
            Centre
          </text>
          <rect y={10} width={174} height={16} rx={4} className={WELL} />
          <rect
            x={59}
            y={11.5}
            width={56}
            height={13}
            rx={3}
            className="fill-white dark:fill-slate-700"
          />
          {(['alignStart', 'alignCentre', 'alignEnd'] as const).map((g, i) => (
            <Glyph
              key={g}
              name={g}
              x={26 + i * 58}
              y={14.5}
              size={7}
              className={
                i === 1 ? 'text-slate-800 dark:text-white' : 'text-slate-400 dark:text-slate-500'
              }
            />
          ))}
        </g>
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
