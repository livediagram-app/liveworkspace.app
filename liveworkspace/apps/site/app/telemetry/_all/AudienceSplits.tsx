import { useMemo } from 'react';
import type {
  TelemetrySplitKey,
  TelemetrySummary,
  TelemetryWindowKey,
} from '@liveworkspace/telemetry';
import { fmtDay } from '../_shared/chart-utils';
import type { StackSeries } from '../_shared/StackTrendChart';
import { TrendBadge } from '../_shared/TrendBadge';
import { windowLabel } from '../_shared/windows';
import { formatShare, type AudienceScope, type ComparedRow } from './apps-compared';
import { ChartBlock, SECOND } from './ChartBlock';
import {
  countingSince,
  SPLIT_KINDS,
  splitSeries,
  splitView,
  type AudienceSplitView,
} from './audience-splits';
import { TABLE_CELL, TABLE_HEAD, TOTAL_ROW } from './styles';

type Paint = { className: string; opacity?: number };
const NEUTRAL: Paint = { className: 'bg-slate-500 dark:bg-slate-400' };
const UNKNOWN: Paint = { className: 'bg-slate-300 dark:bg-slate-600' };

// A kind's colour: the methods in shades of the scope's accent, so another one in the list needs no colour chosen for
// it; what is not a method (Already Signed In, Likely Bots) the charts' neutral slate; Not Known the palest.
function paintOf(split: TelemetrySplitKey, kind: string): Paint {
  if (kind === 'Unknown') return UNKNOWN;
  if (kind === 'AlreadySignedIn' || kind === 'Bot') return NEUTRAL;
  const shades = SPLIT_KINDS[split].filter(
    (k) => k.token !== 'AlreadySignedIn' && k.token !== 'Bot',
  );
  const i = shades.findIndex((k) => k.token === kind);
  return {
    className: 'bg-brand-500',
    opacity: shades.length > 1 ? 1 - (0.6 * i) / (shades.length - 1) : 1,
  };
}

// Sign-ups and sign-ins by the method used, and new visitors split into likely real and likely bots
// (liveworkspace/docs/specs/008-telemetry/telemetry.md "How people sign in" and "Likely real and likely bots"): for the
// section's scope and window, each adding up to the tile above it.
export function AudienceSplits({
  summary,
  scope,
  row,
  active,
  against,
  highlight,
}: {
  summary: TelemetrySummary;
  scope: AudienceScope;
  row: ComparedRow;
  active: TelemetryWindowKey;
  against: string | null;
  highlight: number;
}) {
  const view = (split: TelemetrySplitKey) =>
    splitView(summary, scope, split, active, { now: row.now[split], before: row.before[split] });
  const visitors = useMemo(() => splitSeries(summary, scope, 'newVisitors'), [summary, scope]);
  const methodsSince = useMemo(() => countingSince(summary, ['signUps', 'signIns']), [summary]);
  const visitorsSince = useMemo(() => countingSince(summary, ['newVisitors']), [summary]);
  const inWindow = active === 'today' ? 'today' : `in the ${windowLabel(active).toLowerCase()}`;

  return (
    <>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SplitTable
          split="signUps"
          title="Sign-Ups by Method"
          head="Method"
          none={`No sign-ups ${inWindow}.`}
          view={view('signUps')}
          inWindow={inWindow}
          against={against}
        />
        <SplitTable
          split="signIns"
          title="Sign-Ins by Method"
          head="Method"
          none={`No sign-ins ${inWindow}.`}
          view={view('signIns')}
          inWindow={inWindow}
          against={against}
        />
      </div>
      <SinceNote since={methodsSince} what="by method" />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SplitTable
          split="newVisitors"
          title="New Visitors, Real or Bot"
          head="Visitor"
          none={`No new visitors ${inWindow}.`}
          view={view('newVisitors')}
          inWindow={inWindow}
          against={against}
        />
        <ChartBlock
          title="Real and Bot Visitors per Day"
          caption="New visitors per day, likely real and likely bots, last 30 days (UTC)"
          days={summary.daily?.days ?? []}
          highlight={highlight}
          totalLabel="New Visitors"
          series={visitors.map(({ kind, title, values }): StackSeries => {
            if (kind === 'Real') return { label: title, color: 'var(--color-brand-500)', values };
            if (kind === 'Bot') return { label: title, color: 'currentColor', values, ...SECOND };
            return {
              label: title,
              color: 'currentColor',
              values,
              className: 'text-slate-300 dark:text-slate-600',
            };
          })}
        />
      </div>
      <SinceNote since={visitorsSince} what="as real or bot">
        An estimate, not a fact about anyone.
      </SinceNote>
    </>
  );
}

