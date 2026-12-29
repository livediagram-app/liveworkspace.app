'use client';

// The Audit Log's toolbar (liveworkspace/docs/specs/004-index/team-audit-log.md "One toolbar row", Work Tracker 2029):
// Person, Event, From and To with one Clear for the dates and Clear Filters, each sized to what it holds and tinted
// while set; below a 42rem pane folded behind Filters, which opens them in a popover (a bottom sheet on a phone); and
// Help and Export CSV, in the tab bar's right end from `lg` (space-tabs/controls-slot.ts), else at the row's end.
// AuditLog.tsx owns the filters and the export; this draws and changes them.

import { Fragment, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  isTeamAuditEventType,
  TEAM_AUDIT_EVENT_LABELS,
  type TeamAuditEventType,
} from '@liveworkspace/index-client';
import { Button, DateClear, DateInput, ResponsivePopover, Select } from '@liveworkspace/ui';
import { MUTED } from '../../ui/classes';
import { DownloadIcon, FilterLinesIcon } from '../../ui/icons';
import { HelpButton } from '../HomeHero';
import { useControlsSlot } from '../space-tabs/controls-slot';
import { useExplorer } from '../context';
import { auditGroups, datesWords } from './rows';

export type Filters = {
  person: string;
  // The chosen person's name, so the choice stays offered while their rows load.
  personLabel?: string;
  kind: TeamAuditEventType | '';
  from?: string;
  to?: string;
};
export const NO_FILTERS: Filters = { person: '', kind: '' };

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
const SHEET_FIELD = 'h-11 !text-base sm:h-9 sm:!text-[13px]';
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

/** The toolbar: the filters' row, the Filters popover or sheet, and Help and Export CSV. */
export function AuditToolbar({
  filters,
  setFilters,
  people,
  helpHref,
  blank,
  nothing,
  failed,
  exporting,
  onExport,
}: {
  filters: Filters;
  setFilters: (next: Filters | ((was: Filters) => Filters)) => void;
  /** The Person filter's choices (usePeopleOptions). */
  people: readonly { id: string; label: string }[];
  helpHref?: string;
  /** Nothing logged and nothing filtered: Help alone. */
  blank: boolean;
  /** The list is empty: Export CSV is off. */
  nothing: boolean;
  /** The first page failed: Export CSV is off. */
  failed: boolean;
  /** Rows exported so far, or null while no export runs. */
  exporting: number | null;
  onExport: () => void;
}) {
  const { kind } = useExplorer();
  const groups = useMemo(() => auditGroups(kind.many), [kind.many]);
  const ids = useId();
  const dated = Boolean(filters.from || filters.to);
  const on = [filters.person, filters.kind, filters.from, filters.to].filter(Boolean).length;
  const filtered = on > 0;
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
          disabled={failed || nothing}
          title={
            nothing ? 'Nothing to export' : 'Save every event these filters match as a CSV file'
          }
          onClick={onExport}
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
    <>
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
    </>
  );
}
