'use client';
// A Cards section's choices (docs/specs/050-connected-content/connected-content.md "Cards"): Show From (the plan's
// boards or one of its sheets), its Show, Which Cards or Which Rows, and Fields, each part of the Show with the card
// field or sheet column it shows. A choice whose field has gone reads Missing, with what the site does meanwhile.
import { useId, useState, type ReactNode } from 'react';
import { isComposingKey } from '@liveworkspace/ui';
import type { ConnectedState } from '@livesites/design/site';
import {
  resolveSlots,
  SLOT_LABEL,
  slotChoices,
  slotsOfShow,
  type SlotField,
} from '@liveworkspace/connected-content';
import {
  CARDS_COUNTS,
  CARDS_SORT_CHOICES,
  cardsFields,
  cardsPatch,
  cardsShows,
  isGrouped,
  type ConnectDraft,
} from './connect-draft';
import { cutWords } from './connected-words';
import { ChoiceSkeleton, Field, INPUT, SELECT, ShowToggle } from './option-parts';

const HEAD = 'text-xs font-semibold text-slate-900 dark:text-slate-100';
const CHECK =
  'flex cursor-pointer items-center gap-2 text-sm text-slate-800 pointer-coarse:min-h-10 dark:text-slate-100';
/** A select, edged in amber while its choice has gone (`aria-invalid`). */
const PICK = `${SELECT} pointer-coarse:min-h-10 aria-invalid:border-amber-500 dark:aria-invalid:border-amber-400`;

type Props = {
  draft: ConnectDraft;
  onChange: (patch: Partial<ConnectDraft>) => void;
  state?: ConnectedState | null | undefined;
};

export function CardsOptions({ draft, onChange, state }: Props) {
  if (!draft.cardsOutline) return <ChoiceSkeleton />;
  const set = (patch: Partial<ConnectDraft>) => onChange(cardsPatch(draft, patch));
  const read =
    state && typeof state === 'object' && 'kind' in state && state.kind === 'cards' ? state : null;
  const cut = read ? cutWords(read.cards.length, read.total, draft.cardsCount) : null;
  return (
    <div className="flex flex-col gap-4">
      <ShowFrom draft={draft} onChange={set} />
      <ShowToggle
        choices={cardsShows(draft)}
        value={draft.cardsShow}
        onChange={(cardsShow) => set({ cardsShow })}
      />
      <div className="flex flex-col gap-2.5">
        <span className={HEAD}>{draft.sheet ? 'Which Rows' : 'Which Cards'}</span>
        {draft.sheet ? (
          <RowChoices draft={draft} onChange={set} />
        ) : (
          <CardChoices draft={draft} onChange={set} />
        )}
        {cut ? (
          <p role="status" className="text-xs text-slate-600 dark:text-slate-300">
            {cut}
          </p>
        ) : null}
      </div>
      <FieldChoices draft={draft} onChange={set} />
    </div>
  );
}

/** Every Board, one board, or one sheet, in two groups. */
function ShowFrom({ draft, onChange }: Props) {
  const { boards, sheets } = draft.cardsOutline!;
  const value = draft.sheet ? `sheet:${draft.sheet}` : draft.board ? `board:${draft.board}` : '';
  const gone = draft.sheet
    ? !sheets.some((s) => s.id === draft.sheet)
    : !!draft.board && !boards.some((b) => b.id === draft.board);
  const pick = (v: string) => {
    if (v.startsWith('sheet:')) onChange({ sheet: v.slice(6) });
    else onChange({ board: v.slice(6), column: '' });
  };
  return (
    <Field label="Show From">
      <select
        className={PICK}
        aria-invalid={gone || undefined}
        value={value}
        onChange={(e) => pick(e.currentTarget.value)}
      >
        {gone ? <option value={value}>Missing</option> : null}
        <optgroup label="Cards">
          <option value="">Every Board</option>
          {boards.map((b) => (
            <option key={b.id} value={`board:${b.id}`}>
              {b.name}
            </option>
          ))}
        </optgroup>
        {sheets.length ? (
          <optgroup label="Sheets">
            {sheets.map((s) => (
              <option key={s.id} value={`sheet:${s.id}`}>
                {s.name}
              </option>
            ))}
          </optgroup>
        ) : null}
      </select>
    </Field>
  );
}

