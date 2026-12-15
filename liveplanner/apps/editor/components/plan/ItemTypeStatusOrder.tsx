'use client';

// The type editor's Order (docs/specs/026-plan/item-types.md "Editing a type"): the states a type uses, in the order
// every status menu for its cards lists them. A row moves by dragging its grip (a mouse, a pen or a finger; the row
// follows the pointer and the rows it passes slide aside, Escape puts it back) or by Alt+Up and Alt+Down on the
// grip; its cross turns the state off. Numbered, so the order reads at a glance. A state a board names is renamed in
// its row, by its id, and each row opens the state's Entry Rules (docs/specs/026-plan/card-conditions.md).
import { useState } from 'react';
import {
  STATE_ENTRY_CONDITIONS_MAX,
  type FieldCondition,
  type ItemTypeDef,
} from '@liveplanner/items';
import { CloseIcon, PlusIcon, lucideGlyph } from '@liveplanner/ui';
import { lucideLock } from '@liveworkspace/icons/lucide';
import { HANDLE_TOUCH, useHandleReorder } from '@/components/primitives/useHandleReorder';
import { track } from '@/lib/telemetry';
import { GripIcon } from './ItemTypeFieldMenu';
import { DASHED_ADD_BUTTON, ICON_BUTTON } from './ItemTypeFieldForms';
import { FieldConditionRow, firstCondition, type ConditionChoices } from './FieldConditionRow';

const LockGlyph = lucideGlyph(lucideLock, 12);

// Renaming states and their Entry Rules, as the type editor drafts them.
export type StateRules = {
  // The type as drafted: the fields a rule can test.
  type: Pick<ItemTypeDef, 'fields' | 'custom' | 'fieldLabels'>;
  entry: Readonly<Record<string, readonly FieldCondition[]>>;
  onEntry: (status: string, rules: FieldCondition[]) => void;
  choices: ConditionChoices;
  // The states a board names: only those are renamed here (a column holds the name).
  renamable: ReadonlySet<string>;
  onRename: (status: string, name: string) => void;
  // A state whose drafted name another has: its row says so.
  clashes?: ReadonlySet<string> | undefined;
  // The id of the line saying why a clash stops Save, which a clashing name box is described by.
  describedBy?: string | undefined;
  // An inherited type takes its base's rules: read only.
  readOnly?: boolean | undefined;
};

type Status = { status: string; name: string };

// `list` with `id` moved to `to` (its index once moved).
export function movedTo(list: readonly string[], id: string, to: number): string[] {
  const next = list.filter((x) => x !== id);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, id);
  return next;
}

