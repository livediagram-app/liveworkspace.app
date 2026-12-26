'use client';

// Describe a Document's Outline step (docs/specs/007-editor/describe-a-document.md "Outline"): the document's title,
// then one numbered row a page, its title and its key points (one a line), all edited in place, each row with
// Regenerate, Move Up, Move Down and Remove, and Add after the last; the Look for a tab made from the start. Pure: the
// outline comes in and every change goes out; the dialog owns it.
import { useId, type ReactNode } from 'react';
import {
  DOCUMENT_DRAFT_POINT_MAX,
  DOCUMENT_DRAFT_POINTS_MAX,
  DOCUMENT_DRAFT_ROWS_MAX,
  DOCUMENT_DRAFT_TITLE_MAX,
  type DocumentDraftKind,
  type DraftOutline,
  type DraftOutlineRow,
} from '@livedocuments/api-schema';
import { cutText, STYLE_RECIPES } from '@livedocuments/document';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  Button,
  PlusIcon,
  Select,
  SparkleIcon,
  TextArea,
  TextInput,
  Tooltip,
  TrashIcon,
} from '@livedocuments/ui';
import { DESCRIBE_DOCUMENT_WORDS } from './describe-document-words';

// A select beside a text field (Length and Tone by Audience, the Look by the Title) stands as tall as the field, so their
// labels and edges line up: 38 px, and 41 px on a phone, where every field's type is 16 px (globals.css).
export const FIELD_SELECT = 'h-[38px] text-[13px] max-sm:h-[41px]';

const ACTION =
  'flex size-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-brand-600 disabled:pointer-events-none disabled:opacity-35 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100';

/** A recipe's name, from its id: "product-pitch" is "Product Pitch". */
export const recipeName = (id: string) =>
  id
    .split('-')
    .map((w) => `${w[0]!.toUpperCase()}${w.slice(1)}`)
    .join(' ');

/** The points as the box shows them, one a line, and back: blank lines dropped, each cut to its cap. */
export const pointsText = (points: readonly string[]) => points.join('\n');
export const pointsOf = (text: string) =>
  text
    .split('\n')
    .map((p) => cutText(p.trim(), DOCUMENT_DRAFT_POINT_MAX))
    .filter(Boolean)
    .slice(0, DOCUMENT_DRAFT_POINTS_MAX);

function RowAction({
  label,
  disabled,
  busy,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  busy?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        aria-busy={busy || undefined}
        disabled={disabled}
        onClick={onClick}
        className={`${ACTION}${busy ? ' animate-pulse text-brand-700 dark:text-brand-300' : ''}`}
      >
        {children}
      </button>
    </Tooltip>
  );
}