function HowMany({ draft, onChange }: Props) {
  return (
    <Field label="How Many">
      <select
        className={PICK}
        value={draft.cardsCount}
        onChange={(e) => onChange({ cardsCount: Number(e.currentTarget.value) })}
      >
        {/* A count an assistant wrote that the list doesn't offer. */}
        {CARDS_COUNTS.some((c) => c.id === draft.cardsCount) ? null : (
          <option value={draft.cardsCount}>{draft.cardsCount}</option>
        )}
        {CARDS_COUNTS.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function CardChoices({ draft, onChange }: Props) {
  const outline = draft.cardsOutline!;
  const board = outline.boards.find((b) => b.id === draft.board);
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Column">
          <select
            className={`${PICK} disabled:cursor-not-allowed disabled:opacity-50`}
            value={draft.column}
            disabled={!board}
            onChange={(e) => onChange({ column: e.currentTarget.value })}
          >
            <option value="">Every Column</option>
            {board?.columns.map((c) => (
              <option key={c.status} value={c.status}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        {outline.types.length > 1 ? (
          <Field label="Card Type">
            <select
              className={PICK}
              value={draft.cardType}
              onChange={(e) => onChange({ cardType: e.currentTarget.value })}
            >
              <option value="">Every Type</option>
              {outline.types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <Field label="Sort">
          <select
            className={PICK}
            value={draft.sort}
            onChange={(e) => onChange({ sort: e.currentTarget.value as ConnectDraft['sort'] })}
          >
            {CARDS_SORT_CHOICES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <HowMany draft={draft} onChange={onChange} />
      </div>
      <label className={CHECK}>
        <input
          type="checkbox"
          checked={draft.hideDone}
          onChange={(e) => onChange({ hideDone: e.currentTarget.checked })}
          className="size-4 accent-cyan-600"
        />
        Hide Done Cards
      </label>
    </>
  );
}

/** A setting that names one of the sheet's columns, or none; one that has gone reads Missing, with what that does. */
function ColumnSelect({
  label,
  none,
  value,
  columns,
  gone,
  onPick,
}: {
  label: string;
  none: string;
  value: string;
  columns: readonly SlotField[];
  gone: string;
  onPick: (id: string) => void;
}) {
  const missing = !!value && !columns.some((c) => c.id === value);
  return (
    <Field label={label} hint={missing ? gone : null}>
      <select
        className={PICK}
        aria-invalid={missing || undefined}
        value={value}
        onChange={(e) => onPick(e.currentTarget.value)}
      >
        {missing ? <option value={value}>Missing</option> : null}
        <option value="">{none}</option>
        {columns.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function RowChoices({ draft, onChange }: Props) {
  // A picture's or a link's address is nothing to group, match or sort by.
  const columns = cardsFields(draft).filter((c) => c.kind !== 'image' && c.kind !== 'link');
  // A column picked with nothing to match yet: no filter, so it is the panel's alone until there is.
  const [waiting, setWaiting] = useState('');
  const where = draft.where || waiting;
  const setWhere = (column: string) => {
    setWaiting(column);
    if (draft.is) onChange({ where: column, is: column ? draft.is : '' });
  };
  // What is typed, following the link when an undo or someone else changes it.
  const [text, setText] = useState(draft.is);
  const [seen, setSeen] = useState(draft.is);
  if (seen !== draft.is) {
    setSeen(draft.is);
    setText(draft.is);
  }
  const setIs = () => {
    const is = text.trim();
    if (is === draft.is) return;
    setWaiting(where);
    onChange({ where: is ? where : '', is });
  };
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        {isGrouped(draft.cardsShow) ? (
          <ColumnSelect
            label="Group By"
            none="None"
            value={draft.groupBy}
            columns={columns}
            gone="This column was deleted or hidden, so the rows aren't grouped."
            onPick={(groupBy) => onChange({ groupBy })}
          />
        ) : null}
        <HowMany draft={draft} onChange={onChange} />
      </div>
      <div className="grid grid-cols-2 items-start gap-2.5">
        <ColumnSelect
          label="Only Rows Where"
          none="Every Row"
          value={where}
          columns={columns}
          gone="This column was deleted or hidden, so no rows show. Choose another."
          onPick={setWhere}
        />
        {where ? (
          <Field label="Is" hint={draft.is ? null : 'Every row shows until you fill this in.'}>
            {/* Read when it is left or Enter is pressed: each change reads the sheet again. */}
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.currentTarget.value)}
              maxLength={100}
              placeholder="What the cell says"
              className={`${INPUT} pointer-coarse:min-h-10`}
              onBlur={setIs}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !isComposingKey(e)) setIs();
              }}
            />
          </Field>
        ) : null}
      </div>
      <ColumnSelect
        label="Sort"
        none="Sheet Order"
        value={draft.sortBy}
        columns={columns}
        gone="This column was deleted or hidden, so the rows are in the sheet's order."
        onPick={(sortBy) => onChange({ sortBy, ...(sortBy ? {} : { reverse: false }) })}
      />
      {draft.sortBy ? (
        <label className={CHECK}>
          <input
            type="checkbox"
            checked={draft.reverse}
            onChange={(e) => onChange({ reverse: e.currentTarget.checked })}
            className="size-4 accent-cyan-600"
          />
          Reverse Order
        </label>
      ) : null}
    </>
  );
}

const NONE = '';

/** One row to a part: its name, and the field that fills it. */
function FieldChoices({ draft, onChange }: Props) {
  const fields = cardsFields(draft);
  if (!fields.length)
    return draft.sheet && draft.cardsOutline!.sheets.some((s) => s.id === draft.sheet) ? (
      <p className="text-xs text-slate-600 dark:text-slate-300">
        This sheet has nothing to show yet. Its first row names the columns.
      </p>
    ) : null;
  const { slots, missing } = resolveSlots(fields, draft.slots, draft.cardsShow);
  return (
    <div className="flex flex-col gap-2.5">
      <span className={HEAD}>Fields</span>
      {slotsOfShow(draft.cardsShow).map((slot) => {
        const gone = missing.includes(slot);
        const value = gone ? draft.slots[slot]! : (slots[slot] ?? NONE);
        return (
          <PartRow key={slot} label={SLOT_LABEL[slot]} gone={gone}>
            {({ id, note }) => (
              <select
                className={PICK}
                aria-invalid={gone || undefined}
                value={value}
                id={id}
                aria-describedby={note}
                onChange={(e) =>
                  onChange({ slots: { ...draft.slots, [slot]: e.currentTarget.value } })
                }
              >
                {gone ? <option value={value}>Missing</option> : null}
                <option value={NONE}>None</option>
                {slotChoices(slot, fields).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            )}
          </PartRow>
        );
      })}
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Only the fields chosen here are published.
      </p>
    </div>
  );
}

function PartRow({
  label,
  gone,
  children,
}: {
  label: string;
  gone: boolean;
  children: (ids: { id: string; note: string | undefined }) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
      <label htmlFor={id} className="text-xs font-medium text-slate-600 dark:text-slate-300">
        {label}
      </label>
      {children({ id, note: gone ? `${id}-note` : undefined })}
      {gone ? (
        <p id={`${id}-note`} className="col-start-2 text-xs text-amber-700 dark:text-amber-300">
          This field was deleted or changed, so this part is empty. Choose another.
        </p>
      ) : null}
    </div>
  );
}
