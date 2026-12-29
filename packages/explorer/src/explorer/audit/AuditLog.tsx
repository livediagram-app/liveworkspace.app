'use client';

// A team's Audit Log tab (liveworkspace/docs/specs/004-index/team-audit-log.md "The Audit Log on a team's page"):
// the team's admins alone see it. It is read when the tab opens: a note on what it records, one toolbar row of
// filters (Person, Event, From and To, Work Tracker 2029) with Help and Export CSV at the tab bar's right end, then the
// rows under day bands in one card, newest first, a page at a time, its foot saying how much it shows.

import { Fragment, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  isApp,
  TEAM_AUDIT_EVENT_LABELS,
  type TeamAuditEvent,
  type TeamAuditEventType,
  isTeamAuditEventType,
  type Item,
} from '@liveworkspace/index-client';
import {
  Button,
  DateClear,
  DateInput,
  EmptyState,
  GlyphDisc,
  HoverCard,
  PictureDisc,
  ResponsivePopover,
  Select,
} from '@liveworkspace/ui';
import { avatarFill } from '@liveworkspace/account-menu/initials';
import { initialsOf as personInitials } from '@liveworkspace/model-core/names';
import { downloadBlob } from '@liveworkspace/ui/download-blob';
import { MEDIUM_DATE, TIME } from '@liveworkspace/ui/date-format';
import type { TeamMember } from '../../data/teams';
import { memberName } from '../../teams/rules';
import { auditIcon, ShieldIcon } from '../../library/event-icons';
import { FOCUS_RING, LIST_CARD, MUTED, SKELETON } from '../../ui/classes';

import { HistoryIcon } from '../../ui/library-icons';
import { DownloadIcon, FilterLinesIcon } from '../../ui/icons';
import { HelpButton } from '../HomeHero';
import { useControlsSlot } from '../space-tabs/controls-slot';
import { useToast } from '../../ui/Toasts';
import { siteOf } from '../../words';
import { AppMark } from '../badges';
import { useExplorer } from '../context';
import { MoreFailed } from '../MoreFailed';
import {
  auditDetail,
  auditFileId,
  auditGroups,
  auditPill,
  auditFoot,
  auditSentence,
  datesWords,
  dayRange,
  fileSlug,
  personWords,
} from './rows';
import { pickCsvSink } from './csv-sink';
import { exportAuditCsv, streamAuditCsv, useAuditLog, type AuditFilter } from './useAuditLog';
import { useAuditFiles, type AuditFiles } from './useAuditFiles';

/** An empty or refused log: on the list's own card, as the list would be. */
const EMPTY_CARD = `${LIST_CARD} px-4 py-10`;

const AUDIT_LOG_TITLE = 'Audit Log';

/** The tab's body. Drawn only for a team admin; keyed on the team by its caller. */
export function AuditLog({
  teamId,
  teamName,
  members,
  helpHref,
}: {
  teamId: string;
  teamName: string;
  members: readonly TeamMember[];
  helpHref?: string;
}) {
  return (
    <div className="@container/audit flex flex-col gap-4" data-audit-log={teamId}>
      <p className={`m-0 flex items-start gap-2 text-[13px] leading-normal ${MUTED}`}>
        <span className="mt-0.5 text-emerald-600 dark:text-emerald-400" aria-hidden>
          <ShieldIcon size={14} />
        </span>
        <span>
          Only admins see the {AUDIT_LOG_TITLE}: who joined, left or changed role, what was shared,
          moved or deleted, and every approval and connection. Kept for a year.
        </span>
      </p>
      <AuditBody teamId={teamId} teamName={teamName} members={members} helpHref={helpHref} />
    </div>
  );
}

type Filters = {
  person: string;
  // The chosen person's name, so the choice stays offered while their rows load.
  personLabel?: string;
  kind: TeamAuditEventType | '';
  from?: string;
  to?: string;
};
const NO_FILTERS: Filters = { person: '', kind: '' };

const FIELD_LABEL = `mb-1.5 block text-[13px] font-medium ${MUTED}`;

// The toolbar row (team-audit-log.md "One toolbar row", Work Tracker 2029): each control 32 px tall in 13 px type and
// sized to what it holds, a set one tinted in the brand's colour so what is on is plain at a glance.
const BOX =
  'relative inline-flex h-8 min-w-0 shrink-0 items-center rounded-md border text-[13px] transition focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-100 dark:focus-within:ring-brand-500/30';
