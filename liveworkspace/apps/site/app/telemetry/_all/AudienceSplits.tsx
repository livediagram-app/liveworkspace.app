import { useMemo } from 'react';
import type { TelemetrySummary, TelemetryWindowKey } from '@liveworkspace/telemetry';
import { useSiteAppearance } from '@/lib/appearance/appearance-hooks';
import { fmtDay } from '../_shared/chart-utils';
import { methodsBeganNote, methodsCounted } from '../_shared/methods-counted';
import type { StackSeries } from '../_shared/StackTrendChart';
import { methodLine, NOT_KNOWN_LINE } from '../_shared/split-lines';
import { TrendBadge } from '../_shared/TrendBadge';
import { windowLabel } from '../_shared/windows';
import { formatShare, TOTAL, type AudienceScope, type ComparedRow } from './apps-compared';
import { ChartBlock, SECOND } from './ChartBlock';
import {
  methodView,
  onPlatform,
  visitorSeries,
  visitorsSince,
  visitorView,
  type AudienceSplitView,
  type MethodSplit,
} from './audience-splits';
import { TABLE_CELL, TABLE_HEAD, TOTAL_ROW } from './styles';
import { appName } from '../AppBrand';

type Paint = { className?: string; style?: { backgroundColor: string } };

// A kind's colour: a method's own (split-lines.ts, the same in each app's stacks), Likely Real the scope's accent and
// Likely Bots the charts' neutral slate.
function paintOf(kind: string, appearance: 'light' | 'dark'): Paint {
  if (kind === 'Real') return { className: 'bg-brand-500' };
  if (kind === 'Bot') return { className: 'bg-slate-500 dark:bg-slate-400' };
  return { style: { backgroundColor: methodLine(kind)[appearance] } };
}

// New accounts and sign-ins by the method used, with a total of their own, and new visitors split into likely real and
// likely bots, adding up to the tile above (liveworkspace/docs/specs/008-telemetry/telemetry.md "How people sign in" and
// "Likely real and likely bots"): for the section's scope and window.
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
  const counted = useMemo(() => methodsCounted(summary), [summary]);
  const methods = (split: MethodSplit) =>
    methodView(summary, scope, split, active, counted.comparable[active]);
  const { appearance } = useSiteAppearance();
  const visitors = useMemo(() => visitorSeries(summary, scope), [summary, scope]);
  const judgedSince = useMemo(() => visitorsSince(summary), [summary]);
  const inWindow = active === 'today' ? 'today' : `in the ${windowLabel(active).toLowerCase()}`;

  return (
    <>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SplitTable
          title="Sign-Ups by Method"
          head="Method"
          none={`No new accounts ${inWindow}.`}
          view={methods('signUps')}
          inWindow={inWindow}
          against={against}
        />
        <SplitTable
          title="Sign-Ins by Method"
          head="Method"
          none={`No sign-ins with a method ${inWindow}.`}
          view={methods('signIns')}
          inWindow={inWindow}
          against={against}
        />
      </div>
      <Note>
        {[
          scope === TOTAL
            ? 'Each new liveworkspace account counts once, by the method that made it, and each sign-in with a method counts once, on any app or on liveworkspace.app.'
            : `Each new liveworkspace account made from ${appName(scope)} counts once, by the method that made it, and each sign-in with a method there counts once.`,
          'The totals differ from the Sign-Ups and Sign-Ins tiles, which count per app, and also count someone opening an app already signed in.',
          scope === TOTAL &&
            platformNote(
              onPlatform(summary, 'signUps', active),
              onPlatform(summary, 'signIns', active),
            ),
          methodsBeganNote(counted.began),
        ]}
      </Note>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SplitTable
          title="New Visitors, Real or Bot"
          head="Visitor"
          none={`No new visitors ${inWindow}.`}
          view={visitorView(summary, scope, active, {
            now: row.now.newVisitors,
            before: row.before.newVisitors,
          })}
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
              color: NOT_KNOWN_LINE[appearance],
              values,
              dash: NOT_KNOWN_LINE.dash,
            };
          })}
        />
      </div>
      <Note>
        {[
          'An estimate, not a fact about anyone.',
          judgedSince === 'none' && 'Nothing has been counted as real or bot yet.',
          typeof judgedSince === 'number' &&
            `Counted as real or bot since ${fmtDay(judgedSince)}. Anything before is Not Known.`,
        ]}
      </Note>
    </>
  );
}

const some = (n: number, one: string) => `${n.toLocaleString('en-GB')} ${one}${n === 1 ? '' : 's'}`;

// What All Apps has that no app in the picker does, so the apps not adding up to it isn't read as a mistake.
function platformNote(accounts: number, signIns: number): string | null {
  const parts = [
    accounts > 0 && some(accounts, 'new account'),
    signIns > 0 && some(signIns, 'sign-in'),
  ].filter(Boolean);
  if (parts.length === 0) return null;
  const were = accounts + signIns === 1 ? 'was' : 'were';
  return `Of the totals above, ${parts.join(' and ')} ${were} on liveworkspace.app itself, which no single app’s numbers include.`;
}

// The sentences under a pair of blocks: what their numbers mean, and when they began.
function Note({ children }: { children: readonly (string | false | null)[] }) {
  return (
    <p className="mt-3 max-w-3xl text-xs leading-relaxed text-slate-500 dark:text-slate-400">
      {children.filter(Boolean).join(' ')}
    </p>
  );
}

function SplitTable({
  title,
  head,
  none,
  view: { rows, total, comparable, totalComparable },
  inWindow,
  against,
}: {
  title: string;
  head: string;
  none: string;
  view: AudienceSplitView;
  inWindow: string;
  against: string | null;
}) {
  const { appearance } = useSiteAppearance();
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
              const paint = paintOf(r.kind, appearance);
              return r.now > 0 && r.share !== null ? (
                <span
                  key={r.kind}
                  className={`h-full min-w-1 ${paint.className ?? ''}`}
                  style={{ ...paint.style, flexGrow: r.now, flexBasis: 0 }}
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
                  const paint = paintOf(r.kind, appearance);
                  return (
                    <tr key={r.kind}>
                      <th scope="row" className={`${TABLE_CELL} font-normal`}>
                        <span className="flex items-center gap-2 text-left">
                          <span
                            aria-hidden
                            className={`h-2.5 w-2.5 shrink-0 rounded-sm ${paint.className ?? ''}`}
                            style={paint.style}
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
                          rising={r.kind === 'Bot' ? 'neutral' : 'good'}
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
                  <td className={TABLE_CELL}>{formatShare(total.share)}</td>
                  <td className={TABLE_CELL}>
                    <Change
                      now={total.now}
                      before={total.before}
                      against={totalComparable ? against : null}
                    />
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