function OutlineRow({
  kind,
  row,
  index,
  count,
  regenerating,
  locked,
  onChange,
  onRegenerate,
  onMove,
  onRemove,
}: {
  kind: DocumentDraftKind;
  row: DraftOutlineRow;
  index: number;
  count: number;
  regenerating: boolean;
  locked: boolean;
  onChange: (row: DraftOutlineRow) => void;
  onRegenerate: () => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const noun = DESCRIBE_DOCUMENT_WORDS[kind].row;
  const name = `${noun[0]!.toUpperCase()}${noun.slice(1)} ${index + 1}`;
  return (
    <li
      data-outline-row={index}
      className="flex gap-3 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"
    >
      <span
        aria-hidden
        className="mt-1.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-semibold tabular-nums text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"
      >
        <span className="text-optical-centre">{index + 1}</span>
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <TextInput
          aria-label={`${name} title`}
          value={row.title}
          maxLength={DOCUMENT_DRAFT_TITLE_MAX}
          readOnly={locked || regenerating}
          placeholder={`${noun[0]!.toUpperCase()}${noun.slice(1)} title`}
          onChange={(e) => onChange({ ...row, title: e.target.value })}
          className="font-medium"
        />
        <TextArea
          aria-label={`${name} key points, one a line`}
          rows={Math.min(DOCUMENT_DRAFT_POINTS_MAX, Math.max(2, row.points.length))}
          value={pointsText(row.points)}
          readOnly={locked || regenerating}
          placeholder="Key points, one a line"
          onChange={(e) =>
            onChange({
              ...row,
              points: e.target.value.split('\n').slice(0, DOCUMENT_DRAFT_POINTS_MAX),
            })
          }
          onBlur={(e) => onChange({ ...row, points: pointsOf(e.target.value) })}
          className="resize-none text-[13px]"
        />
      </div>
      <div className="flex shrink-0 flex-col gap-0.5" role="group" aria-label={`${name} actions`}>
        <RowAction
          label={`Regenerate ${name}`}
          disabled={locked || regenerating}
          busy={regenerating}
          onClick={onRegenerate}
        >
          <SparkleIcon size={14} aria-hidden />
        </RowAction>
        <RowAction
          label={`Move ${name} Up`}
          disabled={locked || index === 0}
          onClick={() => onMove(-1)}
        >
          <ArrowUpIcon />
        </RowAction>
        <RowAction
          label={`Move ${name} Down`}
          disabled={locked || index === count - 1}
          onClick={() => onMove(1)}
        >
          <ArrowDownIcon />
        </RowAction>
        <RowAction label={`Remove ${name}`} disabled={locked || count === 1} onClick={onRemove}>
          <TrashIcon size={14} />
        </RowAction>
      </div>
    </li>
  );
}

export function DescribeOutline({
  kind,
  outline,
  onOutline,
  regenerating,
  onRegenerate,
  locked,
  showLook,
  said,
  source,
}: {
  kind: DocumentDraftKind;
  outline: DraftOutline;
  onOutline: (outline: DraftOutline) => void;
  // The row Regenerate is writing again, or null.
  regenerating: number | null;
  onRegenerate: (index: number) => void;
  // While a row is written again or the build runs: nothing changes.
  locked: boolean;
  // A tab made from the start takes the Look (decks and infographics).
  showLook: boolean;
  // Why the last step stopped, under the rows.
  said: ReactNode;
  // What it costs, in the source line's words.
  source: ReactNode;
}) {
  const titleId = useId();
  const rows = outline.rows;
  const setRows = (next: DraftOutlineRow[]) => onOutline({ ...outline, rows: next });
  const move = (i: number, by: -1 | 1) => {
    const next = [...rows];
    [next[i], next[i + by]] = [next[i + by]!, next[i]!];
    setRows(next);
  };
  return (
    <div data-describe-outline="" className="flex flex-col gap-3 px-6 py-5 max-sm:px-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1">
          <span id={titleId} className="text-[12px] font-medium text-slate-600 dark:text-slate-300">
            Title
          </span>
          <TextInput
            aria-labelledby={titleId}
            value={outline.title}
            maxLength={DOCUMENT_DRAFT_TITLE_MAX}
            readOnly={locked}
            onChange={(e) => onOutline({ ...outline, title: e.target.value })}
            className="font-semibold"
          />
        </label>
        {showLook ? (
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-slate-600 dark:text-slate-300">Look</span>
            <Select
              value={outline.style}
              disabled={locked}
              onChange={(e) => onOutline({ ...outline, style: e.target.value })}
              selectClassName={`min-w-[10rem] ${FIELD_SELECT}`}
            >
              {STYLE_RECIPES.map((r) => (
                <option key={r.id} value={r.id}>
                  {recipeName(r.id)}
                </option>
              ))}
            </Select>
          </label>
        ) : null}
      </div>
      <ol aria-label="Outline" className="flex flex-col gap-2">
        {rows.map((row, i) => (
          <OutlineRow
            // A row's place is its identity while the outline is edited: rows are moved, not re-keyed.
            key={i}
            kind={kind}
            row={row}
            index={i}
            count={rows.length}
            regenerating={regenerating === i}
            locked={locked}
            onChange={(next) => setRows(rows.map((r, j) => (j === i ? next : r)))}
            onRegenerate={() => onRegenerate(i)}
            onMove={(by) => move(i, by)}
            onRemove={() => setRows(rows.filter((_, j) => j !== i))}
          />
        ))}
      </ol>
      <div>
        <Button
          variant="secondary"
          size="xs"
          disabled={locked || rows.length >= DOCUMENT_DRAFT_ROWS_MAX}
          onClick={() => setRows([...rows, { title: '', points: [] }])}
        >
          <PlusIcon aria-hidden />
          {`Add ${DESCRIBE_DOCUMENT_WORDS[kind].row[0]!.toUpperCase()}${DESCRIBE_DOCUMENT_WORDS[kind].row.slice(1)}`}
        </Button>
      </div>
      {said}
      {source}
    </div>
  );
}