// When counting by kind began, while the 30 days still reach behind it, so what came before isn't read as a split.
function SinceNote({
  since,
  what,
  children,
}: {
  since: ReturnType<typeof countingSince>;
  what: string;
  children?: string;
}) {
  if (since === null && !children) return null;
  return (
    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
      {[
        children,
        since === 'none' && `Nothing has been counted ${what} yet.`,
        typeof since === 'number' &&
          `Counted ${what} since ${fmtDay(since)}. Anything before is Not Known.`,
      ]
        .filter(Boolean)
        .join(' ')}
    </p>
  );
}

function SplitTable({
  split,
  title,
  head,
  none,
  view: { rows, total, comparable },
  inWindow,
  against,
}: {
  split: TelemetrySplitKey;
  title: string;
  head: string;
  none: string;
  view: AudienceSplitView;
  inWindow: string;
  against: string | null;
}) {
  return (
    <div>
      <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-200">{title}</h4>
      {total.now === 0 && total.before === 0 ? (
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{none}</p>
      ) : (
        <>
          <div
            aria-hidden
            className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          >
            {rows.map((r) => {
              const paint = paintOf(split, r.kind);
              return r.now > 0 ? (
                <span
                  key={r.kind}
                  className={`h-full min-w-1 ${paint.className}`}
                  style={{ flexGrow: r.now, flexBasis: 0, opacity: paint.opacity }}
                />
              ) : null;
            })}
          </div>
          <div className="relative mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">
                {title}, {inWindow}
              </caption>
              <thead>
                <tr>
                  <th scope="col" className={`${TABLE_HEAD} text-left!`}>
                    {head}
                  </th>
                  {['Count', 'Share', 'Change'].map((h) => (
                    <th key={h} scope="col" className={TABLE_HEAD}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((r) => {
                  const paint = paintOf(split, r.kind);
                  return (
                    <tr key={r.kind}>
                      <th scope="row" className={`${TABLE_CELL} font-normal`}>
                        {/* Balanced, so a phone never leaves "In" alone under "Already Signed". */}
                        <span className="flex items-center gap-2 text-left text-balance">
                          <span
                            aria-hidden
                            className={`h-2.5 w-2.5 shrink-0 rounded-sm ${paint.className}`}
                            style={{ opacity: paint.opacity }}
                          />
                          {r.title}
                        </span>
                      </th>
                      <td className={TABLE_CELL}>{r.now.toLocaleString('en-GB')}</td>
                      <td className={TABLE_CELL}>{formatShare(r.share)}</td>
                      <td className={TABLE_CELL}>
                        <Change
                          now={r.now}
                          before={r.before}
                          against={comparable && r.kind !== 'Unknown' ? against : null}
                          rising={
                            r.kind === 'Bot' || r.kind === 'AlreadySignedIn' ? 'neutral' : 'good'
                          }
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className={TOTAL_ROW}>
                  <th scope="row" className={`${TABLE_CELL} font-normal`}>
                    <span className="flex">Total</span>
                  </th>
                  <td className={TABLE_CELL}>{total.now.toLocaleString('en-GB')}</td>
                  <td className={TABLE_CELL}>{formatShare(total.now > 0 ? 1 : null)}</td>
                  <td className={TABLE_CELL}>
                    <Change now={total.now} before={total.before} against={against} />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function Change({
  now,
  before,
  against,
  rising,
}: {
  now: number;
  before: number;
  against: string | null;
  rising?: 'good' | 'neutral';
}) {
  if (!against) return '–';
  return (
    <span className="inline-flex justify-end">
      <TrendBadge now={now} before={before} against={against} rising={rising} />
    </span>
  );
}
