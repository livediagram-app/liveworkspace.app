'use client';

// Bulk Create's Sheet source (docs/specs/007-editor/bulk-create.md "1. Data"): the person's plans, the most recent
// first, with a search, then the picked plan's Sheets. Picking one reads its rows with the person's own access through
// plan records; a Sheet whose filled extent is past BULK_ROWS_MAX is refused before its rows are read.
import { useEffect, useState } from 'react';
import { CompactEmptyState, NoMatches, PlanIcon, SheetLinkIcon } from '@liveworkspace/ui';
import type { Item, SheetListing } from '@liveworkspace/index-client';
import { SearchInput } from '@liveworkspace/workbench/components/primitives/SearchInput';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import {
  BULK_ROWS_MAX,
  bulkDataFromTable,
  bulkRefusalMessage,
  extentRows,
  type BulkData,
} from '@livedesign/design';
import { HEADING, ROW, ROW_IDLE, ROW_ON } from './bulk-styles';

type Load<T> = { state: 'loading' } | { state: 'ready'; value: T } | { state: 'failed' };

const PLAN_LIST_LIMIT = 30;
const SEARCH_DEBOUNCE_MS = 300;
export const SHEET_READ_FAILED =
  "Couldn't read this Sheet. Check you can open the plan, then try again.";

function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

export function BulkSheetPicker({
  onData,
  onRefused,
}: {
  onData: (data: BulkData) => void;
  // A refusal in plain words (too many rows, an unreadable Sheet), or null as a new pick starts.
  onRefused: (message: string | null) => void;
}) {
  const [query, setQuery] = useState('');
  const settledQuery = useSettled(query.trim(), SEARCH_DEBOUNCE_MS);
  const [plansFor, setPlansFor] = useState<{ key: string; value: Load<Item[]> } | null>(null);
  const [plan, setPlan] = useState<Item | null>(null);
  const [sheetsFor, setSheetsFor] = useState<{ key: string; value: Load<SheetListing[]> } | null>(
    null,
  );
  const [reading, setReading] = useState<string | null>(null);

  useEffect(() => {
    const abort = new AbortController();
    indexClient
      .listItems(
        {
          app: 'liveplanner',
          view: 'recent',
          limit: PLAN_LIST_LIMIT,
          ...(settledQuery ? { q: settledQuery } : {}),
        },
        { signal: abort.signal },
      )
      .then((page) =>
        setPlansFor({ key: settledQuery, value: { state: 'ready', value: page.items } }),
      )
      .catch(() => {
        if (!abort.signal.aborted) setPlansFor({ key: settledQuery, value: { state: 'failed' } });
      });
    return () => abort.abort();
  }, [settledQuery]);
  const plans: Load<Item[]> =
    plansFor?.key === settledQuery ? plansFor.value : { state: 'loading' };

  const planId = plan?.id ?? null;
  useEffect(() => {
    if (!planId) return;
    const abort = new AbortController();
    indexClient
      .listSheets(planId, { signal: abort.signal })
      .then((r) => setSheetsFor({ key: planId, value: { state: 'ready', value: r.sheets } }))
      .catch(() => {
        if (!abort.signal.aborted) setSheetsFor({ key: planId, value: { state: 'failed' } });
      });
    return () => abort.abort();
  }, [planId]);
  const sheets: Load<SheetListing[]> | null = !planId
    ? null
    : sheetsFor?.key === planId
      ? sheetsFor.value
      : { state: 'loading' };

  const pickSheet = async (sheet: SheetListing) => {
    if (!plan || reading) return;
    onRefused(null);
    const rows = extentRows(sheet.a1);
    if (rows !== null && rows > BULK_ROWS_MAX) {
      onRefused(bulkRefusalMessage('too_many', rows));
      return;
    }
    setReading(sheet.id);
    try {
      const read = await indexClient.readPlanRecords(plan.id, { kind: 'rows', sheetId: sheet.id });
      onData(
        bulkDataFromTable(
          `${plan.title || 'Untitled plan'} · ${sheet.name || 'Sheet'}`,
          'sheet',
          read.fields,
          read.records.map((r) => r.values),
        ),
      );
    } catch {
      onRefused(SHEET_READ_FAILED);
    } finally {
      setReading(null);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search your plans"
          ariaLabel="Search your plans"
          clearAriaLabel="Clear the search"
          clearDescription="Clear the search."
          size="row"
        />
      </div>
      {plans.state === 'loading' ? (
        <ListSkeleton />
      ) : plans.state === 'failed' ? (
        <CompactEmptyState
          size="small"
          icon={<PlanIcon />}
          title="Couldn't load your plans"
          description="Check your connection and try again, or use a CSV."
        />
      ) : plans.value.length === 0 ? (
        settledQuery ? (
          <NoMatches things="plans" query={settledQuery} onClear={() => setQuery('')} />
        ) : (
          <CompactEmptyState
            size="small"
            icon={<PlanIcon />}
            title="No plans yet"
            description="Make a plan with a Sheet in liveplanner, or use a CSV."
          />
        )
      ) : (
        <ul className="flex max-h-44 flex-col gap-0.5 overflow-y-auto" aria-label="Plans">
          {plans.value.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={p.id === planId}
                onClick={() => {
                  setPlan(p);
                  onRefused(null);
                }}
                className={`${ROW} ${p.id === planId ? ROW_ON : ROW_IDLE}`}
              >
                <PlanIcon size={16} className="shrink-0 text-slate-500 dark:text-slate-400" />
                <span className="min-w-0 flex-1 truncate">{p.title || 'Untitled plan'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {sheets ? (
        <div className="flex flex-col gap-1">
          <h4 className={HEADING}>Sheets</h4>
          {sheets.state === 'loading' ? (
            <ListSkeleton rows={2} />
          ) : sheets.state === 'failed' ? (
            <CompactEmptyState
              size="small"
              icon={<SheetLinkIcon />}
              title="Couldn't open this plan"
              description="You may not have access to it any more. Pick another."
            />
          ) : sheets.value.length === 0 ? (
            <CompactEmptyState
              size="small"
              icon={<SheetLinkIcon />}
              title="No Sheets in this plan"
              description="Add a Sheet tab to the plan in liveplanner first."
            />
          ) : (
            <ul className="flex flex-col gap-0.5" aria-label="Sheets">
              {sheets.value.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-busy={reading === s.id}
                    onClick={() => void pickSheet(s)}
                    className={`${ROW} ${reading === s.id ? ROW_ON : ROW_IDLE}`}
                  >
                    <SheetLinkIcon
                      size={16}
                      className="shrink-0 text-slate-500 dark:text-slate-400"
                    />
                    <span className="min-w-0 flex-1 truncate">{s.name || 'Sheet'}</span>
                    <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
                      {reading === s.id ? 'Reading…' : rowsLabel(extentRows(s.a1))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

const rowsLabel = (rows: number | null) =>
  rows === null ? '' : `${rows.toLocaleString('en-US')} ${rows === 1 ? 'row' : 'rows'}`;

function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div
      className="flex flex-col gap-1.5 px-1 py-1"
      role="status"
      aria-busy="true"
      aria-label="Loading"
    >
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="h-8 animate-pulse rounded-lg bg-slate-100 motion-reduce:animate-none dark:bg-slate-800"
        />
      ))}
    </div>
  );
}
