'use client';

import { useMemo, useState } from 'react';
import { CompactEmptyState } from '@liveworkspace/ui';
import {
  TELEMETRY_APPS,
  type TelemetrySummary,
  type TelemetryWindowKey,
} from '@liveworkspace/telemetry';
import type { Rising } from '../_shared/metric-series';
import { TrendBadge } from '../_shared/TrendBadge';
import { ActivityGlyph } from '../_shared/glyphs';
import { previousSpanLabel, windowHighlightFrom, windowLabel } from '../_shared/windows';
import {
  addSeries,
  audienceSeries,
  formatAverage,
  formatPer100,
  formatShare,
  hasAudience,
  ratio,
  scopeRow,
  TOTAL,
  type AudienceScope,
  type ComparedRow,
  type Comparison,
} from './apps-compared';
import { AudienceSplits } from './AudienceSplits';
import { ChartBlock, SECOND } from './ChartBlock';
import { signupsBySource } from './signups-by-source';
import { CARD, TABLE_CELL, TABLE_HEAD, TOTAL_ROW } from './styles';
import { AppBrand, appName } from '../AppBrand';

// Visitors and Accounts (liveworkspace/docs/specs/008-telemetry/telemetry.md "Apps Compared"): new and returning
// visitors, sign-ups and sign-ins for every app added up or one app, as tiles against the span before, two daily
// charts, and a table that compares the apps side by side whatever the scope.
export function VisitorsAndAccounts({
  summary,
  comparison,
  active,
}: {
  summary: TelemetrySummary;
  comparison: Comparison;
  active: TelemetryWindowKey;
}) {
  const [scope, setScope] = useState<AudienceScope>(TOTAL);
  const daily = summary.daily;
  const row = scopeRow(comparison, scope);
  const against = previousSpanLabel(summary, active);
  const highlight = daily ? windowHighlightFrom(daily, active) : 0;
  // Nothing to scope or chart until an audience event has arrived.
  const counted = daily !== undefined && hasAudience(summary);

  const charts = useMemo(() => {
    const at = (key: Parameters<typeof audienceSeries>[2]) => audienceSeries(summary, scope, key);
    return {
      newVisitors: at('newVisitors'),
      returning: addSeries(at('returningGuests'), at('returningSignedIn')),
      signUps: at('signUps'),
      signIns: at('signIns'),
    };
  }, [summary, scope]);
  // The scope's accent: an app's own, or the dashboard's for every app.
  const accent = scope === TOTAL ? undefined : scope;

  return (
    <div className={`${CARD} mt-4 p-5`} data-app={accent}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Visitors and Accounts
        </h3>
        {counted ? <ScopePicker value={scope} onChange={setScope} /> : null}
      </div>

      {!counted || !daily ? (
        <CompactEmptyState
          icon={<ActivityGlyph />}
          title="No visitors yet"
          description="No new or returning visitor, sign-up or sign-in has been counted in the last 30 days."
          className="mt-4"
        />
      ) : (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Tile
              label="Avg Daily Visitors"
              value={formatAverage(row.avgDailyVisitors)}
              now={row.avgDailyVisitors}
              before={row.avgDailyVisitorsBefore}
              against={against}
            />
            <Tile
              label="New Visitors"
              value={row.now.newVisitors.toLocaleString('en-GB')}
              now={row.now.newVisitors}
              before={row.before.newVisitors}
              against={against}
            />
            <Tile
              label="Returning Share"
              value={formatShare(row.returningShare)}
              detail={`${row.now.returning.toLocaleString('en-GB')} returning visits`}
            />
            <Tile
              label="Sign-Ups"
              value={row.now.signUps.toLocaleString('en-GB')}
              now={row.now.signUps}
              before={row.before.signUps}
              against={against}
            />
            <Tile
              label="Sign-Ins"
              value={row.now.signIns.toLocaleString('en-GB')}
              now={row.now.signIns}
              before={row.before.signIns}
              against={against}
            />
            <Tile
              label="Sign-Ups per 100 New"
              value={
                row.signUpsPerNewVisitor === null
                  ? '–'
                  : formatAverage(row.signUpsPerNewVisitor * 100)
              }
              now={Math.round((row.signUpsPerNewVisitor ?? 0) * 1000) / 10}
              before={
                Math.round((ratio(row.before.signUps, row.before.newVisitors) ?? 0) * 1000) / 10
              }
              against={
                against && row.signUpsPerNewVisitor !== null && row.before.newVisitors > 0
                  ? against
                  : null
              }
            />
          </dl>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ChartBlock
              title="New and Returning Visitors per Day"
              caption="New and returning visitors per day, last 30 days (UTC)"
              days={daily.days}
              highlight={highlight}
              totalLabel="Visits"
              series={[
                { label: 'New', color: 'var(--color-brand-500)', values: charts.newVisitors },
                { label: 'Returning', color: 'currentColor', values: charts.returning, ...SECOND },
              ]}
            />
            <ChartBlock
              title="Sign-Ups and Sign-Ins per Day"
              caption="Sign-ups and sign-ins per day, last 30 days (UTC)"
              days={daily.days}
              highlight={highlight}
              series={[
                { label: 'Sign-Ups', color: 'var(--color-brand-500)', values: charts.signUps },
                { label: 'Sign-Ins', color: 'currentColor', values: charts.signIns, ...SECOND },
              ]}
            />
          </div>

          <AudienceSplits
            summary={summary}
            scope={scope}
            row={row}
            active={active}
            against={against}
            highlight={highlight}
          />

          <AudienceTable comparison={comparison} active={active} />
          <SourcesTable summary={summary} active={active} against={against} />
        </>
      )}

      <details className="mt-5 text-xs text-slate-500 dark:text-slate-400">
        <summary className="relative cursor-pointer font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100">
          What These Count
        </summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 leading-relaxed">
          <li>
            A new visitor is a browser opening the app for the first time. A returning visitor is a
            browser that has been before, opening it on a later UTC day, counted once that day, as a
            guest or signed in.
          </li>
          <li>
            A visit is one browser on one day, so a day’s visits are the browsers that opened the
            app. Over 7 or 30 days the same browser counts once each day, which is why there are no
            weekly or monthly unique visitors: telling two days’ visits apart would need an id per
            person, and these events carry none.
          </li>
          <li>
            A sign-up is an account this app has never seen finishing sign-in (an account made on
            another app counts as new here). A sign-in is any other finished sign-in, never a token
            refresh. The Total adds the apps, so one person joining two apps is two sign-ups.
          </li>
          <li>
            Sign-Ups by Source counts each sign-up once, by the channel that first brought the
            browser to the app: a tagged link (a launch post, a newsletter, a directory), the page
            it landed on (a shared link, a comparison page), or the site that sent it. Not Known is
            a browser that kept no first touch, as when telemetry was off, so the channels add up to
            the sign-ups.
          </li>
          <li>
            Sign-Ups by Method counts each new liveworkspace account once, by the method that made
            it: an emailed code, Google or GitHub, from any app or on liveworkspace.app. Sign-Ins by
            Method counts each time someone signed in with one to an account they already had, never
            another method they have connected. Opening an app with a session already open uses no
            method, so it is not counted there. The Sign-Ups and Sign-Ins tiles are per app and do
            count it, so the two totals differ. One app shows the accounts made from it and the
            sign-ins started there; All Apps adds those on liveworkspace.app itself. Shares leave
            out Not Known, a sign-in whose method couldn’t be read.
          </li>
          <li>
            Real or Bot is an estimate. A likely bot is a browser that says it is automated, one
            that names itself as a crawler or one of our own tests, one Cloudflare scores as a bot
            when it gives a score, or one with two weaker signs together, such as a data centre’s
            network and no language. One weak sign is never enough, so a person on a VPN counts as
            real, and a bot that hides itself well does too. New Visitors still counts everyone, and
            days before this began, at the end of December 2026, are Not Known. Returning visitors
            aren’t split: a bot starts fresh each time, so it hardly ever returns.
          </li>
          <li>
            A browser that has turned telemetry off, or asks sites not to track, sends no visits;
            sign-ups and sign-ins are counted by the apps’ servers, so they still count. Clearing a
            browser’s storage makes it new again.
          </li>
        </ul>
      </details>
    </div>
  );
}

