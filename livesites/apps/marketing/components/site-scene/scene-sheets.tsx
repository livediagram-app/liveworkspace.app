// The two sheets the scenes open on the right, drawn as the editor draws them at 1440 wide: Publish
// (livesites/docs/specs/004-interface-design/site-editor.md "Publish"), a side sheet over a dimmed editor, titled with
// the site's name, its progress card ticking each step to Published, the addresses with their states and the last
// publish's speed; and Connect Content, in the right panel's place, picking a livedocuments item, how it shows and
// its page per article, with Cancel and Connect at its foot.

import { capBandBaselineY } from '@liveworkspace/icons';
import type { ExampleSite } from '../site-mock/sites';
import { Glyph } from './scene-glyphs';
import {
  at,
  BRAND,
  BRAND_INK,
  BRAND_SOFT,
  CloseWell,
  FAINT,
  FIELD,
  GLYPH_MUTED,
  HAIRLINE,
  INK,
  LANE,
  MUTED,
  STAGE_H,
  STAGE_W,
  SUBTLE,
} from './scene-kit';
import { PanelHead } from './scene-panels';

const GREEN = 'fill-emerald-600 dark:fill-emerald-400';
const STEPS = [
  'Saved site read',
  'Pictures ready',
  'Pages built, no editor code sent to visitors',
  'Every link checked',
  'Sent to 300 cities worldwide',
  'Live',
];

function Tick({ x, y, delay }: { x: number; y: number; delay?: number }) {
  return (
    <g
      className={delay === undefined ? undefined : 'ss-a ss-pop'}
      style={delay === undefined ? undefined : at(delay)}
    >
      <Glyph
        name="check"
        x={x}
        y={y}
        size={12}
        className="text-emerald-600 dark:text-emerald-400"
      />
    </g>
  );
}

/** A section heading in the sheet, in small capitals as the editor sets it. */
function Heading({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <text
      x={x}
      y={capBandBaselineY(y, 10)}
      fontSize={10}
      fontWeight={650}
      letterSpacing={0.5}
      className={MUTED}
    >
      {label.toUpperCase()}
    </text>
  );
}

/** The sheet's width at the scenes' scale: 460 px at 1440. */
const SHEET_W = 383;

/**
 * Publish: a side sheet at the right over the dimmed editor. `start` is when Publish was pressed: the sheet slides
 * in, its progress bar fills as each step is ticked, and it settles on Published with Open Site; then, unless
 * `short` (the hero, whose window shows only its top), the custom domain waiting for its DNS record and the speed of
 * the last publish.
 */
