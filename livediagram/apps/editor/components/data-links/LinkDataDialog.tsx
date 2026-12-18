'use client';

// Link to Data (docs/specs/009-elements/data-links.md "Link to Data"): one shape to one row or card of a plan, or every
// shape on the tab to its own row by a key column. Pick the plan, then a Sheet or Board, then the row (or the key);
// the read is the person's own. Linking hands the links to the host, which saves them in one undo step and opens Data
// Rules.
import { useEffect, useId, useMemo, useState } from 'react';
import {
  Button,
  CompactEmptyState,
  DialogFooter,
  NoMatches,
  PlanIcon,
  SegmentedToggle,
  SheetLinkIcon,
} from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { linkSheetHeroArt } from '@liveworkspace/ui/dialog-hero-art/link-sheet';
import {
  baseOf,
  elementKindLabel,
  isSelfDrawingShape,
  statusColourRules,
  type DataLinkSource,
  type Element,
  type ShapeDataLink,
  type ShapeElement,
} from '@livediagram/document';
import type { Item, PlanRecordsAsk, PlanRecordsRead } from '@liveworkspace/index-client';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { SearchInput } from '@liveworkspace/workbench/components/primitives/SearchInput';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';

type Mode = 'one' | 'many';
type Load<T> = { state: 'loading' } | { state: 'ready'; value: T } | { state: 'failed' };
type SourceRow = { kind: PlanRecordsAsk['kind']; id: string; name: string };

const PLAN_LIST_LIMIT = 30;
const SEARCH_DEBOUNCE_MS = 300;
// The rows the radio list shows before a search narrows it.
const ROWS_SHOWN = 100;

const ROW =
  'flex w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300';
const ROW_IDLE = 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/70';
const ROW_ON =
  'bg-brand-50 text-brand-800 ring-1 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-100 dark:ring-brand-500/30';
const FIELD_LABEL =
  'text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400';

const norm = (s: string) => s.trim().toLowerCase();

/** A shape Many Shapes by Key may link: one that takes a badge, unlocked, with words. */
export function keyableShape(el: Element): el is ShapeElement {
  return (
    el.type === 'shape' &&
    !isSelfDrawingShape(el.shape) &&
    el.locked !== true &&
    (el.label ?? '').trim() !== ''
  );
}

// A first link's rules, label and badge: Status Colours on a field named Status when there is one.
export function firstLook(read: PlanRecordsRead): Pick<ShapeDataLink, 'rules' | 'label' | 'badge'> {
  const status = read.fields.find((f) => norm(f) === 'status');
  if (!status) return { rules: [] };
  return { rules: statusColourRules(status, read.choices[status]), badge: status };
}

function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

export type LinkResult = { links: Map<string, ShapeDataLink>; read: PlanRecordsRead };