// Every app added up, or one app: the scope of the tiles and charts. The table always shows every app.
function ScopePicker({
  value,
  onChange,
}: {
  value: AudienceScope;
  onChange: (next: AudienceScope) => void;
}) {
  const choices: { key: AudienceScope; label: string }[] = [
    { key: TOTAL, label: 'All Apps' },
    ...TELEMETRY_APPS.map((app) => ({ key: app, label: appName(app) })),
  ];
  return (
    <div
      role="radiogroup"
      aria-label="Visitors and accounts for"
      className="flex max-w-full flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800"
    >
      {choices.map((c) => (
        <button
          key={c.key}
          type="button"
          role="radio"
          aria-checked={value === c.key}
          aria-label={c.label}
          onClick={() => onChange(c.key)}
          data-app={c.key === TOTAL ? undefined : c.key}
          className={
            'relative flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ' +
            (value === c.key
              ? 'bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-brand-200'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100')
          }
        >
          {c.key === TOTAL ? c.label : <AppBrand app={c.key} size="xs" />}
        </button>
      ))}
    </div>
  );
}

// One figure for the scope and window, with its arrow against the span before when there is one.
export function Tile({
  label,
  value,
  now,
  before,
  against = null,
  detail,
  rising = 'good',
}: {
  label: string;
  value: string;
  now?: number;
  before?: number;
  against?: string | null;
  detail?: string;
  rising?: Rising;
}) {
  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </dt>
      <dd className="mt-1 flex flex-wrap items-center gap-2">
        <span className="text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
          {value}
        </span>
        {against && now !== undefined && before !== undefined ? (
          <TrendBadge now={now} before={before} rising={rising} against={against} />
        ) : null}
      </dd>
      {detail ? (
        <dd className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{detail}</dd>
      ) : null}
    </div>
  );
}