export function ItemTypeStatusOrder({
  shown,
  used,
  colours,
  onChange,
  rules,
}: {
  // The states to list, in the type's order: the ones it uses that something names.
  shown: readonly Status[];
  // The type's whole list (kept ids nothing names included), which a move or a turn-off rewrites.
  used: readonly string[];
  // A state's colour on the boards, where one gives it one.
  colours?: ReadonlyMap<string, string>;
  onChange: (used: string[]) => void;
  rules?: StateRules | undefined;
}) {
  // The states whose Entry Rules are open.
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (id: string) =>
    setOpen((was) => {
      const next = new Set(was);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const ids = shown.map((s) => s.status);
  // A move among the listed states keeps any unlisted id where it was, relative to the rest.
  const place = (id: string, to: number) => {
    const target = ids.filter((x) => x !== id)[to];
    const without = used.filter((x) => x !== id);
    const at = target === undefined ? without.length : without.indexOf(target);
    onChange(movedTo(used, id, target === undefined ? used.length : at));
  };
  const drag = useHandleReorder(ids, place);
  return (
    <ol aria-label="State order" className="flex flex-col gap-1">
      {shown.map((s, i) => {
        const handle = drag.handleProps(s.status);
        const colour = colours?.get(s.status);
        return (
          <li
            key={s.status}
            data-reorder-id={s.status}
            style={drag.rowStyle(s.status)}
            className={`flex flex-col rounded-lg border px-1.5 py-1 odd:bg-white even:bg-slate-50 dark:odd:bg-slate-900 dark:even:bg-slate-800 ${
              drag.draggingId === s.status
                ? 'border-brand-400 shadow-md dark:border-brand-500'
                : 'border-slate-200 shadow-sm dark:border-slate-700'
            }`}
          >
            <div className="flex min-h-7 items-center gap-1.5">
              <button
                type="button"
                aria-label={`Move ${s.name}`}
                disabled={shown.length < 2}
                {...handle}
                onKeyDown={(e) => {
                  if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
                  const to = i + (e.key === 'ArrowUp' ? -1 : 1);
                  if (to < 0 || to >= shown.length) return;
                  e.preventDefault();
                  place(s.status, to);
                }}
                className={`flex h-7 w-5 shrink-0 cursor-grab items-center justify-center rounded text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 active:cursor-grabbing disabled:cursor-default disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-300 ${HANDLE_TOUCH}`}
              >
                <GripIcon />
              </button>
              <span
                aria-hidden
                className="w-5 shrink-0 text-right text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400"
              >
                {i + 1}
              </span>
              <span
                aria-hidden
                className="h-2.5 w-2.5 shrink-0 rounded-full border-[1.5px] border-current text-slate-400"
                style={colour ? { backgroundColor: colour, borderColor: colour } : undefined}
              />
              {rules && !rules.readOnly && rules.renamable.has(s.status) ? (
                <input
                  aria-label={`State ${i + 1} name`}
                  aria-invalid={rules.clashes?.has(s.status) || undefined}
                  aria-describedby={rules.clashes?.has(s.status) ? rules.describedBy : undefined}
                  className={`min-w-0 flex-1 truncate rounded-md border bg-white px-1.5 py-0.5 text-[13px] font-medium text-slate-800 focus:outline-none dark:bg-slate-900 dark:text-slate-100 ${
                    // A field at rest, as the editor's other boxes are; a clash stays red while it is typed.
                    rules.clashes?.has(s.status)
                      ? 'border-rose-400 focus:border-rose-500 dark:border-rose-500 dark:focus:border-rose-400'
                      : 'border-slate-200 hover:border-slate-300 focus:border-brand-500 dark:border-slate-700 dark:hover:border-slate-600'
                  }`}
                  value={s.name}
                  maxLength={40}
                  onChange={(e) => rules.onRename(s.status, e.target.value)}
                />
              ) : (
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-800 dark:text-slate-100">
                  {s.name}
                </span>
              )}
              {rules ? (
                <EntryRulesToggle
                  name={s.name}
                  count={rules.entry[s.status]?.length ?? 0}
                  open={open.has(s.status)}
                  onToggle={() => toggle(s.status)}
                />
              ) : null}
              <button
                type="button"
                aria-label={`Turn Off ${s.name}`}
                className={`${ICON_BUTTON} cursor-pointer`}
                onClick={() => onChange(used.filter((x) => x !== s.status))}
              >
                <CloseIcon size={10} />
              </button>
            </div>
            {rules && open.has(s.status) ? (
              <EntryRules status={s.status} name={s.name} rules={rules} />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

// A state's Entry Rules button: how many it has, opening them below the row.
function EntryRulesToggle({
  name,
  count,
  open,
  onToggle,
}: {
  name: string;
  count: number;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={`Entry Rules for ${name}${count ? `, ${count} ${count === 1 ? 'rule' : 'rules'}` : ', none'}`}
      onClick={onToggle}
      className={`flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
        count
          ? 'bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25'
          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
      }`}
    >
      <LockGlyph />
      <span aria-hidden>{count ? `${count} ${count === 1 ? 'Rule' : 'Rules'}` : 'Rules'}</span>
    </button>
  );
}

// A state's Entry Rules, open: each rule, Add Rule up to the cap, and what they do.
function EntryRules({ status, name, rules }: { status: string; name: string; rules: StateRules }) {
  const list = rules.entry[status] ?? [];
  const first = firstCondition(rules.type, rules.choices);
  const set = (next: FieldCondition[]) => {
    track('Plan', 'Changed', 'StateEntryRule');
    rules.onEntry(status, next);
  };
  return (
    <div className="mt-1 flex flex-col gap-2 border-t border-slate-200 px-1 pb-1 pt-2 dark:border-slate-700">
      <p className="text-[12px] text-slate-600 dark:text-slate-300">
        {list.length
          ? `A card moves into ${name} only once it meets every rule. Cards already there stay.`
          : `No rules: any card of this type can move into ${name}.`}
      </p>
      {list.map((c, i) => (
        <FieldConditionRow
          key={i}
          type={rules.type}
          value={c}
          label={`Rule ${i + 1} for ${name}`}
          choices={rules.choices}
          readOnly={rules.readOnly}
          onChange={(next) =>
            rules.onEntry(
              status,
              list.map((x, j) => (j === i ? next : x)),
            )
          }
          onRemove={() => set(list.filter((_, j) => j !== i))}
        />
      ))}
      {rules.readOnly ? null : (
        <button
          type="button"
          disabled={!first || list.length >= STATE_ENTRY_CONDITIONS_MAX}
          className={DASHED_ADD_BUTTON}
          onClick={() => first && set([...list, first])}
        >
          <PlusIcon size={13} />
          Add Rule
        </button>
      )}
      {list.length >= STATE_ENTRY_CONDITIONS_MAX ? (
        <p role="note" className="text-[12px] text-slate-500 dark:text-slate-400">
          A state has up to {STATE_ENTRY_CONDITIONS_MAX} rules.
        </p>
      ) : !first ? (
        <p role="note" className="text-[12px] text-slate-500 dark:text-slate-400">
          Add a field a rule can test first, such as a Checkbox.
        </p>
      ) : null}
    </div>
  );
}
