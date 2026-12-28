'use client';

// Add from Photo's checklist (docs/specs/026-plan/card-from-photo.md "The checklist"): a row per value the card will
// take. A suggestion has a tick (a checkbox named "Use the suggested …") and a faint violet wash; unticked, its value
// stays in view, struck through, and is not used. A press on a value changes it in place, with the editor its kind
// uses; a changed value is the person's (no tick, no wash). An empty row reads "Not in the photo". The title is always
// a text box: Enter in it adds the card.
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { CheckIcon, DateInput, isComposingKey } from '@liveplanner/ui';
import type { ItemTypeDef } from '@liveplanner/items';
import { personValue, type ReviewRow } from './card-photo-review';

export const NOT_IN_PHOTO = 'Not in the photo';
const NOT_VALID = 'That isn’t a value this field takes.';

const TEXT_KINDS = new Set(['text', 'link', 'email', 'phone', 'number', 'currency', 'percent']);

export function PhotoChecklist({
  rows,
  type,
  phone,
  titleRef,
  onToggle,
  onChange,
  onWrong,
  onEnter,
}: {
  rows: readonly ReviewRow[];
  type: ItemTypeDef;
  phone: boolean;
  titleRef?: React.Ref<HTMLInputElement>;
  onToggle: (key: string) => void;
  onChange: (key: string, value: unknown) => void;
  // What was typed isn't a value the field takes (`wrong`), or that no longer stands.
  onWrong: (key: string, wrong: boolean) => void;
  // Enter in the title (Shift+Enter: Add and Open).
  onEnter: (open: boolean) => void;
}) {
  return (
    <div data-card-photo-checklist="" className="flex flex-col">
      {rows.map((r) => (
        <ChecklistRow
          key={r.key}
          row={r}
          type={type}
          phone={phone}
          {...(r.key === 'title' && titleRef ? { titleRef } : {})}
          onToggle={() => onToggle(r.key)}
          onChange={(v) => onChange(r.key, v)}
          onWrong={(wrong) => onWrong(r.key, wrong)}
          onEnter={onEnter}
        />
      ))}
    </div>
  );
}

function ChecklistRow({
  row: r,
  type,
  phone,
  titleRef,
  onToggle,
  onChange,
  onWrong,
  onEnter,
}: {
  row: ReviewRow;
  type: ItemTypeDef;
  phone: boolean;
  titleRef?: React.Ref<HTMLInputElement>;
  onToggle: () => void;
  onChange: (value: unknown) => void;
  onWrong: (wrong: boolean) => void;
  onEnter: (open: boolean) => void;
}) {
  const labelId = useId();
  const unused = r.suggested && !r.used;
  const name = unused && phone ? `${r.name} · not used` : r.name;
  return (
    <div
      data-card-photo-row={r.key}
      className={`border-b border-slate-100 py-2 last:border-b-0 dark:border-slate-800 ${
        phone
          ? 'grid grid-cols-[44px_minmax(0,1fr)] items-start gap-x-1'
          : 'grid grid-cols-[24px_96px_minmax(0,1fr)] items-center gap-x-2.5'
      }`}
    >
      {r.suggested ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={r.used}
          aria-label={`Use the suggested ${r.name}`}
          // touch-target: a 44 px box to tap around the 18 px tick (touch-targets.md).
          className={`touch-target relative flex size-[18px] items-center justify-center rounded-[5px] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 ${
            phone ? 'mt-3 justify-self-center' : ''
          } ${
            r.used
              ? 'bg-brand-700 text-white dark:bg-brand-600'
              : 'border-[1.5px] border-slate-300 bg-transparent dark:border-slate-600'
          }`}
          onClick={onToggle}
        >
          {r.used ? <CheckIcon size={12} /> : null}
        </button>
      ) : (
        <span aria-hidden />
      )}
      <div className={phone ? 'flex min-w-0 flex-col gap-0.5' : 'contents'}>
        <span id={labelId} className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
          {name}
        </span>
        <RowValue
          row={r}
          type={type}
          labelId={labelId}
          unused={unused}
          {...(titleRef ? { titleRef } : {})}
          onChange={onChange}
          onWrong={onWrong}
          onEnter={onEnter}
        />
      </div>
    </div>
  );
}

