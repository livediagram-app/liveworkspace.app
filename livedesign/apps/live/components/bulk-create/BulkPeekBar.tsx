'use client';

// Bulk Create's peek on a phone (docs/specs/007-editor/bulk-create.md "On a phone"): Tools stepped aside so the template
// shows, a bar at the foot holds what the view would: the row stepper while previewing, else the element pressed on
// the page with its columns to connect, and the way back to the view (its button, or Escape).
import { useEffect } from 'react';
import { Button, Portal } from '@liveworkspace/ui';
import type { BulkTarget } from '@livedesign/design';
import { BackToToolIcon } from './bulk-icons';
import { BulkPreviewStepper } from './BulkPreviewStepper';
import { CHIP, CHIP_IDLE, CHIP_ON, NOTE } from './bulk-styles';

export function BulkPeekBar({
  preview,
  focus,
  column,
  columns,
  onConnect,
  onBack,
}: {
  // The stepper's row and rows, while Preview is on.
  preview: { row: number; rows: number; onRow: (row: number) => void } | null;
  // The template element pressed on the page, if it can take a column.
  focus: BulkTarget | null;
  // Its column, if connected.
  column: string | null;
  columns: readonly string[] | null;
  onConnect: (elementId: string, column: string | null) => void;
  onBack: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);
  return (
    <Portal>
      <div
        role="region"
        aria-label="Bulk Create"
        data-bulk-peek=""
        className="fixed inset-x-0 bottom-0 z-[var(--z-popover)] mx-auto flex w-full max-w-lg flex-col gap-2 rounded-t-2xl border border-b-0 border-slate-200 bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 text-sm text-slate-900 shadow-[0_-8px_40px_-12px_rgb(0_0_0/0.25)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        {preview ? (
          <BulkPreviewStepper row={preview.row} rows={preview.rows} onRow={preview.onRow} />
        ) : focus ? (
          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="truncate font-medium">{focus.label}</p>
            {columns && columns.length > 0 ? (
              <div className="flex gap-1 overflow-x-auto pb-0.5" aria-label="Columns" role="group">
                {columns.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={column === c}
                    onClick={() => onConnect(focus.id, column === c ? null : c)}
                    className={`${CHIP} shrink-0 ${column === c ? CHIP_ON : CHIP_IDLE}`}
                  >
                    {`{${c}}`}
                  </button>
                ))}
              </div>
            ) : (
              <p className={NOTE}>Pick a Sheet or a CSV to connect it to a column.</p>
            )}
          </div>
        ) : (
          <p role="status" className={NOTE}>
            Press a text or a picture on the template to connect it.
          </p>
        )}
        <Button type="button" variant="secondary" size="sm" onClick={onBack} className="w-full">
          <BackToToolIcon size={16} />
          Back to Bulk Create
        </Button>
      </div>
    </Portal>
  );
}