// Every app side by side in the window, and the Total, whatever the scope above.
function AudienceTable({
  comparison,
  active,
}: {
  comparison: Comparison;
  active: TelemetryWindowKey;
}) {
  const heads = [
    'Avg Daily Visitors',
    'New',
    'Returning',
    'Returning Share',
    'Signed In of Returning',
    'Sign-Ups',
    'Sign-Ins',
    'Sign-Ups per New',
  ];
  // Positioned, so the table's sr-only caption (absolute) is clipped here, not by the page: it was as wide as the
  // table and scrolled a phone's page sideways.
  return (
    <div className="mt-6 relative overflow-x-auto">
      <table className="w-full min-w-[44rem] text-sm">
        <caption className="sr-only">
          Visitors and accounts by app in the {windowLabel(active).toLowerCase()}
        </caption>
        <thead>
          <tr>
            <th scope="col" className={`${TABLE_HEAD} text-left!`}>
              App
            </th>
            {heads.map((h) => (
              <th key={h} scope="col" className={TABLE_HEAD}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {comparison.apps.map((r) => (
            <AudienceRow key={r.key} row={r} />
          ))}
        </tbody>
        <tfoot>
          <AudienceRow row={comparison.total} total />
        </tfoot>
      </table>
    </div>
  );
}

function AudienceRow({ row, total = false }: { row: ComparedRow; total?: boolean }) {
  const n = row.now;
  return (
    <tr className={total ? TOTAL_ROW : undefined}>
      <th scope="row" className={`${TABLE_CELL} font-normal`}>
        <span className="flex">{total ? 'Total' : <AppBrand app={row.key} />}</span>
      </th>
      <td className={TABLE_CELL}>{formatAverage(row.avgDailyVisitors)}</td>
      <td className={TABLE_CELL}>{n.newVisitors.toLocaleString('en-GB')}</td>
      <td className={TABLE_CELL}>{n.returning.toLocaleString('en-GB')}</td>
      <td className={TABLE_CELL}>{formatShare(row.returningShare)}</td>
      <td className={TABLE_CELL}>{formatShare(row.signedInShare)}</td>
      <td className={TABLE_CELL}>{n.signUps.toLocaleString('en-GB')}</td>
      <td className={TABLE_CELL}>{n.signIns.toLocaleString('en-GB')}</td>
      <td className={TABLE_CELL}>{formatPer100(row.signUpsPerNewVisitor)}</td>
    </tr>
  );
}

// Sign-Ups by Source (liveworkspace/docs/specs/008-telemetry/telemetry.md "Where sign-ups come from"): every app
// added up in the window, against the span before. Left out until a sign-up has been attributed.
function SourcesTable({
  summary,
  active,
  against,
}: {
  summary: TelemetrySummary;
  active: TelemetryWindowKey;
  against: string | null;
}) {
  const { rows, total } = useMemo(() => signupsBySource(summary, active), [summary, active]);
  if (rows.length === 0) return null;
  const heads = ['Sign-Ups', 'Share', 'Change'];
  return (
    <div className="mt-6">
      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        Sign-Ups by Source
      </h4>
      <div className="relative mt-2 overflow-x-auto">
        <table className="w-full min-w-[28rem] text-sm">
          <caption className="sr-only">
            Sign-ups by source, every app added up, in the {windowLabel(active).toLowerCase()}
          </caption>
          <thead>
            <tr>
              <th scope="col" className={`${TABLE_HEAD} text-left!`}>
                Source
              </th>
              {heads.map((h) => (
                <th key={h} scope="col" className={TABLE_HEAD}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((r) => (
              <tr key={r.channel}>
                <th scope="row" className={`${TABLE_CELL} font-normal`}>
                  <span className="flex">{r.title}</span>
                </th>
                <td className={TABLE_CELL}>{r.now.toLocaleString('en-GB')}</td>
                <td className={TABLE_CELL}>{formatShare(r.share)}</td>
                <td className={TABLE_CELL}>
                  {against ? (
                    <span className="inline-flex justify-end">
                      <TrendBadge now={r.now} before={r.before} against={against} />
                    </span>
                  ) : (
                    '–'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className={TOTAL_ROW}>
              <th scope="row" className={`${TABLE_CELL} font-normal`}>
                <span className="flex">Total</span>
              </th>
              <td className={TABLE_CELL}>{total.now.toLocaleString('en-GB')}</td>
              <td className={TABLE_CELL}>{formatShare(total.now > 0 ? 1 : null)}</td>
              <td className={TABLE_CELL}>
                {against ? (
                  <span className="inline-flex justify-end">
                    <TrendBadge now={total.now} before={total.before} against={against} />
                  </span>
                ) : (
                  '–'
                )}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
