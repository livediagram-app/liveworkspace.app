'use client';

import { useId } from 'react';
import { SwitchRow } from '@liveworkspace/ui';

// The element menu's Acts As category (livediagram/docs/specs/004-interface-design/iconography.md "Acts as a
// shape"): a column of switch rows, each one way the element can act. Today one row, Shape, for an Icons glyph; the
// column takes more rows (a container) below it without changing shape.
export function ActsAsRows({
  shape,
  onSetShape,
}: {
  // Whether the element (the first taking member of a selection) acts as a Shape.
  shape: boolean;
  onSetShape: (on: boolean) => void;
}) {
  const hintId = useId();
  return (
    <div className="flex flex-col py-1">
      <SwitchRow
        checked={shape}
        onChange={onSetShape}
        aria-label="Shape"
        aria-describedby={hintId}
        className="px-3 py-1.5 transition hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        <span className="flex flex-col">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-200">Shape</span>
          <span id={hintId} className="text-[10px] text-slate-600 dark:text-slate-400">
            Edge to edge, takes fill
          </span>
        </span>
      </SwitchRow>
    </div>
  );
}