export function PublishSheet({
  site,
  start,
  short,
}: {
  site: ExampleSite;
  start: number;
  short?: boolean;
}) {
  const x = STAGE_W - SHEET_W;
  const pad = 20;
  const w = SHEET_W - pad * 2;
  const tick = (i: number) => start + 0.5 + i * 0.32;
  const done = tick(STEPS.length - 1) + 0.2;
  const domain = `${site.address.replace('livesites.app/live/', '')}.com`;
  return (
    <g>
      <rect
        width={STAGE_W}
        height={STAGE_H}
        className="ss-a ss-fade fill-slate-900/25 dark:fill-slate-950/55"
        style={at(start)}
      />
      <g className="ss-a ss-slide" style={at(start)}>
        <rect
          x={x}
          y={-1}
          width={SHEET_W + 1}
          height={STAGE_H + 2}
          className="fill-white dark:fill-slate-900"
          filter="url(#ss-pop)"
        />
        <g transform={`translate(${x} 0)`}>
          <text x={pad} y={capBandBaselineY(34, 15)} fontSize={15} fontWeight={700} className={INK}>
            {`Publish ${site.name}`}
          </text>
          {/* The real sheet closes through its round well alone, no Help (PublishSheet's HeaderCloseWell). */}
          <CloseWell x={SHEET_W - pad - 36} y={16} />

          {/* The progress card: the bar fills as each step is ticked off, then Published and Open Site. */}
          <g transform={`translate(${pad} 66)`}>
            <rect
              x={0.5}
              y={0.5}
              width={w}
              height={178}
              rx={13}
              strokeWidth={1}
              className="fill-slate-50 stroke-slate-200 dark:fill-slate-800/60 dark:stroke-slate-700"
            />
            <g className="ss-a ss-xout" style={at(done)}>
              <text
                x={13}
                y={capBandBaselineY(20, 12.5)}
                fontSize={12.5}
                fontWeight={650}
                className={INK}
              >
                Publishing
              </text>
            </g>
            <g className="ss-a ss-fade" style={at(done)}>
              <text
                x={13}
                y={capBandBaselineY(20, 12.5)}
                fontSize={12.5}
                fontWeight={650}
                className={INK}
              >
                Published
              </text>
              <text
                x={w - 13}
                y={capBandBaselineY(20, 11.5)}
                fontSize={11.5}
                fontWeight={550}
                textAnchor="end"
                className={BRAND_INK}
              >
                Open Site
              </text>
            </g>
            <rect
              x={13}
              y={34}
              width={w - 26}
              height={7}
              rx={3.5}
              className="fill-slate-200 dark:fill-slate-700"
            />
            <rect
              x={13}
              y={34}
              width={w - 26}
              height={7}
              rx={3.5}
              className="ss-a ss-grow fill-emerald-500"
              style={{ ...at(start + 0.3), animationDuration: `${done - start - 0.3}s` }}
            />
            {STEPS.map((s, i) => (
              <g key={s} transform={`translate(13 ${54 + i * 20})`}>
                <Tick x={0} y={0} delay={tick(i)} />
                <text
                  x={19}
                  y={10}
                  fontSize={11.5}
                  className={`${SUBTLE} ss-a ss-fade`}
                  style={at(tick(i))}
                >
                  {s}
                </text>
              </g>
            ))}
          </g>

          <Heading x={pad} y={272} label="Addresses" />
          <g transform={`translate(${pad} 284)`}>
            <rect x={0.5} y={0.5} width={w} height={48} rx={10} className={FIELD} strokeWidth={1} />
            <circle cx={17} cy={24.5} r={4} className={`${GREEN} ss-a ss-pop`} style={at(done)} />
            <text x={30} y={20} fontSize={12} fontWeight={650} className={INK}>
              {site.address}
            </text>
            <text x={30} y={35} fontSize={11} className={SUBTLE}>
              Live
            </text>
            <Glyph name="copy" x={w - 44} y={18} size={12} className={GLYPH_MUTED} />
            <Glyph name="open" x={w - 22} y={18} size={12} className={GLYPH_MUTED} />
          </g>
          {short ? null : (
            <g className="ss-a ss-fade" style={at(done + 0.3)}>
              <g transform={`translate(${pad} 340)`}>
                <rect
                  x={0.5}
                  y={0.5}
                  width={w}
                  height={96}
                  rx={10}
                  className={FIELD}
                  strokeWidth={1}
                />
                <circle cx={17} cy={24.5} r={4} className="fill-amber-500" />
                <text x={30} y={20} fontSize={12} fontWeight={650} className={INK}>
                  {`www.${domain}`}
                </text>
                <text x={30} y={35} fontSize={11} className={SUBTLE}>
                  Can’t see the DNS record yet
                </text>
                <rect
                  x={12.5}
                  y={48.5}
                  width={w - 24}
                  height={36}
                  rx={7}
                  className={`${FAINT} stroke-slate-900/10 dark:stroke-white/10`}
                  strokeWidth={1}
                />
                {[
                  ['Type', 'Name', 'Value'],
                  ['CNAME', 'www', 'sites.livesites.app'],
                ].map((row, r) =>
                  row.map((cell, c) => (
                    <text
                      key={`${r}-${c}`}
                      x={22 + [0, 56, 100][c]!}
                      y={62 + r * 15}
                      fontSize={10}
                      fontFamily="ui-monospace, Menlo, monospace"
                      className={r === 0 ? MUTED : INK}
                    >
                      {cell}
                    </text>
                  )),
                )}
              </g>
              <Heading x={pad} y={466} label="Speed, Last Publish" />
              <text
                x={pad + w}
                y={capBandBaselineY(466, 10)}
                fontSize={10}
                textAnchor="end"
                className={MUTED}
              >
                Estimated
              </text>
              {[
                ['Largest Paint', '0.8 s'],
                ['Layout Shift', '0'],
                ['Response', '40 ms'],
              ].map(([k, v], i) => {
                const tw = (w - 16) / 3;
                return (
                  <g key={k} transform={`translate(${pad + i * (tw + 8)} 478)`}>
                    <rect
                      width={tw}
                      height={58}
                      rx={10}
                      className="fill-emerald-50 dark:fill-emerald-950/40"
                    />
                    <text
                      x={10}
                      y={17}
                      fontSize={10}
                      className="fill-emerald-800 dark:fill-emerald-200"
                    >
                      {k}
                    </text>
                    <text
                      x={10}
                      y={36}
                      fontSize={15}
                      fontWeight={700}
                      className="fill-slate-900 dark:fill-white"
                    >
                      {v}
                    </text>
                    <text
                      x={10}
                      y={50}
                      fontSize={9.5}
                      fontWeight={550}
                      className="fill-emerald-800 dark:fill-emerald-200"
                    >
                      Good
                    </text>
                  </g>
                );
              })}
            </g>
          )}
        </g>
      </g>
    </g>
  );
}

/** livedocuments' mark, as an item from it shows: its colour under the page glyph. */
function DocsMark({ x, y, size = 22 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={size} height={size} rx={size * 0.28} fill="#d97706" />
      <Glyph name="page" x={size * 0.2} y={size * 0.2} size={size * 0.6} className="text-white" />
    </g>
  );
}

/**
 * Connect Content, in the right panel's place: what it does, a search of the person's livedocuments items with one
 * picked, Show as segments, A Page per Article and where those pages go, then Cancel and Connect at its foot.
 * `start` picks the item; Connect is pressed after.
 */
