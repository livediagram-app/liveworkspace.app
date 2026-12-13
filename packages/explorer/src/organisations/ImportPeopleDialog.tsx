'use client';

// Import From CSV (liveworkspace/docs/specs/003-accounts/organisations.md "Importing people from a CSV", Work Tracker
// 1788, Thomas's Option 1 "One dialog, three steps"): an organisation's admins add many people from a spreadsheet.
// The file and the two options (both off), then Check File widens the dialog into the report, every word in the
// future tense until Import (owner, 2026-12-13: "Added" isn't true until they confirm), then what was done. On a phone
// it is a bottom sheet. Nothing is saved before Import; Cancel, the close and Escape change nothing.

import { useId, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Button, LoadingSweep, Switch } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { teamInviteHeroArt } from '@liveworkspace/ui/dialog-hero-art/team-invite';
import { downloadBlob } from '@liveworkspace/ui/download-blob';
import {
  teamErrorMessage,
  type ImportDone,
  type ImportReport,
  type ImportRowInput,
  type ImportRowOutcome,
} from '../data/teams';
import { useTeams } from '../teams/context';
import { Dialog } from '../ui/Dialog';
import { MUTED } from '../ui/classes';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CircleMinusIcon,
  DownloadIcon,
  FileTextIcon,
  ListIcon,
  MailIcon,
  TriangleAlertIcon,
  UploadIcon,
  UserIcon,
  UserPlusIcon,
} from '../ui/icons';
import {
  fileSize,
  IMPORT_COLUMNS,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_ROWS,
  readPeopleFile,
  REQUIRED_COLUMNS,
  skippedRowsCsv,
  skipReason,
  splitInto,
  TEMPLATE_CSV,
  TEMPLATE_NAME,
  type FileColumn,
} from './csv-import';

/** The chosen file: what it held, or why it can't be imported. */
type Chosen = {
  name: string;
  size: number;
  rows: ImportRowInput[] | null;
  problem: ReactNode | null;
  /** The line under its name: "46 rows · 3 KB". */
  meta: string;
};

type Filter = 'all' | 'skip' | 'new';

const plural = (n: number, one: string, many: string) =>
  `${n.toLocaleString()} ${n === 1 ? one : many}`;

const LINK =
  'inline-flex min-h-6 cursor-pointer items-center gap-1.5 rounded text-[13px] font-semibold text-brand-700 underline decoration-brand-700/35 underline-offset-[3px] hover:decoration-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:decoration-brand-300/35 dark:hover:decoration-brand-300';
const CARD = 'rounded-xl border border-slate-200 dark:border-slate-700';
const CHIP =
  'inline-flex h-6 min-w-0 max-w-[9rem] items-center gap-1 rounded-md bg-slate-100 px-2 text-xs font-medium text-slate-700 dark:bg-slate-700/60 dark:text-slate-200';
const NEW_CHIP =
  'inline-flex h-6 min-w-0 max-w-[9rem] items-center gap-1 rounded-md bg-brand-50 px-2 text-xs font-medium text-brand-700 ring-1 ring-inset ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/30';
const PILL =
  'inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-semibold ring-1 ring-inset';
const ADD_PILL = `${PILL} bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30`;
const SKIP_PILL = `${PILL} bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30`;
const NEW_PILL = `${PILL} bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/30`;
const AMBER_TEXT = 'text-amber-800 dark:text-amber-300';