// The value's own box: a suggestion's wash, struck through when unticked.
const valueClass = (r: ReviewRow, unused: boolean) =>
  `min-w-0 rounded-md px-1.5 py-1 text-left text-[14px] ${
    unused
      ? 'text-slate-500 line-through dark:text-slate-400'
      : r.suggested
        ? 'bg-brand-50 text-slate-900 dark:bg-brand-500/15 dark:text-slate-50'
        : r.value === undefined
          ? 'text-slate-500 dark:text-slate-400'
          : 'text-slate-900 dark:text-slate-50'
  }`;

function RowValue({
  row: r,
  type,
  labelId,
  unused,
  titleRef,
  onChange,
  onWrong,
  onEnter,
}: {
  row: ReviewRow;
  type: ItemTypeDef;
  labelId: string;
  unused: boolean;
  titleRef?: React.Ref<HTMLInputElement>;
  onChange: (value: unknown) => void;
  onWrong: (wrong: boolean) => void;
  onEnter: (open: boolean) => void;
}) {
  const [editing, setEditing] = useState(false);
  const said = r.wrong ? NOT_VALID : null;

  if (r.kind === 'title')
    return (
      <input
        ref={titleRef}
        aria-labelledby={labelId}
        placeholder="Card title"
        value={typeof r.value === 'string' ? r.value : ''}
        className={`${valueClass(r, unused)} w-full border border-transparent font-semibold outline-none placeholder:font-normal placeholder:text-slate-400 hover:border-slate-200 focus:border-brand-500 dark:hover:border-slate-700`}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // Ctrl or ⌘ Enter is the dialog's (it adds from anywhere in the review): taking it here too added twice.
          if (e.key === 'Enter' && !isComposingKey(e) && !e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            onEnter(e.shiftKey);
          }
        }}
      />
    );

  if (r.kind === 'checkbox')
    return (
      <button
        type="button"
        aria-labelledby={labelId}
        aria-pressed={r.value === true}
        className={`${valueClass(r, unused)} w-fit hover:ring-1 hover:ring-slate-300 dark:hover:ring-slate-600`}
        onClick={() => onChange(r.value === true ? false : true)}
      >
        {r.value === undefined ? `${NOT_IN_PHOTO} · Choose…` : r.value === true ? 'Yes' : 'No'}
      </button>
    );

  if (!editing)
    return (
      <button
        type="button"
        aria-labelledby={labelId}
        aria-describedby={said ? `${labelId}-said` : undefined}
        className={`${valueClass(r, unused)} w-full hover:ring-1 hover:ring-slate-300 dark:hover:ring-slate-600`}
        onClick={() => setEditing(true)}
      >
        {r.value === undefined ? (
          <span>
            {NOT_IN_PHOTO}
            {r.options ? ' · Choose…' : ''}
          </span>
        ) : (
          shown(r)
        )}
        {said ? (
          <span
            id={`${labelId}-said`}
            className="block text-[12px] text-rose-700 dark:text-rose-300"
          >
            {said}
          </span>
        ) : null}
      </button>
    );

  const done = (raw: unknown) => {
    setEditing(false);
    const read = personValue(type, r, raw);
    if (!read) {
      onWrong(true);
      return;
    }
    onChange(read.value);
  };
  const keys = (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    if (isComposingKey(e)) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      setEditing(false);
      // The value it had stands.
      if (r.wrong) onWrong(false);
    }
  };
  const box =
    'w-full rounded-md border border-brand-500 bg-white px-1.5 py-1 text-[14px] text-slate-900 outline-none dark:bg-slate-950 dark:text-slate-50';

  if (r.kind === 'description' || r.kind === 'longtext')
    return (
      <textarea
        autoFocus
        aria-labelledby={labelId}
        rows={4}
        defaultValue={typeof r.value === 'string' ? r.value : ''}
        className={`${box} resize-y`}
        onBlur={(e) => done(e.target.value)}
        onKeyDown={keys}
      />
    );
  if (r.kind === 'choice')
    return (
      <select
        autoFocus
        aria-labelledby={labelId}
        defaultValue={typeof r.value === 'string' ? r.value : ''}
        className={box}
        onChange={(e) => done(e.target.value)}
        onBlur={() => setEditing(false)}
        onKeyDown={keys}
      >
        <option value="">None</option>
        {(r.options ?? []).map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  if (r.kind === 'multichoice')
    return (
      <MultiPick
        labelId={labelId}
        options={r.options ?? []}
        value={Array.isArray(r.value) ? (r.value as string[]) : []}
        onDone={done}
      />
    );
  // A date saves only once it is whole, with a Clear beside it (docs/specs/004-interface-design/date-fields.md).
  if (r.kind === 'date')
    return (
      <div
        // A press on Clear leaves focus in the box, which would otherwise close before the click landed.
        onMouseDown={(e) => {
          if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setEditing(false);
        }}
      >
        <DateInput
          unstyled
          autoFocus
          aria-labelledby={labelId}
          clearLabel={`Clear ${r.name}`}
          value={typeof r.value === 'string' ? r.value : undefined}
          className={box}
          onCommit={(day) => {
            onChange(day);
          }}
          onKeyDown={keys}
        />
      </div>
    );
  const listed = r.kind === 'labels';
  return (
    <input
      autoFocus
      aria-labelledby={labelId}
      type="text"
      inputMode={
        r.kind === 'number' || r.kind === 'currency' || r.kind === 'percent' ? 'decimal' : undefined
      }
      defaultValue={
        r.value === undefined ? '' : Array.isArray(r.value) ? r.value.join(', ') : textOf(r.value)
      }
      placeholder={listed ? 'Comma between labels' : undefined}
      className={box}
      onBlur={(e) => done(listed ? splitLabels(e.target.value) : e.target.value)}
      onKeyDown={(e) => {
        keys(e);
        if (isComposingKey(e)) return;
        if (e.key === 'Enter' && (TEXT_KINDS.has(r.kind) || listed)) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
    />
  );
}

// A stored value as words: a string, a number or a yes or no; anything else, none.
const textOf = (v: unknown): string =>
  typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? String(v) : '';

const splitLabels = (text: string): string[] =>
  text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

function MultiPick({
  labelId,
  options,
  value,
  onDone,
}: {
  labelId: string;
  options: readonly string[];
  value: readonly string[];
  onDone: (v: string[]) => void;
}) {
  const [picked, setPicked] = useState<string[]>([...value]);
  return (
    <fieldset
      aria-labelledby={labelId}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-brand-500 px-2 py-1"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) onDone(picked);
      }}
    >
      {options.map((o, i) => (
        <label
          key={o}
          className="flex items-center gap-1.5 text-[13px] text-slate-800 dark:text-slate-100"
        >
          <input
            type="checkbox"
            autoFocus={i === 0}
            checked={picked.includes(o)}
            onChange={(e) =>
              setPicked((p) => (e.target.checked ? [...p, o] : p.filter((x) => x !== o)))
            }
          />
          {o}
        </label>
      ))}
    </fieldset>
  );
}

// A value as the row shows it: labels as chips, a list joined, a monospaced short text the photo printed.
function shown(r: ReviewRow): ReactNode {
  const v = r.value;
  if (r.kind === 'labels' && Array.isArray(v))
    return (
      <span className="flex flex-wrap gap-1.5">
        {v.map((l) => (
          <span
            key={String(l)}
            className="rounded-full bg-slate-900/[0.07] px-2 py-px text-[12px] font-medium dark:bg-white/10"
          >
            <span className="text-optical-line">{String(l)}</span>
          </span>
        ))}
      </span>
    );
  if (Array.isArray(v)) return v.map(String).join(', ');
  if (r.kind === 'description' || r.kind === 'longtext')
    return <span className="whitespace-pre-line text-[13px]">{String(v)}</span>;
  return String(v);
}
