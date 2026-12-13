'use client';

// Import From CSV's last step (organisations.md "Importing people from a CSV"): what was done, team by team, the rows
// skipped (downloadable) and the way to the Audit Log.

import type { ReactNode } from 'react';
import { downloadBlob } from '@liveworkspace/ui/download-blob';
import type { ImportDone } from '../../data/teams';
import { MUTED } from '../../ui/classes';
import {
  ChevronRightIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CircleMinusIcon,
  DownloadIcon,
  ListIcon,
  TriangleAlertIcon,
  UserIcon,
  UserPlusIcon,
} from '../../ui/icons';
import { skippedRowsCsv } from '../csv-import';
import { AMBER_TEXT, CARD, LINK, plural } from './shared';

// ---------- Done ----------

export function DoneStep({
  org,
  done,
  fileName,
  onAudit,
}: {
  org: string;
  done: ImportDone;
  fileName: string;
  onAudit: () => void;
}) {
  const added = done.counts.add;
  const teams = done.teams.length;
  const headline =
    added > 0
      ? `${plural(added, 'person', 'people')} added to ${plural(teams, 'team', 'teams')}`
      : 'No one was added';
  const emailLine = done.emailsSent
    ? 'Each was sent the team invitation by email.'
    : 'Each sees their invitation when they sign in. No emails were sent.';
  const skippedName = fileName.replace(/\.csv$/i, '') + '-skipped.csv';
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-4 max-sm:px-4">
      <div className="flex flex-col items-center gap-2 px-2 pt-2 text-center">
        <span
          aria-hidden
          className={`inline-flex size-[52px] items-center justify-center rounded-2xl ring-1 ring-inset ${
            added > 0
              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30'
              : 'bg-amber-50 ring-amber-200 dark:bg-amber-500/10 dark:ring-amber-500/30 ' +
                AMBER_TEXT
          }`}
        >
          {added > 0 ? <CircleCheckIcon size={26} /> : <TriangleAlertIcon size={24} />}
        </span>
        <h3 className="m-0 mt-1 text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
          {headline}
        </h3>
        {added > 0 ? <p className={`m-0 max-w-[30rem] text-[13px] ${MUTED}`}>{emailLine}</p> : null}
        {done.emailsFailed > 0 ? (
          <p className={`m-0 max-w-[30rem] text-[13px] ${AMBER_TEXT}`}>
            {plural(done.emailsFailed, 'email', 'emails')} couldn’t be sent. Each still sees the
            invitation when they sign in.
          </p>
        ) : null}
      </div>
      <ul className={`m-0 flex list-none flex-col overflow-hidden p-0 ${CARD}`} data-import-done="">
        {added > 0 ? (
          <Fact icon={<UserIcon size={16} />}>
            <span>
              <b className="font-semibold text-slate-900 dark:text-slate-100">
                {added.toLocaleString()}
              </b>{' '}
              {added === 1 ? 'person' : 'people'} added
            </span>
            <span className={`text-xs sm:ml-auto sm:text-right ${MUTED}`}>
              {done.teams.map((t) => `${t.name} ${t.added.toLocaleString()}`).join(' · ')}
            </span>
          </Fact>
        ) : null}
        {done.teams
          .filter((t) => t.created)
          .map((t) => (
            <Fact key={t.name} icon={<UserPlusIcon />}>
              <span>
                <b className="font-semibold text-slate-900 dark:text-slate-100">
                  <bdi>{t.name}</bdi>
                </b>{' '}
                created,{' '}
                {t.admins.length === 0
                  ? `run by ${org}’s admins`
                  : `with ${t.admins.length <= 2 ? t.admins.join(' and ') : `${t.admins.slice(0, 2).join(', ')} and ${t.admins.length - 2} more`} as its ${t.admins.length === 1 ? 'admin' : 'admins'}`}
              </span>
            </Fact>
          ))}
        {done.failedTeams.map((name) => (
          <Fact key={`failed-${name}`} icon={<CircleAlertIcon />} tone="amber">
            <span>
              <b className="font-semibold text-slate-900 dark:text-slate-100">
                <bdi>{name}</bdi>
              </b>{' '}
              couldn’t be saved, so none of its rows were imported. They’re in the skipped rows.
            </span>
          </Fact>
        ))}
        {done.counts.skipped > 0 ? (
          <Fact icon={<CircleMinusIcon size={16} />} tone="amber">
            <span>
              <b className="font-semibold text-slate-900 dark:text-slate-100">
                {done.counts.skipped.toLocaleString()}
              </b>{' '}
              {done.counts.skipped === 1 ? 'row' : 'rows'} skipped
            </span>
            <button
              type="button"
              className={`${LINK} sm:ml-auto`}
              onClick={() =>
                downloadBlob(
                  new Blob([skippedRowsCsv(done.rows, org)], { type: 'text/csv;charset=utf-8' }),
                  skippedName,
                )
              }
            >
              <DownloadIcon />
              Download Skipped Rows
            </button>
          </Fact>
        ) : null}
        {added > 0 ? (
          <Fact icon={<ListIcon />}>
            <span>Recorded in the Audit Log</span>
            <button type="button" className={`${LINK} ml-auto`} onClick={onAudit}>
              View
              <ChevronRightIcon size={14} />
            </button>
          </Fact>
        ) : null}
      </ul>
    </div>
  );
}

export function Fact({
  icon,
  tone,
  children,
}: {
  icon: ReactNode;
  tone?: 'amber';
  children: ReactNode;
}) {
  return (
    <li className="flex items-start gap-2.5 border-t border-slate-100 px-3.5 py-2.5 text-[13px] leading-[18px] text-slate-700 first:border-t-0 dark:border-slate-800 dark:text-slate-200">
      <span aria-hidden className={`mt-px shrink-0 ${tone === 'amber' ? AMBER_TEXT : MUTED}`}>
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">{children}</span>
    </li>
  );
}