export function ImportPeopleDialog({
  organisation,
  onClose,
  onImported,
  onAudit,
}: {
  organisation: { id: string; name: string };
  onClose: () => void;
  /** People were added: the page reads its teams and people again. */
  onImported: () => void;
  /** View on the done step: the organisation's Audit Log. */
  onAudit: () => void;
}) {
  const { host } = useTeams();
  const titleId = useId();
  const [step, setStep] = useState<'choose' | 'report' | 'done'>('choose');
  const [file, setFile] = useState<Chosen | null>(null);
  const [createMissing, setCreateMissing] = useState(false);
  const [sendEmails, setSendEmails] = useState(false);
  // Teams the report's "Create <Team>" adds with Create Missing Teams off.
  const [alsoCreate, setAlsoCreate] = useState<string[]>([]);
  const [busy, setBusy] = useState<'checking' | 'importing' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [done, setDone] = useState<ImportDone | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const org = organisation.name;

  const choose = async (picked: File | undefined) => {
    if (!picked) return;
    setError(null);
    setReport(null);
    setAlsoCreate([]);
    const base = { name: picked.name, size: picked.size };
    if (picked.size > MAX_IMPORT_BYTES) {
      return setFile({
        ...base,
        rows: null,
        meta: fileSize(picked.size),
        problem: (
          <>
            <b>This file is too big.</b> Import a CSV of up to 1 MB, up to 1,000 people at a time.
          </>
        ),
      });
    }
    const text = await picked.text();
    if (text.includes('\u0000')) {
      return setFile({
        ...base,
        rows: null,
        meta: fileSize(picked.size),
        problem: (
          <>
            <b>That isn’t a CSV file.</b> Save the spreadsheet as CSV (comma separated), then choose
            it.
          </>
        ),
      });
    }
    const read = readPeopleFile(text);
    if (read.ok) {
      return setFile({
        ...base,
        rows: read.rows,
        problem: null,
        meta: `${plural(read.rows.length, 'row', 'rows')} · ${fileSize(picked.size)}`,
      });
    }
    if (read.error === 'empty') {
      return setFile({
        ...base,
        rows: null,
        meta: `Headers only · ${fileSize(picked.size)}`,
        problem: (
          <>
            <b>There’s no one in this file.</b> It has the right columns but no rows under them. Add
            one person a row, then choose it again.
          </>
        ),
      });
    }
    if (read.error === 'too_many') {
      return setFile({
        ...base,
        rows: null,
        meta: `${plural(read.count, 'row', 'rows')} · ${fileSize(picked.size)}`,
        problem: (
          <>
            <b>Too many rows.</b> This file has <b>{read.count.toLocaleString()} rows</b>. Import up
            to <b>{MAX_IMPORT_ROWS.toLocaleString()}</b> at a time: split it into{' '}
            {splitInto(read.count)} and import each.
          </>
        ),
      });
    }
    setFile({
      ...base,
      rows: null,
      meta: fileSize(picked.size),
      problem: (
        <>
          <b>The columns don’t match.</b> The first row must name{' '}
          {read.missing.map((m, i) => (
            <span key={m}>
              {i > 0 ? ' and ' : ''}
              <b>{m}</b>
            </span>
          ))}
          . Columns are matched by name, in any order and any case.
          <ColumnChips missing={read.missing} columns={read.columns} />
        </>
      ),
    });
  };

  const input = (create: string[] = alsoCreate) => ({
    rows: file?.rows ?? [],
    createMissingTeams: createMissing,
    createTeams: create,
    sendEmails,
    fileName: file?.name ?? '',
  });

  const check = async (create: string[] = alsoCreate) => {
    if (!host?.checkPeopleImport || !file?.rows) return;
    setBusy('checking');
    setError(null);
    const result = await host.checkPeopleImport(organisation.id, input(create));
    setBusy(null);
    if (!result.ok) return setError(teamErrorMessage(result.error));
    setReport(result.value);
    setStep('report');
  };

  const run = async () => {
    if (!host?.importPeople || !file?.rows) return;
    setBusy('importing');
    setError(null);
    const result = await host.importPeople(organisation.id, input());
    setBusy(null);
    if (!result.ok) return setError(teamErrorMessage(result.error));
    setDone(result.value);
    setStep('done');
    if (result.value.counts.add > 0) onImported();
  };

  const createTeam = (name: string) => {
    const next = [...alsoCreate, name];
    setAlsoCreate(next);
    void check(next);
  };

  const wide = step === 'report';
  return (
    <Dialog
      onClose={onClose}
      ariaLabel="Import People From CSV"
      titleId={titleId}
      size={wide ? '3xl' : '2xl'}
      phoneSheet={wide ? 'tall' : true}
      closeOnEscape={busy !== 'importing'}
      className="max-h-[calc(100dvh-2rem)] overflow-hidden"
    >
      <div className="flex min-h-0 flex-1 flex-col" data-import-people={step}>
        <HeroDialogHeader
          art={teamInviteHeroArt}
          titleId={titleId}
          title={
            step === 'choose'
              ? 'Import People From CSV'
              : step === 'report'
                ? 'Check the Import'
                : 'Import Done'
          }
          subtitle={
            step === 'choose'
              ? `Add people to ${org}’s teams from a spreadsheet.`
              : step === 'report'
                ? `${file?.name ?? ''} · ${report?.counts.add ? 'Nothing changes until you import.' : 'Nothing will change.'}`
                : (file?.name ?? '')
          }
          onClose={onClose}
        />
        {step === 'choose' ? (
          <ChooseStep
            org={org}
            file={file}
            busy={busy === 'checking'}
            createMissing={createMissing}
            sendEmails={sendEmails}
            onCreateMissing={(on) => {
              setCreateMissing(on);
              setReport(null);
            }}
            onSendEmails={setSendEmails}
            onFile={(f) => void choose(f)}
          />
        ) : step === 'report' && report ? (
          <ReportStep
            org={org}
            report={report}
            filter={filter}
            onFilter={setFilter}
            createMissing={createMissing}
            sendEmails={sendEmails}
            checking={busy === 'checking'}
            onCreateTeam={createTeam}
          />
        ) : done ? (
          <DoneStep org={org} done={done} fileName={file?.name ?? 'people.csv'} onAudit={onAudit} />
        ) : null}
        {error ? (
          <p role="alert" className="m-0 px-6 pb-3 text-xs text-rose-600 dark:text-rose-400">
            {error}
          </p>
        ) : null}
        <footer className="flex shrink-0 items-center gap-2 border-t border-slate-100 px-5 py-3 dark:border-slate-800">
          {step === 'report' ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setStep('choose');
                setFilter('all');
              }}
              disabled={busy === 'importing'}
            >
              <ChevronLeftIcon />
              Back
            </Button>
          ) : null}
          <span className="flex-1" />
          {step === 'done' ? (
            <Button size="sm" onClick={onClose}>
              Done
            </Button>
          ) : (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={onClose}
                disabled={busy === 'importing'}
              >
                Cancel
              </Button>
              {step === 'choose' ? (
                <Button
                  size="sm"
                  disabled={!file?.rows}
                  busy={busy === 'checking'}
                  onClick={() => void check()}
                >
                  {busy === 'checking' ? 'Checking…' : 'Check File'}
                </Button>
              ) : (
                <Button
                  size="sm"
                  disabled={!report?.counts.add || busy === 'checking'}
                  busy={busy === 'importing'}
                  onClick={() => void run()}
                >
                  {busy === 'importing'
                    ? 'Importing…'
                    : report?.counts.add
                      ? `Import ${plural(report.counts.add, 'Person', 'People')}`
                      : 'Nothing to Import'}
                </Button>
              )}
            </>
          )}
        </footer>
      </div>
    </Dialog>
  );
}

