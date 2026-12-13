'use client';

// Import From CSV's first step (organisations.md "Importing people from a CSV"): the file (dropped or chosen), the
// template, the progress while checking, and the two options, both off.

import { useId, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Button, LoadingSweep, Switch } from '@liveworkspace/ui';
import { downloadBlob } from '@liveworkspace/ui/download-blob';
import { MUTED } from '../../ui/classes';
import {
  CircleAlertIcon,
  DownloadIcon,
  FileTextIcon,
  MailIcon,
  TriangleAlertIcon,
  UploadIcon,
  UserPlusIcon,
} from '../../ui/icons';
import {
  IMPORT_COLUMNS,
  REQUIRED_COLUMNS,
  TEMPLATE_CSV,
  TEMPLATE_NAME,
  type FileColumn,
} from '../csv-import';
import { LINK, plural, type Chosen } from './shared';

// ---------- The file and the options ----------

export function ChooseStep({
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
export function ColumnChips({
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
export function OptionCard({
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
