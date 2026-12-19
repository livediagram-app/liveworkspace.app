'use client';

// Bulk Create's second part, the fields (docs/specs/007-editor/bulk-create.md "2. Fields"): the template page, and
// every element on it that can take a column, each with a column menu. Pressing an element on the page lights its row
// and offers the columns as chips; pressing a row's name selects its element. Each connection is one edit of the
// template page, saved on it.
import { useEffect, useId, useRef } from 'react';
import type { BulkFields, BulkTarget, LaidOutPage } from '@livedesign/design';
import {
  CHIP,
  CHIP_IDLE,
  CHIP_ON,
  HEADING,
  NOTE,
  ROW_IDLE,
  ROW_ON,
  SELECT,
  WARN,
} from './bulk-styles';
import { FieldPictureIcon, FieldShapeIcon, FieldStickyIcon, FieldTextIcon } from './bulk-icons';

const NOT_CONNECTED = '';

/** The template's name in the menu and the heading: its name, or "Page n". */
export const pageName = (page: Pick<LaidOutPage, 'name' | 'index'>) =>
  page.name?.trim() || `Page ${page.index + 1}`;

function KindIcon({ target }: { target: BulkTarget }) {
  const cls = 'shrink-0 text-slate-500 dark:text-slate-400';
  if (target.kind === 'picture') return <FieldPictureIcon className={cls} />;
  if (target.elementType === 'sticky') return <FieldStickyIcon className={cls} />;
  if (target.elementType === 'shape') return <FieldShapeIcon className={cls} />;
  return <FieldTextIcon className={cls} />;
}

export function BulkFieldsSection({
  pages,
  templateId,
  onTemplate,
  fieldCounts,
  targets,
  fields,
  columns,
  focusId,
  onSelectElement,
  onConnect,
  disabled,
}: {
  pages: readonly LaidOutPage[];
  templateId: string;
  onTemplate: (pageId: string) => void;
  // How many fields each page holds, for the Template menu.
  fieldCounts: ReadonlyMap<string, number>;
  targets: readonly BulkTarget[];
  fields: BulkFields;
  // The data's columns, or null before any is read.
  columns: readonly string[] | null;
  focusId: string | null;
  onSelectElement: (elementId: string) => void;
  onConnect: (elementId: string, column: string | null) => void;
  disabled: boolean;
}) {
  const headingId = useId();
  const templateMenuId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  // The row an element pressed on the page lights scrolls into view.
  useEffect(() => {
    if (!focusId) return;
    const row = listRef.current?.querySelector<HTMLElement>(
      `[data-bulk-field="${CSS.escape(focusId)}"]`,
    );
    row?.scrollIntoView?.({ block: 'nearest' });
  }, [focusId]);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h3 id={headingId} className={HEADING}>
        2. Fields
      </h3>
      <div className="flex items-center gap-2">
        <label htmlFor={templateMenuId} className={NOTE}>
          Template
        </label>
        <select
          id={templateMenuId}
          value={templateId}
          disabled={disabled}
          onChange={(e) => onTemplate(e.target.value)}
          className={`${SELECT} flex-1`}
        >
          {pages.map((p) => {
            const n = fieldCounts.get(p.id) ?? 0;
            return (
              <option key={p.id} value={p.id}>
                {pageName(p)}
                {n > 0 ? ` (${n} ${n === 1 ? 'field' : 'fields'})` : ''}
              </option>
            );
          })}
        </select>
      </div>
      {targets.length === 0 ? (
        <p className={NOTE}>
          Nothing on this page can take a column. Add a text or a picture to it.
        </p>
      ) : (
        <>
          {Object.keys(fields).length === 0 ? (
            <p className={NOTE}>Press a text or a picture on the page to connect it to a column.</p>
          ) : null}
          <ul
            ref={listRef}
            className="flex max-h-72 flex-col gap-0.5 overflow-y-auto"
            aria-label="Fields"
          >
            {targets.map((t) => {
              const column = fields[t.id] ?? null;
              const missing = column !== null && columns !== null && !columns.includes(column);
              const on = focusId === t.id;
              return (
                <li
                  key={t.id}
                  data-bulk-field={t.id}
                  className={`flex flex-col gap-1.5 rounded-lg px-2 py-1.5 ${on ? ROW_ON : ROW_IDLE}`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <KindIcon target={t} />
                    <button
                      type="button"
                      onClick={() => onSelectElement(t.id)}
                      className="min-w-0 flex-1 cursor-pointer truncate rounded text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
                    >
                      {t.label}
                    </button>
                    <select
                      aria-label={`Column for ${t.label}`}
                      value={column ?? NOT_CONNECTED}
                      disabled={disabled || (columns === null && column === null)}
                      onChange={(e) =>
                        onConnect(t.id, e.target.value === NOT_CONNECTED ? null : e.target.value)
                      }
                      className={`${SELECT} w-32 shrink-0 ${column ? 'font-semibold' : ''}`}
                    >
                      <option value={NOT_CONNECTED}>Not connected</option>
                      {(columns ?? []).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      {column !== null && (columns === null || missing) ? (
                        <option value={column}>{column}</option>
                      ) : null}
                    </select>
                  </div>
                  {missing ? (
                    <p className={WARN}>Not in this data: it is left as the template has it.</p>
                  ) : null}
                  {on && columns && columns.length > 0 && !disabled ? (
                    <div className="flex flex-col gap-1">
                      <p className={NOTE}>Connect to a column</p>
                      <div className="flex flex-wrap gap-1">
                        {columns.map((c) => (
                          <button
                            key={c}
                            type="button"
                            aria-pressed={column === c}
                            onClick={() => onConnect(t.id, column === c ? null : c)}
                            className={`${CHIP} ${column === c ? CHIP_ON : CHIP_IDLE}`}
                          >
                            {`{${c}}`}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