// ---------- The file and the options ----------

function ChooseStep({
  org,
  file,
  busy,
  createMissing,
  sendEmails,
  onCreateMissing,
  onSendEmails,
  onFile,
}: {
  org: string;
  file: Chosen | null;
  busy: boolean;
  createMissing: boolean;
  sendEmails: boolean;
  onCreateMissing: (on: boolean) => void;
  onSendEmails: (on: boolean) => void;
  onFile: (file: File | undefined) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const pick = () => inputRef.current?.click();
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    onFile(e.dataTransfer.files[0]);
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-4 max-sm:px-4">
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        aria-hidden
        tabIndex={-1}
        data-import-file=""
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {file ? (
        <>
          <div
            className={`flex items-center gap-3 rounded-xl border py-3 pl-3.5 pr-3 ${
              file.problem
                ? 'border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10'
                : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
            }`}
            onDragOver={(e) => e.preventDefault()}
            onDrop={drop}
          >
            <span
              aria-hidden
              className={`inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] ring-1 ring-inset ${
                file.problem
                  ? 'bg-white text-rose-600 ring-rose-200 dark:bg-slate-900 dark:text-rose-300 dark:ring-rose-500/30'
                  : 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30'
              }`}
            >
              {file.problem ? <TriangleAlertIcon /> : <FileTextIcon size={16} />}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <bdi className="truncate text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
                {file.name}
              </bdi>
              <span className={`text-xs ${MUTED}`}>{file.meta}</span>
            </span>
            <Button variant="secondary" size="xs" onClick={pick} disabled={busy}>
              Replace
            </Button>
          </div>
          {file.problem ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-rose-50 px-3.5 py-3 text-[13px] leading-[19px] text-slate-700 ring-1 ring-inset ring-rose-200 dark:bg-rose-500/10 dark:text-slate-200 dark:ring-rose-500/30 [&_b]:font-semibold [&_b]:text-slate-900 dark:[&_b]:text-slate-50"
            >
              <span className="mt-px shrink-0 text-rose-600 dark:text-rose-300">
                <CircleAlertIcon />
              </span>
              <span className="min-w-0">{file.problem}</span>
            </div>
          ) : null}
        </>
      ) : (
        <div
          data-import-drop=""
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
          className={`flex flex-col items-center justify-center gap-2.5 rounded-2xl border-[1.5px] border-dashed px-5 py-6 text-center transition ${
            over
              ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10'
              : 'border-slate-300 bg-slate-50/70 dark:border-slate-600 dark:bg-slate-800/40'
          }`}
        >
          <span
            aria-hidden
            className="inline-flex size-11 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm ring-1 ring-inset ring-brand-200 dark:bg-slate-900 dark:text-brand-300 dark:ring-brand-500/30"
          >
            <UploadIcon />
          </span>
          <span className="max-sm:hidden">
            <span className="block text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
              Drop a CSV file here
            </span>
            <span className={`text-[12.5px] ${MUTED}`}>
              or{' '}
              <button type="button" className={LINK} onClick={pick}>
                choose one
              </button>
              , up to 1,000 rows
            </span>
          </span>
          <span className="flex flex-col items-center gap-2 sm:hidden">
            <Button variant="secondary" size="sm" onClick={pick}>
              Choose a CSV File
            </Button>
            <span className={`text-[12.5px] ${MUTED}`}>Up to 1,000 rows</span>
          </span>
          <ColumnChips />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <span className={`text-[12.5px] ${MUTED}`}>
          Start from the template so the columns are right.
        </span>
        <button
          type="button"
          className={LINK}
          onClick={() =>
            downloadBlob(
              new Blob([TEMPLATE_CSV], { type: 'text/csv;charset=utf-8' }),
              TEMPLATE_NAME,
            )
          }
        >
          <DownloadIcon />
          Download Template
        </button>
      </div>
      {busy && file?.rows ? (
        <div className="flex flex-col gap-2" aria-live="polite">
          <span className="text-[12.5px] font-semibold text-slate-900 dark:text-slate-100">
            Checking {plural(file.rows.length, 'row', 'rows')}
          </span>
          <LoadingSweep className="h-1.5 w-full" />
          <span className={`text-xs ${MUTED}`}>Nothing is saved until you confirm.</span>
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        <OptionCard
          icon={<UserPlusIcon />}
          title="Create Missing Teams"
          words={`A team the file names that ${org} doesn’t have yet is made, with that row’s person in it.`}
          checked={createMissing}
          onChange={onCreateMissing}
          disabled={busy}
        />
        <OptionCard
          icon={<MailIcon size={16} />}
          title="Send Email Invitations"
          words={
            sendEmails
              ? 'On: each person is sent the team invitation by email.'
              : 'Off: no email. Each person sees their invitation when they sign in.'
          }
          checked={sendEmails}
          onChange={onSendEmails}
          disabled={busy}
        />
      </div>
    </div>
  );
}

/** The five columns, as chips: the missing ones marked, and any other column the file has struck through. */
function ColumnChips({
  missing = [],
  columns = [],
}: {
  missing?: readonly string[];
  columns?: readonly FileColumn[];
}) {
  const odd = columns.filter((c) => !c.known);
  return (
    <span className="mt-2 flex flex-wrap justify-center gap-1">
      {IMPORT_COLUMNS.map((c) => (
        <span
          key={c}
          className={`inline-flex h-[22px] items-center rounded-md px-[7px] text-[11.5px] font-semibold ${
            missing.includes(c)
              ? 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30'
              : 'bg-slate-100 text-slate-700 dark:bg-slate-700/60 dark:text-slate-200'
          }`}
        >
          {c}
          {REQUIRED_COLUMNS.includes(c) && missing.includes(c) ? (
            <span className="sr-only"> (missing)</span>
          ) : null}
        </span>
      ))}
      {odd.map((c) => (
        <span
          key={c.name}
          className={`inline-flex h-[22px] items-center rounded-md px-[7px] text-[11.5px] font-semibold line-through ring-1 ring-inset ring-slate-200 dark:ring-slate-700 ${MUTED}`}
        >
          <bdi>{c.name}</bdi>
          <span className="sr-only"> (ignored)</span>
        </span>
      ))}
    </span>
  );
}

/** A switch card, as Restrict Members draws its one. */
function OptionCard({
  icon,
  title,
  words,
  checked,
  onChange,
  disabled,
}: {
  icon: ReactNode;
  title: string;
  words: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled: boolean;
}) {
  const wordsId = useId();
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-900/40">
      <span
        aria-hidden
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/30"
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
          {title}
        </span>
        <span id={wordsId} className={`text-[12.5px] leading-[18px] ${MUTED}`}>
          {words}
        </span>
      </span>
      <Switch
        label={title}
        describedBy={wordsId}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
      />
    </div>
  );
}

// ---------- The report ----------

function ReportStep({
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

function Stat({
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

function FilterButton({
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

const fullName = (r: ImportRowInput) => [r.firstName, r.lastName].filter(Boolean).join(' ');

function ReportRow({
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
function NewTeams({ report }: { report: ImportReport }) {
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

// ---------- Done ----------

function DoneStep({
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

function Fact({ icon, tone, children }: { icon: ReactNode; tone?: 'amber'; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 border-t border-slate-100 px-3.5 py-2.5 text-[13px] leading-[18px] text-slate-700 first:border-t-0 dark:border-slate-800 dark:text-slate-200">
      <span aria-hidden className={`mt-px shrink-0 ${tone === 'amber' ? AMBER_TEXT : MUTED}`}>
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">{children}</span>
    </li>
  );
}
