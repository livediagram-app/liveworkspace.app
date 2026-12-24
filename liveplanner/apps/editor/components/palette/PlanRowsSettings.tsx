'use client';

// A Rows board's own settings (docs/specs/026-plan/board-layouts.md "Configure Board"): Sections (by column or by a
// field), Fields (the row fields in order) and Tick Circles (off, or the done column a tick moves a card to). Each a
// section of the board's settings, a Fine-Tune tile in Configure Board and a flyout row in the element menu.
import type { ShapeElement } from '@liveplanner/project';
import {
  ROW_FIELDS_MAX,
  boardAddTypes,
  doneColumnsOf,
  rowFieldLabel,
  rowFieldOptions,
  rowFieldsOf,
  tickColumnOf,
  type SwimlaneBy,
} from '@liveplanner/items';
import { ArrowDownIcon, ArrowUpIcon, CloseIcon, PlusIcon } from '@liveplanner/ui';
import { OptionRows } from '@/components/plan/OptionRows';
import { usePlan } from '@/components/plan/PlanContext';
import { InfoNote, MenuGroup, SwimlaneOptions } from './plan-menu-parts';
import { useBoard, withRows } from './use-board-setup';

// A field row's Move Up, Move Down and Remove: one square hit area each, 44 px under a finger.
const ROW_BUTTON =
  'flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-slate-500 outline-none transition-colors pointer-coarse:size-11 hover:bg-slate-100 hover:text-slate-800 focus-visible:ring-2 focus-visible:ring-brand-400 disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent motion-reduce:transition-none dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100';

export function PlanRowSectionsSettings({ element }: { element: ShapeElement }) {
  const board = useBoard(element);
  const plan = usePlan();
  if (!board) return null;
  const { setup, set } = board;
  const by: SwimlaneBy = setup.rows?.sectionBy ?? 'none';
  return (
    <MenuGroup title="Sections" hint="A section for each column, or for each value of a field.">
      <SwimlaneOptions
        label="Sections"
        noneLabel="Column"
        noStatus={!setup.allCards}
        by={by}
        field={setup.rows?.sectionField}
        types={plan?.types ? boardAddTypes(setup, plan.types) : []}
        allTypes={plan?.types ?? []}
        onPick={(next, field) =>
          set(
            withRows(setup, {
              sectionBy: next === 'none' ? undefined : next,
              sectionField: next === 'field' ? field : undefined,
            }),
            'RowSections',
          )
        }
      />
    </MenuGroup>
  );
}

export function PlanRowFieldsSettings({ element }: { element: ShapeElement }) {
  const board = useBoard(element);
  const plan = usePlan();
  if (!board || !plan) return null;
  const { setup, set } = board;
  const shown = boardAddTypes(setup, plan.types);
  const fields = rowFieldsOf(setup, shown);
  const put = (next: string[]) => set(withRows(setup, { fields: next }), 'RowFields');
  const move = (at: number, by: -1 | 1) => {
    const next = [...fields];
    [next[at], next[at + by]] = [next[at + by]!, next[at]!];
    put(next);
  };
  const others = rowFieldOptions(shown).filter((o) => !fields.includes(o.id));
  const full = fields.length >= ROW_FIELDS_MAX;
  return (
    <MenuGroup
      title="Fields"
      hint="The fields each row lines up, in order. On a phone a row shows the first three under its title."
    >
      {fields.length ? (
        <ul
          aria-label="Row fields"
          className="mx-3 my-1.5 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700"
        >
          {fields.map((f, at) => {
            const name = rowFieldLabel(f, plan.types);
            return (
              <li
                key={f}
                className="flex items-center gap-1 border-b border-slate-100 py-1 pl-3 pr-1 text-[13px] text-slate-700 last:border-b-0 dark:border-slate-800 dark:text-slate-200"
              >
                <span className="min-w-0 flex-1 truncate">{name}</span>
                <button
                  type="button"
                  aria-label={`Move Up, ${name}`}
                  disabled={at === 0}
                  className={ROW_BUTTON}
                  onClick={() => move(at, -1)}
                >
                  <ArrowUpIcon size={12} />
                </button>
                <button
                  type="button"
                  aria-label={`Move Down, ${name}`}
                  disabled={at === fields.length - 1}
                  className={ROW_BUTTON}
                  onClick={() => move(at, 1)}
                >
                  <ArrowDownIcon size={12} />
                </button>
                <button
                  type="button"
                  aria-label={`Remove, ${name}`}
                  className={ROW_BUTTON}
                  onClick={() => put(fields.filter((x) => x !== f))}
                >
                  <CloseIcon size={12} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <InfoNote>No fields: each row shows its title alone.</InfoNote>
      )}
      {others.length ? (
        <>
          <h4 className="px-3 pt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Add a Field
          </h4>
          {full ? <InfoNote>Up to {ROW_FIELDS_MAX} fields.</InfoNote> : null}
          <OptionRows
            kind="action"
            label="Add a Field"
            className="mx-3 my-1.5"
            rows={others.map((o) => ({
              id: o.id,
              label: o.label,
              icon: <PlusIcon size={14} />,
              ariaLabel: `Add ${o.label}`,
              disabled: full,
            }))}
            onPick={(id) => put([...fields, id])}
          />
        </>
      ) : null}
    </MenuGroup>
  );
}

export function PlanTickCirclesSettings({ element }: { element: ShapeElement }) {
  const board = useBoard(element);
  if (!board) return null;
  const { setup, set } = board;
  const done = doneColumnsOf(setup);
  if (done.length === 0 || setup.archive || setup.allCards)
    return (
      <MenuGroup title="Tick Circles">
        <InfoNote>Mark a column Counts as Done to tick cards off.</InfoNote>
      </MenuGroup>
    );
  const OFF = '\u0000off';
  return (
    <MenuGroup
      title="Tick Circles"
      hint="A tick moves the card to a done column; unticking puts it back where it came from."
    >
      <OptionRows
        kind="single"
        label="Tick Circles"
        className="mx-3 my-1.5"
        selected={setup.rows?.ticks === false ? OFF : (tickColumnOf(setup)?.id ?? null)}
        rows={[
          { id: OFF, label: 'Off' },
          ...done.map((c) => ({ id: c.id, label: `Move to ${c.name}` })),
        ]}
        onPick={(id) =>
          set(
            withRows(
              setup,
              id === OFF
                ? { ticks: false }
                : { ticks: undefined, tickColumnId: id === done[0]!.id ? undefined : id },
            ),
            'TickCircles',
          )
        }
      />
    </MenuGroup>
  );
}