// The date boxes' own look (TextInput), so the four read as one row.
const BOX_OFF =
  'border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const BOX_ON =
  'border-brand-300 bg-brand-50 text-brand-800 dark:border-brand-400/60 dark:bg-brand-500/15 dark:text-brand-100';
// A box's own name, inside it before its value.
const WORD_OFF = 'text-slate-500 dark:text-slate-400';
const WORD_ON = 'text-brand-700 dark:text-brand-200';
// The select inside a box: no border, fill or ring of its own (the box draws them), as wide as its value where the
// browser sizes a field to its content (else its widest option), never wider than the box, a long name cut with an
// ellipsis.
const BOX_SELECT =
  '!h-full !w-auto max-w-full !border-0 !bg-transparent !py-0 !pl-1 !pr-6 text-[13px] font-medium text-ellipsis ![color:inherit] !ring-0 [field-sizing:content]';
// A date box: always a whole date's width, empty or set, at every width; nothing beside it takes its room.
const DATE_BOX = '!h-8 !w-[8.75rem] shrink-0 !py-0 tabular-nums';
const DATE_ON =
  '!border-brand-300 !bg-brand-50 !text-brand-800 dark:!border-brand-400/60 dark:!bg-brand-500/15 dark:!text-brand-100';
// The Filters sheet's fields: a thumb's 44 px and 16 px type on a phone (iOS zooms into smaller), 36 px from `sm`.
const SHEET_FIELD = 'h-11 text-base sm:h-9 sm:text-[13px]';
const SHEET_ON =
  '!border-brand-300 !bg-brand-50 !text-brand-800 dark:!border-brand-400/60 dark:!bg-brand-500/15 dark:!text-brand-100';
// The toolbar's buttons: the boxes' 32 px, a thumb's 36 px on a phone.
const ROW_BUTTON = 'h-8 max-sm:h-9';
// The narrow layout: the fields fold behind Filters below a 42rem pane, where the row of them would not fit.
const WIDE = '@min-[42rem]/audit';

function BoxSelect({
  id,
  word,
  on,
  className,
  value,
  onChange,
  children,
}: {
  id: string;
  word: string;
  on: boolean;
  className: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className={`${BOX} ${on ? BOX_ON : BOX_OFF} ${className}`} data-audit-filter={word}>
      <label
        htmlFor={id}
        className={`shrink-0 cursor-pointer pl-2.5 font-medium ${on ? WORD_ON : WORD_OFF}`}
      >
        {word}
      </label>
      <Select
        id={id}
        className="min-w-0"
        selectClassName={BOX_SELECT}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {children}
      </Select>
    </div>
  );
}

