'use client';

// What a Bulk Create run made (docs/specs/007-editor/bulk-create.md "After a run"): how many pages, the text that
// doesn't fit and the pictures that didn't load (each opening its page), and the made pages to download.
import { useId } from 'react';
import { ToolFooter, ToolFooterButton } from '@liveworkspace/ui';
import type { BulkFinding, BulkResult } from './useBulkRun';
import { HEADING, NOTE, ROW, ROW_IDLE, WARN } from './bulk-styles';
import { count } from './BulkDataSection';
import type { BulkExportFormat } from './bulk-export';

function FindingList({
  title,
  findings,
  onOpen,
}: {
  title: string;
  findings: readonly BulkFinding[];
  onOpen: (pageId: string) => void;
}) {
  const id = useId();
  if (findings.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1">
      <h4 id={id} className={HEADING}>
        {title} ({findings.length.toLocaleString('en-US')})
      </h4>
      <ul className="flex max-h-48 flex-col gap-0.5 overflow-y-auto">
        {findings.map((f) => (
          <li key={`${f.pageId}-${f.elementId}`}>
            <button type="button" onClick={() => onOpen(f.pageId)} className={`${ROW} ${ROW_IDLE}`}>
              <span className="min-w-0 flex-1 truncate">
                Row {f.row.toLocaleString('en-US')} · {f.column}
                {f.label ? ` (${f.label})` : ''}
              </span>
              <span className="shrink-0 text-xs font-medium text-brand-700 dark:text-brand-300">
                Open
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function BulkResultView({
  result,
  templateName,
  exporting,
  exportError,
  onOpen,
  onExport,
  onDone,
}: {
  result: BulkResult;
  templateName: string;
  exporting: BulkExportFormat | null;
  exportError: string | null;
  onOpen: (pageId: string) => void;
  onExport: (format: BulkExportFormat) => void;
  onDone: () => void;
}) {
  const exportId = useId();
  return (
    <>
      <div className="flex flex-col gap-4 p-3">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-100" role="status">
          Made {count(result.made.length, 'page')} after {templateName}.
        </p>
        {result.overflow.length === 0 && result.misses.length === 0 ? (
          <p className={NOTE}>Every row fits its boxes and every picture loaded.</p>
        ) : null}
        <FindingList title="Text that doesn't fit" findings={result.overflow} onOpen={onOpen} />
        <FindingList title="Pictures that didn't load" findings={result.misses} onOpen={onOpen} />
        <section aria-labelledby={exportId} className="flex flex-col gap-2">
          <h4 id={exportId} className={HEADING}>
            Export these pages
          </h4>
          <div className="grid grid-cols-2 gap-2">
            <ToolFooterButton
              variant="secondary"
              busy={exporting === 'pdf'}
              disabled={exporting !== null && exporting !== 'pdf'}
              onClick={() => onExport('pdf')}
            >
              Download PDF
            </ToolFooterButton>
            <ToolFooterButton
              variant="secondary"
              busy={exporting === 'png'}
              disabled={exporting !== null && exporting !== 'png'}
              onClick={() => onExport('png')}
            >
              Download PNGs
            </ToolFooterButton>
          </div>
          {exportError ? (
            <p role="alert" className={WARN}>
              {exportError}
            </p>
          ) : null}
        </section>
      </div>
      <ToolFooter>
        <ToolFooterButton variant="primary" onClick={onDone}>
          Done
        </ToolFooterButton>
      </ToolFooter>
    </>
  );
}
