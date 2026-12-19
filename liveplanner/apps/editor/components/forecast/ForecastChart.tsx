'use client';

// Forecast's likelihood chart (docs/specs/026-plan/forecast.md "The answers", "Accessibility"): a bar for each week
// from today, its height how likely the work is done by that week's end, dashed lines at 50% and 85%, the dates along
// the foot thinned to fit. One stop in the Tab order: ← and → step from week to week, Home and End to the ends, each
// announced; a list of every week sits under it for a screen reader. Drawn in the tool (Tailwind's ink, light and
// dark) or in a Dashboard slot (the slot's own colours, `colours`).
import { useId, useState, type KeyboardEvent } from 'react';
import type { ForecastLikelihood } from '@liveplanner/items';
import { FLOW_DAY_LABEL_PX } from '@/components/plan/views/flow-chart-model';
import { forecastDayLabel, likelihoodLabel, weekEndDay } from './forecast-words';

export type ForecastChartColours = { bar: string; text: string; muted: string; grid: string };

const PAD = { left: 32, right: 30, top: 8, bottom: 20 };
const BAR_GAP_SHARE = 0.22;
const BAR_MAX_PX = 28;
const LINES = [
  { share: 0.5, label: '50%' },
  { share: 0.85, label: '85%' },
] as const;

export function ForecastChart({
  likelihood,
  p50,
  p85,
  todayDay,
  width,
  height,
  summary,
  colours,
}: {
  likelihood: readonly ForecastLikelihood[];
  p50: number | null;
  p85: number | null;
  todayDay: number;
  width: number;
  height: number;
  // The answer in words: the chart's name.
  summary: string;
  colours?: ForecastChartColours;
}) {
  const [active, setActive] = useState<number | null>(null);
  const listId = useId();
  const n = likelihood.length;
  const plot = {
    x: PAD.left,
    y: PAD.top,
    w: Math.max(1, width - PAD.left - PAD.right),
    h: Math.max(1, height - PAD.top - PAD.bottom),
  };
  const foot = plot.y + plot.h;
  const slot = plot.w / Math.max(1, n);
  const bar = Math.max(1, Math.min(BAR_MAX_PX, slot * (1 - BAR_GAP_SHARE)));
  const yOf = (share: number) => foot - share * plot.h;
  // The foot names weeks by the day they end, thinned to fit, the last always.
  // A label with a year ("15 Jan 2027", a forecast reaching into next year) takes more room than "30 Nov".
  const widest = likelihood.reduce(
    (m, p) => Math.max(m, forecastDayLabel(weekEndDay(todayDay, p.week), todayDay).length),
    0,
  );
  const labelPx = Math.max(FLOW_DAY_LABEL_PX, widest * 6 + 12);
  const fit = Math.max(1, Math.floor(plot.w / labelPx));
  const step = Math.max(1, Math.ceil(n / fit));
  const feet = likelihood.filter((_, i) => (n - 1 - i) % step === 0);
  const point = active !== null ? likelihood[active] : undefined;
  const ink = colours
    ? { bar: { fill: colours.bar }, text: { fill: colours.text }, muted: { fill: colours.muted } }
    : null;
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    if (n === 0) return;
    const at = active ?? -1;
    const next =
      e.key === 'ArrowRight'
        ? Math.min(n - 1, at + 1)
        : e.key === 'ArrowLeft'
          ? Math.max(0, at < 0 ? n - 1 : at - 1)
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : null;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
  };
  return (
    <div className="relative">
      <div
        role="group"
        tabIndex={0}
        aria-label={`Likelihood by date. ${summary}`}
        onKeyDown={move}
        onBlur={() => setActive(null)}
        className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        data-forecast-chart=""
      >
        <svg
          aria-hidden
          width="100%"
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="block overflow-visible"
          onPointerLeave={() => setActive(null)}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const x = r.width > 0 ? ((e.clientX - r.left) * width) / r.width : 0;
            const i = Math.floor((x - plot.x) / slot);
            setActive(i >= 0 && i < n ? i : null);
          }}
        >
          <g fontSize={10} className={ink ? undefined : 'fill-slate-500 dark:fill-slate-400'}>
            {[0, 0.5, 1].map((s) => (
              <text
                key={s}
                x={plot.x - 6}
                y={yOf(s) + 3.5}
                textAnchor="end"
                className="tabular-nums"
                {...(ink ? ink.muted : {})}
              >
                {Math.round(s * 100)}%
              </text>
            ))}
            {feet.map((p) => {
              const i = p.week - 1;
              return (
                <text
                  key={p.week}
                  x={plot.x + (i + 0.5) * slot}
                  y={foot + 14}
                  textAnchor="middle"
                  {...(ink ? ink.muted : {})}
                >
                  {forecastDayLabel(weekEndDay(todayDay, p.week), todayDay)}
                </text>
              );
            })}
          </g>
          <line
            x1={plot.x}
            x2={plot.x + plot.w}
            y1={foot}
            y2={foot}
            strokeWidth={1}
            {...(colours
              ? { stroke: colours.grid }
              : { className: 'stroke-slate-200 dark:stroke-slate-700' })}
          />
          {likelihood.map((p, i) => {
            const h = Math.max(p.share > 0 ? 1.5 : 0, p.share * plot.h);
            const strong = p85 !== null && p.week >= p85;
            const mid = p50 !== null && p.week >= p50;
            return (
              <g key={p.week}>
                {i === active ? (
                  <rect
                    x={plot.x + i * slot}
                    y={plot.y}
                    width={slot}
                    height={plot.h}
                    fillOpacity={0.06}
                    {...(ink ? ink.text : { className: 'fill-slate-900 dark:fill-white' })}
                  />
                ) : null}
                {h > 0 ? (
                  <rect
                    x={plot.x + i * slot + (slot - bar) / 2}
                    y={foot - h}
                    width={bar}
                    height={h}
                    rx={Math.min(3, bar / 2)}
                    fillOpacity={strong ? 1 : mid ? 0.7 : 0.4}
                    {...(ink ? ink.bar : { className: 'fill-brand-600 dark:fill-brand-400' })}
                  />
                ) : null}
              </g>
            );
          })}
          {LINES.map(({ share, label }) => (
            <g key={label}>
              <line
                x1={plot.x}
                x2={plot.x + plot.w}
                y1={yOf(share)}
                y2={yOf(share)}
                strokeWidth={1.25}
                strokeDasharray="4 3"
                strokeOpacity={0.75}
                {...(colours
                  ? { stroke: colours.text }
                  : { className: 'stroke-slate-700 dark:stroke-slate-200' })}
              />
              <text
                x={plot.x + plot.w + 4}
                y={yOf(share) + 3.5}
                fontSize={10}
                fontWeight={600}
                {...(ink ? ink.text : { className: 'fill-slate-700 dark:fill-slate-200' })}
              >
                {label}
              </text>
            </g>
          ))}
        </svg>
      </div>
      {/* The week under the pointer or the keys, said as it changes. */}
      <p
        aria-live="polite"
        className="mt-1 h-4 text-center text-[11px] tabular-nums text-slate-600 dark:text-slate-300"
        style={colours ? { color: colours.muted } : undefined}
      >
        {point ? likelihoodLabel(point.week, point.share, todayDay) : ''}
      </p>
      <ul id={listId} aria-label="Likelihood by week" className="sr-only">
        {likelihood.map((p) => (
          <li key={p.week}>{likelihoodLabel(p.week, p.share, todayDay)}</li>
        ))}
      </ul>
    </div>
  );
}