export function LinkDataDialog({
  element,
  tabElements,
  onLink,
  onClose,
}: {
  element: ShapeElement;
  tabElements: readonly Element[];
  onLink: (result: LinkResult) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const current = element.dataLink;
  const [mode, setMode] = useState<Mode>(current?.source.kind === 'key' ? 'many' : 'one');
  const [query, setQuery] = useState('');
  const settledQuery = useSettled(query.trim(), SEARCH_DEBOUNCE_MS);
  const [planId, setPlanId] = useState<string | null>(current?.plan ?? null);
  const [source, setSource] = useState<SourceRow | null>(
    current
      ? current.source.kind === 'card'
        ? { kind: 'cards', id: current.source.boardId, name: '' }
        : { kind: 'rows', id: current.source.sheetId, name: '' }
      : null,
  );
  const [rowQuery, setRowQuery] = useState('');
  const [picked, setPicked] = useState<string | null>(
    current?.source.kind === 'row'
      ? current.source.row
      : current?.source.kind === 'card'
        ? current.source.card
        : null,
  );
  const [keyColumn, setKeyColumn] = useState<string | null>(
    current?.source.kind === 'key' ? current.source.column : null,
  );
  const [plansFor, setPlansFor] = useState<{ key: string; value: Load<Item[]> } | null>(null);
  const [sourcesFor, setSourcesFor] = useState<{ key: string; value: Load<SourceRow[]> } | null>(
    null,
  );
  const [readFor, setReadFor] = useState<{ key: string; value: Load<PlanRecordsRead> } | null>(
    null,
  );

  // The person's plans, the most recent first, narrowed by the search.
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

  // The picked plan's Sheets and Boards, as one list (Many Shapes by Key takes Sheets only).
  useEffect(() => {
    if (!planId) return;
    const abort = new AbortController();
    Promise.all([
      indexClient.listSheets(planId, { signal: abort.signal }),
      indexClient.listPlanData(planId, { signal: abort.signal }).catch(() => ({ boards: [] })),
    ])
      .then(([sheets, data]) => {
        const rows: SourceRow[] = [
          ...sheets.sheets.map((s) => ({
            kind: 'rows' as const,
            id: s.id,
            name: s.name || 'Sheet',
          })),
          ...data.boards.map((b) => ({
            kind: 'cards' as const,
            id: b.id,
            name: b.name || 'Board',
          })),
        ];
        setSourcesFor({ key: planId, value: { state: 'ready', value: rows } });
      })
      .catch(() => {
        if (!abort.signal.aborted) setSourcesFor({ key: planId, value: { state: 'failed' } });
      });
    return () => abort.abort();
  }, [planId]);
  const sources: Load<SourceRow[]> | null = !planId
    ? null
    : sourcesFor?.key === planId
      ? sourcesFor.value
      : { state: 'loading' };
  const offered =
    sources?.state === 'ready'
      ? sources.value.filter((s) => mode === 'one' || s.kind === 'rows')
      : [];
  // The source in force: the one picked when the list offers it, else the first.
  const shownSource =
    sources?.state === 'ready'
      ? (offered.find((s) => s.kind === source?.kind && s.id === source.id) ?? offered[0] ?? null)
      : null;

  // The source's records, read on the person's own access.
  const readKey = planId && shownSource ? `${planId}|${shownSource.kind}|${shownSource.id}` : null;
  useEffect(() => {
    if (!planId || !shownSource || !readKey) return;
    const abort = new AbortController();
    const ask: PlanRecordsAsk =
      shownSource.kind === 'rows'
        ? { kind: 'rows', sheetId: shownSource.id }
        : { kind: 'cards', boardId: shownSource.id };
    indexClient
      .readPlanRecords(planId, ask, { signal: abort.signal })
      .then((read) => setReadFor({ key: readKey, value: { state: 'ready', value: read } }))
      .catch(() => {
        if (!abort.signal.aborted) setReadFor({ key: readKey, value: { state: 'failed' } });
      });
    return () => abort.abort();
  }, [planId, shownSource, readKey]);
  const read: Load<PlanRecordsRead> | null = !readKey
    ? null
    : readFor?.key === readKey
      ? readFor.value
      : { state: 'loading' };
  const records = read?.state === 'ready' ? read.value : null;

  // One: the row picked, else the one whose first field matches the shape's words.
  const words = norm(element.label ?? '');
  const shownPick =
    records && picked && records.records.some((r) => r.id === picked)
      ? picked
      : (records?.records.find((r) => norm(r.values[0] ?? '') === words && words !== '')?.id ??
        null);
  const filteredRecords = useMemo(() => {
    if (!records) return [];
    const q = norm(rowQuery);
    const list = q
      ? records.records.filter((r) => r.values.some((v) => norm(v).includes(q)))
      : records.records;
    return list.slice(0, ROWS_SHOWN);
  }, [records, rowQuery]);

  // Many: the key column (the first by default), and which shapes on the tab match a row.
  const column =
    records && keyColumn && records.fields.includes(keyColumn)
      ? keyColumn
      : (records?.fields[0] ?? null);
  const matches = useMemo(() => {
    if (!records || !column || mode !== 'many') return null;
    const at = records.fields.indexOf(column);
    const keys = new Set(records.records.map((r) => norm(r.values[at] ?? '')).filter(Boolean));
    const shapes = tabElements.filter(keyableShape);
    const linked = shapes.filter((s) => keys.has(norm(s.label ?? '')));
    const matchedKeys = new Set(linked.map((s) => norm(s.label ?? '')));
    return {
      shapes: linked,
      rowsMatched: matchedKeys.size,
      rows: keys.size,
      unmatched: shapes.length - linked.length,
    };
  }, [records, column, mode, tabElements]);

  const look = (r: PlanRecordsRead) =>
    current ? { rules: current.rules, label: current.label, badge: current.badge } : firstLook(r);
  const linkOf = (el: ShapeElement, src: DataLinkSource, r: PlanRecordsRead): ShapeDataLink => {
    const l = look(r);
    return {
      plan: r.itemId,
      source: src,
      rules: l.rules,
      ...(l.label ? { label: l.label } : {}),
      ...(l.badge ? { badge: l.badge } : {}),
      // A relink keeps the colours the shape had before it was ever linked.
      base: el.dataLink?.base ?? baseOf(el),
    };
  };

  const canLinkOne = mode === 'one' && records && shownSource && shownPick;
  const canLinkMany = mode === 'many' && records && column && matches && matches.shapes.length > 0;
  const link = () => {
    if (!records || !shownSource) return;
    const links = new Map<string, ShapeDataLink>();
    if (mode === 'one' && shownPick) {
      const src: DataLinkSource =
        shownSource.kind === 'rows'
          ? { kind: 'row', sheetId: shownSource.id, row: shownPick }
          : { kind: 'card', boardId: shownSource.id, card: shownPick };
      links.set(element.id, linkOf(element, src, records));
    } else if (matches && column) {
      for (const el of matches.shapes)
        links.set(
          el.id,
          linkOf(
            el,
            { kind: 'key', sheetId: shownSource.id, column, value: (el.label ?? '').trim() },
            records,
          ),
        );
    }
    onLink({ links, read: records });
  };

  const planList =
    plans.state === 'loading' ? (
      <ListSkeleton />
    ) : plans.state === 'failed' ? (
      <CompactEmptyState
        size="small"
        icon={<PlanIcon />}
        title="Couldn't load your plans"
        description="Check your connection and try again."
      />
    ) : plans.value.length === 0 ? (
      settledQuery ? (
        <NoMatches things="plans" query={settledQuery} onClear={() => setQuery('')} />
      ) : (
        <CompactEmptyState
          size="small"
          icon={<PlanIcon />}
          title="No plans yet"
          description="Make a plan with a Sheet in liveplanner, then link shapes to its rows."
        />
      )
    ) : (
      <ul className="flex flex-col gap-0.5" aria-label="Plans">
        {plans.value.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              aria-pressed={p.id === planId}
              onClick={() => {
                setPlanId(p.id);
                setSource(null);
                setPicked(null);
              }}
              className={`${ROW} ${p.id === planId ? ROW_ON : ROW_IDLE}`}
            >
              <PlanIcon size={16} className="shrink-0 text-slate-500 dark:text-slate-400" />
              <span className="min-w-0 flex-1 truncate">{p.title || 'Untitled plan'}</span>
            </button>
          </li>
        ))}
      </ul>
    );

  const sourceList = !sources ? (
    <p className="px-2.5 py-2 text-sm text-slate-500 dark:text-slate-400">Pick a plan first.</p>
  ) : sources.state === 'loading' ? (
    <ListSkeleton rows={2} />
  ) : sources.state === 'failed' ? (
    <CompactEmptyState
      size="small"
      icon={<SheetLinkIcon />}
      title="Couldn't open this plan"
      description="You may not have access to it any more. Pick another."
    />
  ) : offered.length === 0 ? (
    <CompactEmptyState
      size="small"
      icon={<SheetLinkIcon />}
      title={mode === 'many' ? 'No Sheets in this plan' : 'No Sheets or Boards in this plan'}
      description="Add a Sheet tab to the plan in liveplanner first."
    />
  ) : (
    <ul className="flex flex-col gap-0.5" aria-label="Sheets and Boards">
      {offered.map((s) => {
        const on = s.kind === shownSource?.kind && s.id === shownSource.id;
        return (
          <li key={`${s.kind}-${s.id}`}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => {
                setSource(s);
                setPicked(null);
              }}
              className={`${ROW} ${on ? ROW_ON : ROW_IDLE}`}
            >
              {s.kind === 'rows' ? (
                <SheetLinkIcon size={16} className="shrink-0 text-slate-500 dark:text-slate-400" />
              ) : (
                <PlanIcon size={16} className="shrink-0 text-slate-500 dark:text-slate-400" />
              )}
              <span className="min-w-0 flex-1 truncate">{s.name}</span>
              <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
                {s.kind === 'rows' ? 'Sheet' : 'Board'}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  const shown = records ? records.fields.slice(0, 3) : [];
  const recordList = !read ? null : read.state === 'loading' ? (
    <ListSkeleton rows={3} />
  ) : read.state === 'failed' ? (
    <CompactEmptyState
      size="small"
      icon={<SheetLinkIcon />}
      title="Couldn't read it"
      description="Try again in a moment, or pick another."
    />
  ) : read.value.records.length === 0 ? (
    <CompactEmptyState
      size="small"
      icon={<SheetLinkIcon />}
      title={read.value.kind === 'rows' ? 'No rows yet' : 'No cards yet'}
      description={
        read.value.kind === 'rows'
          ? 'The first row names the fields; add rows under it.'
          : 'Add cards to this Board first.'
      }
    />
  ) : (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="flex">
        <SearchInput
          value={rowQuery}
          onChange={setRowQuery}
          placeholder={read.value.kind === 'rows' ? 'Search rows' : 'Search cards'}
          ariaLabel={read.value.kind === 'rows' ? 'Search rows' : 'Search cards'}
          clearAriaLabel="Clear the search"
          clearDescription="Clear the search."
          size="row"
        />
      </div>
      <div
        role="radiogroup"
        aria-label={read.value.kind === 'rows' ? 'Rows' : 'Cards'}
        className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700"
      >
        <div className="sticky top-0 grid grid-cols-[1.5rem_repeat(3,minmax(0,1fr))] gap-2 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          <span />
          {shown.map((f, i) => (
            <span key={`${f}-${i}`} className="truncate">
              {f}
            </span>
          ))}
        </div>
        {filteredRecords.length === 0 ? (
          <p className="px-3 py-3 text-sm text-slate-500 dark:text-slate-400">Nothing matches.</p>
        ) : (
          filteredRecords.map((r) => {
            const on = r.id === shownPick;
            return (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPicked(r.id)}
                className={`grid w-full grid-cols-[1.5rem_repeat(3,minmax(0,1fr))] items-center gap-2 border-t border-slate-100 px-2.5 py-2 text-left text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-300 dark:border-slate-800 ${on ? 'bg-brand-50 dark:bg-brand-500/15' : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'}`}
              >
                <span
                  aria-hidden
                  className={`flex h-4 w-4 items-center justify-center rounded-full border ${on ? 'border-brand-600 dark:border-brand-400' : 'border-slate-300 dark:border-slate-600'}`}
                >
                  {on ? (
                    <span className="h-2 w-2 rounded-full bg-brand-600 dark:bg-brand-400" />
                  ) : null}
                </span>
                {shown.map((_, i) => (
                  <span
                    key={i}
                    className={`truncate ${i === 0 ? 'font-medium text-slate-800 dark:text-slate-100' : 'text-slate-600 dark:text-slate-300'}`}
                  >
                    {r.values[i] ?? ''}
                  </span>
                ))}
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  const keyPicker =
    records && mode === 'many' && matches ? (
      <div className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
          <span className="font-medium">Key</span>
          <select
            value={column ?? ''}
            onChange={(e) => setKeyColumn(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-800 focus:border-brand-400 focus:ring-2 focus:ring-brand-100 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-500/20"
          >
            {records.fields.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <p
          data-key-note=""
          className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300"
        >
          Each shape on this tab whose words match a {column} follows that row.{' '}
          {matches.rowsMatched} of {matches.rows} rows match
          {matches.unmatched > 0
            ? `, and ${matches.unmatched} ${matches.unmatched === 1 ? 'shape has' : 'shapes have'} no row.`
            : '.'}
        </p>
      </div>
    ) : null;

  const shapeNoun = elementKindLabel(element);
  const cta =
    mode === 'many'
      ? `Link ${matches?.shapes.length ?? 0} ${matches?.shapes.length === 1 ? 'Shape' : 'Shapes'}`
      : shownSource?.kind === 'cards'
        ? 'Link Card'
        : 'Link Row';

  return (
    <Dialog open onClose={onClose} titleId={titleId} size="xl" phoneSheet className="max-h-[90vh]">
      <HeroDialogHeader
        art={linkSheetHeroArt}
        titleId={titleId}
        title="Link to Data"
        subtitle={
          mode === 'one'
            ? `Make this ${shapeNoun} follow a row or card in a plan.`
            : 'Make every shape on this tab follow its own row.'
        }
        help={<HelpArticleLink article="dataLinks" variant="header" />}
        onClose={onClose}
        underHandle
      />
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-x-5 gap-y-4 overflow-y-auto px-6 py-4 sm:grid-cols-2">
        <section className="flex min-w-0 flex-col gap-2 sm:col-span-2">
          <SegmentedToggle
            value={mode}
            onChange={(m) => {
              setMode(m);
              setPicked(null);
            }}
            options={[
              {
                value: 'one',
                label: 'One Row or Card',
                description: 'This shape follows one record.',
              },
              {
                value: 'many',
                label: 'Many Shapes by Key',
                description: 'Every shape follows the row its words name.',
              },
            ]}
            label="Link"
            className="self-start"
          />
        </section>
        <section className="flex min-w-0 flex-col gap-2">
          <h3 className={FIELD_LABEL}>Plan</h3>
          <div className="flex">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search your plans"
              ariaLabel="Search your plans"
              clearAriaLabel="Clear the search"
              clearDescription="Clear the plan search."
              size="row"
            />
          </div>
          <div className="max-h-48 min-h-24 overflow-y-auto">{planList}</div>
        </section>
        <section className="flex min-w-0 flex-col gap-2">
          <h3 className={FIELD_LABEL}>{mode === 'many' ? 'Sheet' : 'Sheet or Board'}</h3>
          <div className="max-h-56 min-h-24 overflow-y-auto">{sourceList}</div>
        </section>
        <section className="flex min-w-0 flex-col gap-2 sm:col-span-2" aria-live="polite">
          {mode === 'one' ? recordList : read?.state === 'ready' ? keyPicker : recordList}
        </section>
      </div>
      <DialogFooter>
        <p className="mr-auto hidden text-xs text-slate-500 sm:block dark:text-slate-400">
          Next: pick how it looks
        </p>
        <Button variant="secondary" onClick={onClose} className="shrink-0">
          Cancel
        </Button>
        <Button
          onClick={canLinkOne || canLinkMany ? link : undefined}
          disabled={!(canLinkOne || canLinkMany)}
          className="shrink-0 whitespace-nowrap"
        >
          {cta}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function ListSkeleton({ rows = 4 }: { rows?: number }) {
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