export function ConnectPanel({ start }: { start: number }) {
  const L = 14;
  const R = LANE.w - 14;
  const items = [
    ['The Journal', '24 articles'],
    ['Recipes', '9 articles'],
    ['Staff Handbook', '6 articles'],
  ];
  const shows = [
    ['Latest 3', 52],
    ['Grid', 32],
    ['List', 30],
    ['Featured and List', 102],
  ] as const;
  const foot = STAGE_H - LANE.row - 52;
  return (
    <g>
      <PanelHead title="Connect Content" />
      <DocsMark x={L} y={58} size={20} />
      {[
        'Fill this section from your other',
        'apps. It updates when the source',
        'changes. This section reads from',
        'livedocuments.',
      ].map((line, i) => (
        <text key={line} x={L + 30} y={70 + i * 15} fontSize={11} className={SUBTLE}>
          {line}
        </text>
      ))}
      <rect
        x={L + 0.5}
        y={126.5}
        width={R - L - 1}
        height={30}
        rx={8}
        className={FIELD}
        strokeWidth={1}
      />
      <Glyph name="search" x={L + 9} y={135.5} size={12} className={GLYPH_MUTED} />
      <text x={L + 28} y={capBandBaselineY(142, 11.5)} fontSize={11.5} className={MUTED}>
        Search Articles
      </text>
      {items.map(([name, holds], i) => (
        <g key={name} transform={`translate(${L} ${166 + i * 42})`}>
          {i === 0 ? (
            <rect
              width={R - L}
              height={38}
              rx={8}
              className={`${BRAND_SOFT} ss-a ss-fade`}
              style={at(start)}
            />
          ) : null}
          <DocsMark x={8} y={9} size={20} />
          <text x={36} y={16} fontSize={12} fontWeight={600} className={INK}>
            {name}
          </text>
          <text x={36} y={30} fontSize={10.5} className={MUTED}>
            {holds}
          </text>
          {i === 0 ? (
            <g className="ss-a ss-pop" style={at(start)}>
              <Glyph
                name="check"
                x={R - L - 24}
                y={12.5}
                size={13}
                className="text-brand-700 dark:text-brand-300"
              />
            </g>
          ) : null}
        </g>
      ))}
      <line x1={0} x2={LANE.w} y1={300} y2={300} className={HAIRLINE} />
      <text x={L} y={capBandBaselineY(318, 11)} fontSize={11} fontWeight={550} className={SUBTLE}>
        Show
      </text>
      <rect x={L} y={329} width={R - L} height={28} rx={8} className={FAINT} />
      {shows.map(([label, w], i) => {
        const x = L + 2 + shows.slice(0, i).reduce((a, [, sw]) => a + sw + 1, 0);
        return (
          <g key={label} transform={`translate(${x} 331)`}>
            {i === 0 ? (
              <rect
                width={w}
                height={24}
                rx={6.5}
                className="fill-white dark:fill-slate-700"
                filter="url(#ss-lift)"
              />
            ) : null}
            <text
              x={w / 2}
              y={capBandBaselineY(12, 10.5)}
              fontSize={10.5}
              fontWeight={i === 0 ? 600 : 500}
              textAnchor="middle"
              className={i === 0 ? INK : SUBTLE}
            >
              {label}
            </text>
          </g>
        );
      })}
      <g transform="translate(0 372)">
        <rect
          x={L}
          y={0}
          width={14}
          height={14}
          rx={3.5}
          className="fill-brand-600 dark:fill-brand-500"
        />
        <Glyph name="check" x={L + 2} y={2} size={10} className="text-white" />
        <text x={L + 22} y={capBandBaselineY(7, 11.5)} fontSize={11.5} className={INK}>
          A Page per Article
        </text>
      </g>
      <text x={L} y={capBandBaselineY(410, 11)} fontSize={11} fontWeight={550} className={SUBTLE}>
        Posts Go Under
      </text>
      <rect
        x={L + 0.5}
        y={421.5}
        width={R - L - 1}
        height={30}
        rx={8}
        className={FIELD}
        strokeWidth={1}
      />
      <text
        x={L + 10}
        y={capBandBaselineY(437, 11.5)}
        fontSize={11.5}
        fontFamily="ui-monospace, Menlo, monospace"
        className={INK}
      >
        /journal
      </text>
      <text x={L} y={capBandBaselineY(466, 10)} fontSize={10} className={MUTED}>
        Each article its own page at /journal/*
      </text>
      <line x1={0} x2={LANE.w} y1={foot - 14} y2={foot - 14} className={HAIRLINE} />
      <text
        x={L + 30}
        y={capBandBaselineY(foot + 9, 12.5)}
        fontSize={12.5}
        fontWeight={550}
        textAnchor="middle"
        className={INK}
      >
        Cancel
      </text>
      <g className="ss-a ss-press" style={at(start + 1.2)}>
        <rect x={R - 140} y={foot - 8} width={140} height={34} rx={9} className={BRAND} />
        <text
          x={R - 70}
          y={capBandBaselineY(foot + 9, 12.5)}
          fontSize={12.5}
          fontWeight={650}
          textAnchor="middle"
          fill="#ffffff"
        >
          Connect
        </text>
      </g>
    </g>
  );
}