function AuditBody({
  teamId,
  teamName,
  members,
  helpHref,
}: {
  teamId: string;
  teamName: string;
  members: readonly TeamMember[];
  helpHref?: string;
}) {
  const { client, kind } = useExplorer();
  const groups = useMemo(() => auditGroups(kind.many), [kind.many]);
  const toast = useToast();
  const ids = useId();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const dated = Boolean(filters.from || filters.to);
  const on = [filters.person, filters.kind, filters.from, filters.to].filter(Boolean).length;
  const filtered = on > 0;
  const query = useMemo<AuditFilter>(() => {
    const range = dayRange(filters.from, filters.to);
    return {
      team: teamId,
      ...(filters.person ? { person: filters.person } : {}),
      ...(filters.kind ? { kind: filters.kind } : {}),
      ...(range.from !== undefined ? { from: range.from } : {}),
      ...(range.to !== undefined ? { to: range.to } : {}),
    };
  }, [teamId, filters]);
  const log = useAuditLog(client, query);
  const files = useAuditFiles(client, log.events);
  const people = usePeopleOptions(members, log.events, filters.person, filters.personLabel);
  const days = useMemo(() => byDay(log.events), [log.events]);
  const byUser = useMemo(
    () => new Map(members.flatMap((m) => (m.userId ? [[m.userId, m] as const] : []))),
    [members],
  );
  const [exporting, setExporting] = useState<number | null>(null);
  // Bumped by the one Clear for the dates (and Clear Filters), so a date box that has focus shows it cleared too.
  const [clears, setClears] = useState(0);
  const fromBox = useRef<HTMLInputElement>(null);
  // Below a 42rem pane the fields fold behind Filters, which opens them in a popover (a bottom sheet on a phone).
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetAnchor, setSheetAnchor] = useState<HTMLButtonElement | null>(null);
  // From `lg`, under the tabs, Help and Export CSV stand at the tab bar's right end, as the Files list's controls do.
  const slot = useControlsSlot();

  const set = (patch: Partial<Filters>) => setFilters((was) => ({ ...was, ...patch }));
  const clearDates = () => {
    set({ from: undefined, to: undefined });
    setClears((n) => n + 1);
  };
  const clearAll = () => {
    setFilters(NO_FILTERS);
    setClears((n) => n + 1);
  };
  const setPerson = (id: string) =>
    set({ person: id, personLabel: people.find((p) => p.id === id)?.label });
  const setKind = (value: string) => set({ kind: isTeamAuditEventType(value) ? value : '' });

  async function exportCsv() {
    if (exporting !== null) return;
    setExporting(0);
    const day = new Date().toISOString().slice(0, 10);
    const name = `${fileSlug(teamName)}-audit-log-${day}.csv`;
    // Where the browser has a save picker it opens here, inside the click, before any read; the file is then
    // written a chunk at a time instead of held whole.
    const picking = pickCsvSink(name);
    try {
      const choice = picking ? await picking : 'unsupported';
      if (choice === 'cancelled') return;
      let done: { rows: number; capped: boolean };
      if (choice === 'unsupported') {
        const all = await exportAuditCsv(client, query, setExporting);
        downloadBlob(new Blob(['﻿', all.csv], { type: 'text/csv;charset=utf-8' }), name);
        done = all;
      } else {
        try {
          await choice.write('﻿');
          done = await streamAuditCsv(client, query, choice.write, setExporting);
          await choice.close();
        } catch (e) {
          await choice.abort();
          throw e;
        }
      }
      if (done.capped) {
        toast.show(
          `Saved the newest ${done.rows.toLocaleString()} audit events. Narrow the dates to export the rest.`,
        );
      }
    } catch {
      toast.error('Couldn’t export the audit log. Try again.');
    } finally {
      setExporting(null);
    }
  }

  // Nothing logged yet and nothing filtered: no filters or export to offer (Progressive Disclosure), only the empty
  // state, and Help where it always stands.
  const blank = !log.loading && log.error === null && log.events.length === 0 && !filtered;
  const nothing = !log.loading && log.error === null && log.events.length === 0;

  const personOptions = (
    <>
      <option value="">Everyone</option>
      {people.map((p) => (
        <option key={p.id} value={p.id}>
          {p.label}
        </option>
      ))}
    </>
  );
  const eventOptions = (
    <>
      <option value="">All Events</option>
      {groups.map((group) => (
        <optgroup key={group.label} label={group.label}>
          {group.kinds.map((kind) => (
            <option key={kind} value={kind}>
              {TEAM_AUDIT_EVENT_LABELS[kind]}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );

  // Help and Export CSV: in the tab bar (`inBar`) Help says its word, as on Files; on the row, its glyph alone.
  const controls = (inBar: boolean) => (
    <>
      {helpHref ? (
        <HelpButton
          href={helpHref}
          label="Help: the Audit Log"
          glyphOnly={!inBar}
          className={inBar ? '' : 'size-8 max-sm:size-9'}
        />
      ) : null}
      {blank ? null : (
        <Button
          variant="secondary"
          size="xs"
          className={`shadow-sm ${inBar ? '' : ROW_BUTTON}`}
          busy={exporting !== null}
          disabled={log.error !== null || nothing}
          title={
            nothing ? 'Nothing to export' : 'Save every event these filters match as a CSV file'
          }
          onClick={() => void exportCsv()}
        >
          <DownloadIcon />
          {exporting === null
            ? 'Export CSV'
            : exporting > 0
              ? `Exporting… ${exporting.toLocaleString()}`
              : 'Exporting…'}
        </Button>
      )}
    </>
  );

  // What is on, in words, under a narrow window's Filters button.
  const onWords = [
    filters.person
      ? (people.find((p) => p.id === filters.person)?.label ?? filters.personLabel ?? 'Someone')
      : null,
    filters.kind ? TEAM_AUDIT_EVENT_LABELS[filters.kind] : null,
    datesWords(filters.from, filters.to),
  ].filter((w): w is string => Boolean(w));

  const sheetTitle = `${ids}-sheet-title`;
  return (
    <div className="flex flex-col gap-4">
      {slot ? createPortal(controls(true), slot) : null}
      {blank ? (
        slot || !helpHref ? null : (
          <div className="flex justify-end">{controls(false)}</div>
        )
      ) : (
        <div className="flex flex-col gap-2">
          {/* The order keeps Clear Filters beside Filters while the fields are folded, and at the row's end, before
              Help and Export, once they show. */}
          <div className="flex flex-wrap items-center gap-2" data-audit-toolbar="">
            <Button
              ref={setSheetAnchor}
              variant="secondary"
              size="xs"
              className={`shadow-sm ${ROW_BUTTON} ${WIDE}:hidden ${filtered ? SHEET_ON : ''}`}
              aria-haspopup="dialog"
              aria-expanded={sheetOpen}
              aria-label={filtered ? `Filters, ${on} on` : 'Filters'}
              onClick={() => setSheetOpen((was) => !was)}
            >
              <FilterLinesIcon />
              Filters
              {filtered ? (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-700 px-1.5 text-[11px] font-semibold tabular-nums text-white dark:bg-brand-300 dark:text-slate-900">
                  <span className="text-optical-line">{on}</span>
                </span>
              ) : null}
            </Button>
            <div
              role="group"
              aria-label="Filter the audit log"
              className={`hidden min-w-0 flex-wrap items-center gap-2 ${WIDE}:flex`}
            >
              <BoxSelect
                id={`${ids}-person`}
                word="Person"
                on={Boolean(filters.person)}
                className="max-w-[14rem]"
                value={filters.person}
                onChange={setPerson}
              >
                {personOptions}
              </BoxSelect>
              <BoxSelect
                id={`${ids}-kind`}
                word="Event"
                on={Boolean(filters.kind)}
                className="max-w-[13rem]"
                value={filters.kind}
                onChange={setKind}
              >
                {eventOptions}
              </BoxSelect>
              <div role="group" aria-label="Dates" className="flex shrink-0 items-center gap-1.5">
                <label htmlFor={`${ids}-from`} className={`text-[13px] font-medium ${MUTED}`}>
                  From
                </label>
                <DateInput
                  ref={fromBox}
                  id={`${ids}-from`}
                  aria-label="From"
                  compact
                  clearable={false}
                  clears={clears}
                  className={`${DATE_BOX} ${filters.from ? DATE_ON : ''}`}
                  value={filters.from}
                  onCommit={(day) => set({ from: day })}
                />
                <label htmlFor={`${ids}-to`} className={`text-[13px] ${MUTED}`}>
                  to
                </label>
                <DateInput
                  id={`${ids}-to`}
                  aria-label="To"
                  compact
                  clearable={false}
                  clears={clears}
                  className={`${DATE_BOX} ${filters.to ? DATE_ON : ''}`}
                  value={filters.to}
                  onCommit={(day) => set({ to: day })}
                />
                <DateClear
                  label="Clear the dates"
                  shown={dated}
                  onClear={clearDates}
                  returnFocus={() => fromBox.current?.focus()}
                />
              </div>
            </div>
            {filtered ? (
              <Button
                variant="ghost"
                size="xs"
                className={`${ROW_BUTTON} ${WIDE}:order-2`}
                onClick={clearAll}
              >
                Clear Filters
              </Button>
            ) : null}
            <span aria-hidden className="order-1 min-w-0 flex-1" />
            {slot ? null : (
              <div className="order-3 flex shrink-0 items-center gap-2">{controls(false)}</div>
            )}
          </div>
          {onWords.length > 0 ? (
            <p
              data-audit-filters-on=""
              className={`m-0 text-[13px] leading-snug text-slate-600 dark:text-slate-300 ${WIDE}:hidden`}
            >
              {onWords.map((words, i) => (
                <Fragment key={i}>
                  {i > 0 ? ', ' : null}
                  {i === 0 && filters.person ? (
                    <bdi className="font-medium text-slate-800 dark:text-slate-100">{words}</bdi>
                  ) : (
                    words
                  )}
                </Fragment>
              ))}
            </p>
          ) : null}
        </div>
      )}
      <ResponsivePopover
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        anchor={sheetAnchor}
        titleId={sheetTitle}
        width={360}
        align="start"
      >
        <h2
          id={sheetTitle}
          className="m-0 mb-3 text-[17px] font-semibold text-slate-900 sm:text-base dark:text-slate-100"
        >
          Filters
        </h2>
        <div className="flex flex-col gap-4" data-audit-sheet="">
          <div>
            <label htmlFor={`${ids}-sheet-person`} className={FIELD_LABEL}>
              Person
            </label>
            <Select
              id={`${ids}-sheet-person`}
              className="w-full"
              selectClassName={`${SHEET_FIELD} ${filters.person ? SHEET_ON : ''}`}
              value={filters.person}
              onChange={(e) => setPerson(e.target.value)}
            >
              {personOptions}
            </Select>
          </div>
          <div>
            <label htmlFor={`${ids}-sheet-kind`} className={FIELD_LABEL}>
              Event
            </label>
            <Select
              id={`${ids}-sheet-kind`}
              className="w-full"
              selectClassName={`${SHEET_FIELD} ${filters.kind ? SHEET_ON : ''}`}
              value={filters.kind}
              onChange={(e) => setKind(e.target.value)}
            >
              {eventOptions}
            </Select>
          </div>
          <div>
            <div className="grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <label htmlFor={`${ids}-sheet-from`} className={FIELD_LABEL}>
                  From
                </label>
                <DateInput
                  id={`${ids}-sheet-from`}
                  compact
                  clearable={false}
                  clears={clears}
                  className={`${SHEET_FIELD} tabular-nums ${filters.from ? SHEET_ON : ''}`}
                  value={filters.from}
                  onCommit={(day) => set({ from: day })}
                />
              </div>
              <div className="min-w-0">
                <label htmlFor={`${ids}-sheet-to`} className={FIELD_LABEL}>
                  To
                </label>
                <DateInput
                  id={`${ids}-sheet-to`}
                  compact
                  clearable={false}
                  clears={clears}
                  className={`${SHEET_FIELD} tabular-nums ${filters.to ? SHEET_ON : ''}`}
                  value={filters.to}
                  onCommit={(day) => set({ to: day })}
                />
              </div>
            </div>
            <div className="mt-1 flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                className="max-sm:h-11"
                disabled={!dated}
                onClick={clearDates}
              >
                Clear Dates
              </Button>
            </div>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            className="flex-1 max-sm:h-11"
            disabled={!filtered}
            onClick={clearAll}
          >
            Clear All
          </Button>
          <Button
            variant="primary"
            size="sm"
            className="flex-1 max-sm:h-11"
            onClick={() => setSheetOpen(false)}
          >
            Done
          </Button>
        </div>
      </ResponsivePopover>

      {log.loading ? (
        <AuditSkeleton />
      ) : log.error === 'not_admin' ? (
        <div className={EMPTY_CARD}>
          <EmptyState
            compact
            icon={<ShieldIcon size={28} />}
            title="Admins Only"
            description="Only the team’s admins can see its audit log."
          />
        </div>
      ) : log.error ? (
        <div className={EMPTY_CARD}>
          <EmptyState
            compact
            icon={<HistoryIcon size={28} />}
            title="Couldn’t load the audit log"
            description="Something went wrong reading it. Try again in a moment."
          >
            <Button variant="secondary" size="xs" onClick={log.retry}>
              Try Again
            </Button>
          </EmptyState>
        </div>
      ) : log.events.length === 0 ? (
        <div className={EMPTY_CARD}>
          {filtered ? (
            <EmptyState
              compact
              icon={<HistoryIcon size={28} />}
              title="No events match"
              description="Nothing in the last year matches these filters."
            >
              <Button variant="secondary" size="xs" onClick={clearAll}>
                Clear Filters
              </Button>
            </EmptyState>
          ) : (
            <EmptyState
              compact
              icon={<ShieldIcon size={28} />}
              title="No audit events yet"
              description="Who joins or leaves, shares, moves or deletes the team’s documents, and the team’s connections show here for a year."
            />
          )}
        </div>
      ) : (
        <div className="flex flex-col">
          <div className={LIST_CARD}>
            {days.map((day) => (
              <section key={day.key} aria-label={day.label} data-audit-day={day.key}>
                <h3 className="m-0 border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700/60 dark:bg-slate-900/40 dark:text-slate-300">
                  {day.label}
                </h3>
                <ul className="m-0 list-none divide-y divide-slate-100 border-b border-slate-100 p-0 dark:divide-slate-700/60 dark:border-slate-700/60">
                  {day.events.map((event) => (
                    <AuditRow
                      key={event.id}
                      event={event}
                      teamId={teamId}
                      files={files}
                      person={event.actor ? byUser.get(event.actor.id) : undefined}
                    />
                  ))}
                </ul>
              </section>
            ))}
            {/* The list's foot: how much it shows in words (no total is counted), and the next page. */}
            <div
              data-audit-foot=""
              className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 bg-slate-50 px-4 py-3 dark:bg-slate-900/40"
            >
              <p role="status" className={`m-0 text-xs ${MUTED}`}>
                {auditFoot(log.events.length, log.hasMore, filtered)}
              </p>
              {log.hasMore && !log.moreFailed ? (
                <Button variant="secondary" size="xs" busy={log.loadingMore} onClick={log.loadMore}>
                  {log.loadingMore ? 'Loading…' : 'Show Older Events'}
                </Button>
              ) : null}
            </div>
          </div>
          {log.moreFailed ? <MoreFailed onRetry={log.loadMore} loading={log.loadingMore} /> : null}
        </div>
      )}
    </div>
  );
}

// A row's file name (team-audit-log.md "A file's name opens the file"): an ordinary link, underlined at rest so it
// reads as one, the brand's colour on hover, the focus ring from the keyboard.
const FILE_LINK = `break-words rounded-sm font-medium text-slate-900 underline decoration-slate-300 decoration-1 underline-offset-2 transition-colors hover:text-brand-700 hover:decoration-brand-500 dark:text-slate-100 dark:decoration-slate-500 dark:hover:text-brand-300 dark:hover:decoration-brand-300 ${FOCUS_RING}`;

/** Why a row's file name doesn't open, when its own line doesn't say so already: null when it opens, or has no
 *  answer yet. */
function fileNote(event: TeamAuditEvent, file: Item | null | undefined) {
  if (file === undefined) return null;
  if (file === null)
    return event.type === 'deleted'
      ? null
      : {
          key: 'gone',
          title: 'No longer available',
          description: 'It was deleted for good, or you can no longer open it.',
        };
  if (file.trashedAt === null) return null;
  return event.type === 'trashed'
    ? null
    : {
        key: 'trash',
        title: 'In the Trash',
        description: 'It opens again once it is restored from the Trash.',
      };
}

function AuditRow({
  event,
  teamId,
  files,
  person,
}: {
  event: TeamAuditEvent;
  teamId: string;
  // The rows' documents the reader can open (useAuditFiles).
  files: AuditFiles;
  /** The actor as a member of the team, for their picture and colour. */
  person?: TeamMember;
}) {
  // The index keeps no names of people: its rows take the member's name from the team's list.
  const named =
    event.actor && !event.actor.name?.trim() && person
      ? { ...event, actor: { ...event.actor, name: memberName(person, false) } }
      : event;
  const line = auditSentence(named, teamId);
  const detail = auditDetail(event);
  const at = new Date(event.occurredAt);
  const app = isApp(event.app) ? event.app : null;
  const who = personWords(named.actor);
  const pill = auditPill(event.type);
  const { Link, itemHref } = useExplorer();
  const fileId = auditFileId(event);
  const file = fileId ? files.get(fileId) : undefined;
  const opens = file && file.trashedAt === null ? file : null;
  const note = fileId ? fileNote(event, file) : null;
  return (
    <li className="flex items-start gap-3 px-4 py-3" data-audit-event={event.id}>
      {event.actor && event.actor.id !== 'deleted' && who !== 'Someone' ? (
        <PictureDisc
          aria-hidden
          pictureUrl={person?.picture ?? null}
          name={who}
          size={30}
          style={{ backgroundColor: avatarFill(who, person?.color) }}
          className="mt-0.5 flex shrink-0 text-[11px] font-semibold text-white"
        >
          {personInitials(who, null)}
        </PictureDisc>
      ) : (
        <GlyphDisc
          aria-hidden
          size={30}
          className="mt-0.5 bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
        >
          {auditIcon(event.type)}
        </GlyphDisc>
      )}
      <div className="min-w-0 flex-1">
        <p className="m-0 text-sm leading-snug text-slate-700 dark:text-slate-200">
          <bdi className="font-semibold text-slate-900 dark:text-slate-100">{line.who}</bdi>{' '}
          {line.action}
          {line.target ? (
            <>
              {' '}
              {opens ? (
                <Link href={itemHref(opens)} className={FILE_LINK}>
                  <bdi>{line.target}</bdi>
                </Link>
              ) : (
                <bdi className="break-words font-medium text-slate-900 dark:text-slate-100">
                  {line.target}
                </bdi>
              )}
            </>
          ) : null}
          {line.after ? ` ${line.after}` : null}
        </p>
        <p className={`m-0 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs ${MUTED}`}>
          <HoverCard title={TEAM_AUDIT_EVENT_LABELS[event.type]}>
            <span
              data-audit-pill={pill}
              className="rounded-full bg-slate-100 px-2 py-px text-[11px] font-medium text-slate-600 ring-1 ring-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:ring-slate-600"
            >
              <span className="text-optical-line">{pill}</span>
            </span>
          </HoverCard>
          {note ? (
            <HoverCard title={note.title} description={note.description}>
              <span data-audit-file-note={note.key}>{note.title}</span>
            </HoverCard>
          ) : null}
          {note ? <span aria-hidden>·</span> : null}
          {detail ? <bdi>{detail}</bdi> : null}
          {detail ? <span aria-hidden>·</span> : null}
          <span className="inline-flex items-center gap-1">
            {app ? <AppMark app={app} size={12} /> : null}
            <span aria-hidden={app ? true : undefined}>
              {app ? siteOf(app).name : 'liveworkspace'}
            </span>
          </span>
        </p>
      </div>
      <HoverCard title={`${at.toISOString().slice(0, 16).replace('T', ' ')} UTC`}>
        <time
          dateTime={at.toISOString()}
          className={`mt-0.5 shrink-0 text-xs tabular-nums ${MUTED}`}
        >
          {TIME.format(at)}
        </time>
      </HoverCard>
    </li>
  );
}

function AuditSkeleton() {
  return (
    <ul
      aria-busy
      aria-label="Loading the audit log"
      data-audit-loading=""
      className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 dark:divide-slate-700/60 dark:border-slate-700"
    >
      {Array.from({ length: 3 }).map((_, i) => (
        <li key={i} className="flex items-center gap-3 px-3 py-3">
          <span className={`h-7 w-7 shrink-0 rounded-full ${SKELETON}`} />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className={`h-3.5 w-3/4 ${SKELETON}`} />
            <span className={`h-3 w-1/3 ${SKELETON}`} />
          </span>
          <span className={`h-3 w-10 ${SKELETON}`} />
        </li>
      ))}
    </ul>
  );
}

type Day = { key: string; label: string; events: TeamAuditEvent[] };

// Rows under the reader's day, newest first as they come.
function byDay(events: readonly TeamAuditEvent[]): Day[] {
  const days: Day[] = [];
  for (const event of events) {
    const at = new Date(event.occurredAt);
    const key = `${at.getFullYear()}-${at.getMonth() + 1}-${at.getDate()}`;
    const last = days.at(-1);
    if (last?.key === key) last.events.push(event);
    else days.push({ key, label: MEDIUM_DATE.format(at), events: [event] });
  }
  return days;
}

type PersonOption = { id: string; label: string };

// The Person filter: the team's joined members by name, then anyone else the loaded rows name (a member who has
// left), so their rows can be singled out too. One pass over the loaded rows.
function usePeopleOptions(
  members: readonly TeamMember[],
  events: readonly TeamAuditEvent[],
  chosen: string,
  chosenLabel: string | undefined,
): PersonOption[] {
  return useMemo(() => {
    const joined = members
      .filter((m) => m.status === 'joined' && m.userId)
      .map((m) => ({ id: m.userId!, label: memberName(m, false) }))
      .sort((a, b) => a.label.localeCompare(b.label));
    const inTeam = new Set(joined.map((p) => p.id));
    const others = new Map<string, string>();
    for (const { actor } of events) {
      if (actor && actor.id !== 'deleted' && !inTeam.has(actor.id) && !others.has(actor.id)) {
        others.set(actor.id, `${personWords(actor)} (not in the team)`);
      }
    }
    const rest = [...others]
      .map(([id, label]) => ({ id, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
    const options = [...joined, ...rest];
    if (chosen && !options.some((p) => p.id === chosen)) {
      options.push({ id: chosen, label: chosenLabel ?? 'Someone' });
    }
    return options;
  }, [members, events, chosen, chosenLabel]);
}
