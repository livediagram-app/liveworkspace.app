'use client';

// Bulk Create's first part, the data (docs/specs/007-editor/bulk-create.md "1. Data"): a Sheet or CSV, read into
// columns and rows; once read, a summary with the columns as chips and Change. A refusal is said in plain words.
import { useId, useRef, useState } from 'react';
import { readTextFile } from '@liveworkspace/model-core/read-text-file';
import { Button, SegmentedToggle } from '@liveworkspace/ui';
import {
  BULK_CSV_MAX_BYTES,
  bulkDataFromCsv,
  bulkDataRefusal,
  bulkRefusalMessage,
  type BulkData,
} from '@livedesign/design';
import { BulkSheetPicker } from './BulkSheetPicker';
import { CHIP, HEADING, NOTE, WARN } from './bulk-styles';

type Source = 'sheet' | 'csv';
const SOURCES = [
  { value: 'sheet' as const, label: 'Sheet', description: 'Rows of a liveplanner Sheet' },
  { value: 'csv' as const, label: 'CSV', description: 'Paste or upload a CSV' },
];
export const CSV_TOO_LARGE = 'This file is larger than 1 MB. Use a smaller CSV.';

/** The data, or why it can't be used: what the view shows and whether Create may run. */
export type DataPick = { data: BulkData | null; refusal: string | null };

/** Data read from a source, with its refusal in plain words (none, no rows, past the cap). */
export function pickOf(data: BulkData): DataPick {
  const why = bulkDataRefusal(data);
  return { data, refusal: why ? bulkRefusalMessage(why, data.rows.length) : null };
}

export function BulkDataSection({
  pick,
  onPick,
  onAnnounce,
}: {
  pick: DataPick;
  onPick: (pick: DataPick) => void;
  onAnnounce: (message: string) => void;
}) {
  const headingId = useId();
  const csvId = useId();
  const [source, setSource] = useState<Source>('sheet');
  const [csv, setCsv] = useState('');
  const [changing, setChanging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const loaded = pick.data && !pick.refusal && !changing;

  const take = (next: DataPick) => {
    onPick(next);
    if (next.data && !next.refusal) {
      setChanging(false);
      onAnnounce(`Read ${count(next.data.rows.length, 'row')}`);
    }
    // A refusal is said by its own alert.
  };
  const readCsv = (name: string, text: string) => take(pickOf(bulkDataFromCsv(name, text)));
  const upload = async (file: File) => {
    if (file.size > BULK_CSV_MAX_BYTES) {
      take({ data: null, refusal: CSV_TOO_LARGE });
      return;
    }
    readCsv(file.name, await readTextFile(file));
  };

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h3 id={headingId} className={HEADING}>
        1. Data
      </h3>
      {loaded && pick.data ? (
        <div className="flex flex-col gap-2 rounded-lg border border-slate-200 p-2.5 dark:border-slate-700">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                {pick.data.name}
              </p>
              <p className={NOTE}>
                {count(pick.data.rows.length, 'row')} · {count(pick.data.columns.length, 'column')}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setChanging(true)}>
              Change
            </Button>
          </div>
          <ul className="flex flex-wrap gap-1" aria-label="Columns">
            {pick.data.columns.map((c) => (
              <li
                key={c}
                className={`${CHIP} bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200`}
              >
                {c}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <SegmentedToggle
            label="Data from"
            value={source}
            onChange={setSource}
            options={SOURCES}
            fill
          />
          {source === 'sheet' ? (
            <BulkSheetPicker
              onData={(data) => take(pickOf(data))}
              onRefused={(message) => {
                if (message) take({ data: null, refusal: message });
                // A new pick clears the refusal; a refused list is never taken up with it.
                else onPick({ data: pick.refusal ? null : pick.data, refusal: null });
              }}
            />
          ) : (
            <div className="flex flex-col gap-2">
              <label htmlFor={csvId} className={NOTE}>
                Paste CSV, first row the column names
              </label>
              <textarea
                id={csvId}
                value={csv}
                onChange={(e) => setCsv(e.target.value)}
                rows={5}
                spellCheck={false}
                placeholder={'Name,Role,Photo\nJane Doe,Designer,https://…'}
                className="w-full resize-y rounded-lg border border-slate-200 bg-white p-2 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400"
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={() => readCsv('Pasted CSV', csv)}>
                  Use This CSV
                </Button>
                <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                  Upload CSV…
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.txt,text/csv,text/plain"
                  className="hidden"
                  aria-hidden
                  tabIndex={-1}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) void upload(file);
                  }}
                />
              </div>
            </div>
          )}
          {changing && pick.data ? (
            <button
              type="button"
              onClick={() => setChanging(false)}
              className="self-start text-xs font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 dark:text-brand-300"
            >
              Keep {pick.data.name}
            </button>
          ) : null}
        </>
      )}
      {pick.refusal ? (
        <p role="alert" className={WARN}>
          {pick.refusal}
        </p>
      ) : null}
    </section>
  );
}

export const count = (n: number, one: string) =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : `${one}s`}`;
