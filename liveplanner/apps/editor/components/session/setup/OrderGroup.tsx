'use client';

// The set-up's Order (docs/specs/026-plan/session-tabs.md "Making one"): Sort By and Then By, each its label, a field
// picker and a direction picker in a column of their own, so the rows line up at every width; Then By once Sort By
// names a field. None (Board Order) keeps the hand order.
import {
  BOARD_SORT_DIRS,
  boardSortFieldsOf,
  boardSortLabel,
  withBoardSortPick,
  type BoardSortLevel,
  type ItemTypeDef,
} from '@liveplanner/items';
import type { SessionSetup } from '@liveplanner/project';
import { Select } from '@liveworkspace/ui';
import { SETUP_LABEL, SetupGroup } from './SetupGroup';
import { withSort } from './setup-edits';

const NONE = '';
type SortField = ReturnType<typeof boardSortFieldsOf>[number];

export function OrderGroup({
  id,
  setup,
  picked,
  changed,
  onChange,
}: {
  id: string;
  setup: SessionSetup;
  // The picked card types: their fields are the choices.
  picked: readonly ItemTypeDef[];
  changed: boolean;
  onChange: (change: (s: SessionSetup) => SessionSetup) => void;
}) {
  const fields = boardSortFieldsOf(picked);
  const [first, second] = setup.sortBy ?? [];
  const sortPick = (level: 0 | 1, field: string) =>
    onChange((s) =>
      withSort(
        s,
        withBoardSortPick(s.sortBy, level, {
          field: field === NONE ? null : field,
          kind: fields.find((f) => f.id === field)?.kind,
        }),
      ),
    );
  const dirPick = (level: 0 | 1, dir: 'asc' | 'desc') =>
    onChange((s) => withSort(s, withBoardSortPick(s.sortBy, level, { dir })));
  return (
    <SetupGroup id={id} glyph="order" title="Order" changed={changed}>
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,9.5rem)] items-center gap-x-2.5 gap-y-2 max-sm:grid-cols-[minmax(0,1fr)_minmax(0,8.5rem)] max-sm:gap-y-1.5">
        <SortRow
          label="Sort By"
          level={first}
          fields={fields}
          onField={(f) => sortPick(0, f)}
          onDir={(d) => dirPick(0, d)}
        />
        {first ? (
          <SortRow
            label="Then By"
            level={second}
            fields={fields.filter((f) => f.id !== first.field)}
            onField={(f) => sortPick(1, f)}
            onDir={(d) => dirPick(1, d)}
          />
        ) : null}
      </div>
    </SetupGroup>
  );
}

function SortRow({
  label,
  level,
  fields,
  onField,
  onDir,
}: {
  label: string;
  level: BoardSortLevel | undefined;
  fields: readonly SortField[];
  onField: (field: string) => void;
  onDir: (dir: 'asc' | 'desc') => void;
}) {
  const kind = fields.find((f) => f.id === level?.field)?.kind;
  return (
    <>
      {/* On a phone the label sits over its two fields, so neither is cut. */}
      <span className={`${SETUP_LABEL} max-sm:col-span-2 max-sm:mt-1`}>{label}</span>
      <Select
        aria-label={label}
        value={level?.field ?? NONE}
        onChange={(e) => onField(e.target.value)}
        selectClassName="h-9 text-[13px]"
      >
        <option value={NONE}>None (Board Order)</option>
        {fields.map((f) => (
          <option key={f.id} value={f.id}>
            {f.label}
          </option>
        ))}
        {level && !fields.some((f) => f.id === level.field) ? (
          <option value={level.field}>{level.field}</option>
        ) : null}
      </Select>
      {level ? (
        <Select
          aria-label={`${label} direction`}
          value={level.dir}
          onChange={(e) => onDir(e.target.value as 'asc' | 'desc')}
          selectClassName="h-9 text-[13px]"
        >
          {BOARD_SORT_DIRS.map((d) => (
            <option key={d} value={d}>
              {boardSortLabel(kind, d)}
            </option>
          ))}
        </Select>
      ) : (
        <span aria-hidden />
      )}
    </>
  );
}
