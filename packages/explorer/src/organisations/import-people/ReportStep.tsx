'use client';

// Import From CSV's report (organisations.md "Importing people from a CSV"): nothing is saved yet, so every word is in
// the future tense (owner, 2026-12-13). The three counts, the All / Skipped / New Teams filter, and every row.

import { useMemo, type ReactNode } from 'react';
import { Button } from '@liveworkspace/ui';
import type { ImportReport, ImportRowOutcome } from '../../data/teams';
import { MUTED } from '../../ui/classes';
import { CheckIcon, CircleMinusIcon, TriangleAlertIcon, UserPlusIcon } from '../../ui/icons';
import { skipReason } from '../csv-import';
import {
  ADD_PILL,
  AMBER_TEXT,
  CARD,
  CHIP,
  fullName,
  NEW_CHIP,
  NEW_PILL,
  plural,
  SKIP_PILL,
  type Filter,
} from './shared';

// ---------- The report ----------

export function ReportStep({
  org,
  report,
  filter,
  onFilter,
  createMissing,
  sendEmails,
  checking,
  onCreateTeam,
}: {
  org: string;
  report: ImportReport;
  filter: Filter;
  onFilter: (f: Filter) => void;
  createMissing: boolean;
  sendEmails: boolean;
  checking: boolean;
  onCreateTeam: (name: string) => void;
}) {
  const { counts } = report;
  const none = counts.add === 0;
  const shown = filter === 'skip' ? report.rows.filter((r) => r.outcome === 'skip') : report.rows;
  const options = `Create Missing Teams ${createMissing ? 'on' : 'off'} · Emails ${sendEmails ? 'on' : 'off'}`;
  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-6 py-4 max-sm:px-4"
      aria-busy={checking || undefined}
    >
      {none ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-3.5 py-3 text-[13px] leading-[19px] text-slate-700 ring-1 ring-inset ring-amber-200 dark:bg-amber-500/10 dark:text-slate-200 dark:ring-amber-500/30"
        >
          <span className={`mt-px shrink-0 ${AMBER_TEXT}`}>
            <TriangleAlertIcon />
          </span>
          <span>
            <b className="font-semibold text-slate-900 dark:text-slate-50">
              No row can be imported.
            </b>{' '}
            Fix the rows below in your spreadsheet, then choose the file again. Nothing has changed.
          </span>
        </div>
      ) : null}
      <div className="grid grid-cols-3 gap-2.5 max-sm:gap-2" data-import-counts="">
        <Stat n={counts.add} label="Will Be Added" tone="green" />
        <Stat
          n={counts.teamsCreated}
          label={counts.teamsCreated === 1 ? 'Team Will Be Created' : 'Teams Will Be Created'}
          tone="brand"
        />
        <Stat
          n={counts.skipped}
          label={counts.skipped === 1 ? 'Row Will Be Skipped' : 'Rows Will Be Skipped'}
          tone="amber"
          pressed={filter === 'skip'}
          onPress={
            counts.skipped > 0 ? () => onFilter(filter === 'skip' ? 'all' : 'skip') : undefined
          }
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        {none ? (
          <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
            {plural(report.rows.length, 'row', 'rows')}, all skipped
          </span>
        ) : (
          <div
            role="group"
            aria-label="Show"
            className="inline-flex gap-0.5 rounded-[10px] bg-slate-100 p-[3px] dark:bg-slate-800"
          >
            <FilterButton
              on={filter === 'all'}
              onClick={() => onFilter('all')}
              count={report.rows.length}
            >
              All
            </FilterButton>
            <FilterButton
              on={filter === 'skip'}
              onClick={() => onFilter('skip')}
              count={counts.skipped}
              amber
            >
              Skipped
            </FilterButton>
            <FilterButton
              on={filter === 'new'}
              onClick={() => onFilter('new')}
              count={counts.teamsCreated}
            >
              New Teams
            </FilterButton>
          </div>
        )}
        <span className={`text-[12.5px] ${MUTED}`}>{options}</span>
      </div>
      {filter === 'new' ? (
        <NewTeams report={report} />
      ) : shown.length === 0 ? (
        <p
          className={`m-0 rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-[13px] dark:border-slate-700 ${MUTED}`}
        >
          No row will be skipped.
        </p>
      ) : (
        <ul
          className={`m-0 list-none overflow-hidden p-0 ${CARD} bg-white dark:bg-slate-900`}
          data-import-rows=""
        >
          {shown.map((r) => (
            <ReportRow
              key={r.row}
              row={r}
              org={org}
              canCreate={!createMissing && r.reason === 'team_not_found' && !checking}
              onCreateTeam={onCreateTeam}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

export function Stat({
  n,
  label,
  tone,
  pressed,
  onPress,
}: {
  n: number;
  label: string;
  tone: 'green' | 'brand' | 'amber';
  pressed?: boolean;
  onPress?: () => void;
}) {
  const ink =
    tone === 'green'
      ? 'text-emerald-700 dark:text-emerald-300'
      : tone === 'brand'
        ? 'text-brand-700 dark:text-brand-300'
        : AMBER_TEXT;
  const dot =
    tone === 'green' ? 'bg-emerald-500' : tone === 'brand' ? 'bg-brand-500' : 'bg-amber-500';
  const body = (
    <>
      <span
        className={`text-2xl font-bold tabular-nums leading-[30px] tracking-tight max-sm:text-xl ${ink}`}
      >
        {n.toLocaleString()}
      </span>
      <span
        className={`flex items-center gap-1.5 text-[12.5px] font-medium leading-4 max-sm:text-[11.5px] ${MUTED}`}
      >
        <span aria-hidden className={`size-2 shrink-0 rounded-full max-sm:hidden ${dot}`} />
        {label}
      </span>
    </>
  );
  const box = `flex min-w-0 flex-col gap-0.5 rounded-xl border px-3.5 py-3 text-left max-sm:px-2.5 max-sm:py-2 ${
    pressed
      ? 'border-amber-500 bg-amber-50 ring-1 ring-inset ring-amber-500 dark:border-amber-400 dark:bg-amber-500/10 dark:ring-amber-400'
      : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
  }`;
  return onPress ? (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onPress}
      className={`${box} cursor-pointer transition hover:border-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500`}
    >
      {body}
    </button>
  ) : (
    <div className={box}>{body}</div>
  );
}

export function FilterButton({
  on,
  onClick,
  count,
  amber,
  children,
}: {
  on: boolean;
  onClick: () => void;
  count: number;
  amber?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex h-[30px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[7px] px-2.5 text-[12.5px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 ${
        on
          ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-50'
          : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-50'
      }`}
    >
      {children}
      <span
        className={`rounded-full px-1.5 py-px text-[11px] tabular-nums ${
          amber && count > 0
            ? `bg-amber-50 ring-1 ring-inset ring-amber-200 dark:bg-amber-500/10 dark:ring-amber-500/30 ${AMBER_TEXT}`
            : 'bg-slate-500/15 text-slate-700 dark:text-slate-200'
        }`}
      >
        <span className="text-optical-line">{count.toLocaleString()}</span>
      </span>
    </button>
  );
}

export function ReportRow({
  row,
  org,
  canCreate,
  onCreateTeam,
}: {
  row: ImportRowOutcome;
  org: string;
  canCreate: boolean;
  onCreateTeam: (name: string) => void;
}) {
  const skip = row.outcome === 'skip';
  const name = fullName(row) || row.email || `Row ${row.row}`;
  const roleBad = row.reason === 'role_invalid';
  const team = row.teamName || row.team;
  const where = (
    <>
      {team ? (
        <span className={row.newTeam ? NEW_CHIP : CHIP}>
          {row.newTeam ? <UserPlusIcon size={12} /> : null}
          <bdi className="truncate">{team}</bdi>
          {row.newTeam ? <span className="sr-only">, will be created</span> : null}
        </span>
      ) : null}
      <span
        className={`whitespace-nowrap text-xs ${roleBad ? `font-semibold ${AMBER_TEXT}` : MUTED}`}
      >
        {roleBad ? row.role : row.roleValue === 'admin' ? 'Admin' : 'Member'}
      </span>
    </>
  );
  return (
    <li
      className="flex min-w-0 items-center gap-3 border-t border-slate-100 px-3.5 py-2.5 first:border-t-0 [contain-intrinsic-size:auto_56px] [content-visibility:auto] max-sm:items-start dark:border-slate-800"
      data-import-row={row.row}
      data-outcome={row.outcome}
    >
      <span
        className={`w-11 shrink-0 text-[11.5px] font-semibold tabular-nums max-sm:hidden ${MUTED}`}
      >
        Row {row.row}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <bdi className="truncate text-[13.5px] font-semibold leading-[19px] text-slate-900 dark:text-slate-100">
          {name}
        </bdi>
        {row.email && name !== row.email ? (
          <bdi className={`truncate text-[12.5px] leading-[17px] ${MUTED}`}>{row.email}</bdi>
        ) : null}
        {skip ? (
          <span className={`text-[12.5px] font-medium leading-[17px] ${AMBER_TEXT}`}>
            {skipReason(row, org)}
          </span>
        ) : null}
        <span className={`mt-1 flex flex-wrap items-center gap-1.5 text-xs sm:hidden ${MUTED}`}>
          <span className="tabular-nums">Row {row.row}</span>
          {where}
        </span>
      </span>
      <span className="flex w-[200px] shrink-0 items-center gap-1.5 max-sm:hidden">{where}</span>
      <span className="flex shrink-0 flex-col items-end gap-1.5 sm:w-[118px]">
        <span className={skip ? SKIP_PILL : ADD_PILL}>
          {skip ? <CircleMinusIcon size={12} /> : <CheckIcon size={12} />}
          {skip ? 'Will Be Skipped' : 'Will Be Added'}
        </span>
        {canCreate ? (
          <Button
            variant="secondary"
            size="xs"
            onClick={() => onCreateTeam(team)}
            className="whitespace-nowrap"
          >
            <UserPlusIcon size={12} />
            <span className="max-w-[8rem] truncate">Create {team}</span>
          </Button>
        ) : null}
      </span>
    </li>
  );
}

/** The New Teams filter: each team the import makes, its first people, and "Will Be Created". */
export function NewTeams({ report }: { report: ImportReport }) {
  const teams = useMemo(
    () =>
      report.newTeams.map((name) => {
        const people = report.rows.filter(
          (r) => r.outcome === 'add' && r.newTeam && r.teamName === name,
        );
        return { name, people };
      }),
    [report],
  );
  if (teams.length === 0) {
    return (
      <p
        className={`m-0 rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-[13px] dark:border-slate-700 ${MUTED}`}
      >
        No team will be created. Every team in the file is already in the organisation.
      </p>
    );
  }
  return (
    <ul className={`m-0 list-none overflow-hidden p-0 ${CARD} bg-white dark:bg-slate-900`}>
      {teams.map(({ name, people }) => {
        const names = people.map((p) => fullName(p) || p.email);
        const line =
          names.length <= 2
            ? names.join(' and ')
            : `${names.slice(0, 2).join(', ')} and ${(names.length - 2).toLocaleString()} more`;
        return (
          <li
            key={name}
            className="flex items-center gap-3 border-t border-slate-100 px-3.5 py-2.5 first:border-t-0 dark:border-slate-800"
          >
            <span
              aria-hidden
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/30"
            >
              <UserPlusIcon />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <bdi className="truncate text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
                {name}
              </bdi>
              <span className={`truncate text-[12.5px] ${MUTED}`}>
                {plural(people.length, 'person', 'people')}: {line}
              </span>
            </span>
            <span className={NEW_PILL}>
              <UserPlusIcon size={12} />
              Will Be Created
            </span>
          </li>
        );
      })}
    </ul>
  );
}
