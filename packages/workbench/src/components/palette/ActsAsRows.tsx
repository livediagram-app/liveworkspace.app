'use client';

import { useId, type ReactNode } from 'react';
import { SwitchRow } from '@liveworkspace/ui';

// The element menu's Acts As category: a column of switch rows, each one way the element can act. Shape, for an
// Icons glyph (livediagram/docs/specs/004-interface-design/iconography.md "Acts as a shape"), then Container, for a
// closed shape (livediagram/docs/specs/009-elements/container-shapes.md). A row shows only when its pair is given.
export function ActsAsRows({
  shape,
  onSetShape,
  container,
  onSetContainer,
}: {
  // Whether the element (the first taking member of a selection) acts as a Shape; absent, no Shape row.
  shape?: boolean;
  onSetShape?: (on: boolean) => void;
  // Whether the element (the first closed shape of a selection) holds what sits inside; absent, no Container row.
  container?: boolean;
  onSetContainer?: (on: boolean) => void;
}) {
  return (
    <div className="flex flex-col py-1">
      {shape !== undefined && onSetShape ? (
        <ActsAsRow
          label="Shape"
          hint="Edge to edge, takes fill"
          checked={shape}
          onChange={onSetShape}
        />
      ) : null}
      {container !== undefined && onSetContainer ? (
        <ActsAsRow
          label="Container"
          hint="Holds what sits inside"
          checked={container}
          onChange={onSetContainer}
        />
      ) : null}
    </div>
  );
}

function ActsAsRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: ReactNode;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  const hintId = useId();
  return (
    <SwitchRow
      checked={checked}
      onChange={onChange}
      aria-label={label}
      aria-describedby={hintId}
      className="px-3 py-1.5 transition hover:bg-slate-100 dark:hover:bg-slate-800"
    >
      <span className="flex flex-col">
        <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{label}</span>
        <span id={hintId} className="text-[10px] text-slate-600 dark:text-slate-400">
          {hint}
        </span>
      </span>
    </SwitchRow>
  );
}
