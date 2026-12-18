'use client';

// Bulk Create's view inside Tools (docs/specs/007-editor/bulk-create.md "The view"): the data, the fields on the
// template, Preview and Create at the foot; after a run, what it made. Loaded when the row is first opened.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ToolFooter, ToolFooterButton } from '@liveworkspace/ui';
import { ToolExplainer } from '@liveworkspace/ui/tool-explainer';
import { bulkCreateArt } from '@liveworkspace/ui/tool-explainer-art';
import {
  BULK_PREVIEW_ROWS,
  bulkFieldsOf,
  bulkTargets,
  bulkTemplateWithFields,
  MAX_PAGES,
  pagesOf,
  type Tab,
} from '@livedesign/design';
import { measureDrawnText } from '@liveworkspace/workbench/components/label-editor/plain-text-hug-measure';
import { useEditorContext } from '@/app/design/[id]/EditorContext';
import { currentPageIdNow } from '@/lib/current-page-kind';
import { track } from '@/lib/telemetry';
import { BulkDataSection, count, type DataPick } from './BulkDataSection';
import { BulkFieldsSection, pageName } from './BulkFieldsSection';
import { BulkResultView } from './BulkResultView';
import { exportBulkPages, type BulkExportFormat } from './bulk-export';
import { setBulkCreateOpen } from './bulk-create-open';
import { HEADING, NOTE, WARN } from './bulk-styles';
import { NextRowIcon, PrevRowIcon } from './bulk-icons';
import { useBulkPreview } from './useBulkPreview';
import { useBulkRun } from './useBulkRun';

const NO_DATA: DataPick = { data: null, refusal: null };

export function BulkCreateToolView() {
  const ctx = useEditorContext();
  const tab: Tab = ctx.activeTab;
  const pagesView = ctx.pagesMode;
  const pages = useMemo(() => pagesView?.pages ?? [], [pagesView]);
  const [pick, setPick] = useState<DataPick>(NO_DATA);
  const data = pick.refusal ? null : pick.data;
  const [announce, setAnnounce] = useState('');

  // The template: the page with fields, else the page someone is on as the tool opens, else the first.
  const [chosen, setChosen] = useState<string | null>(
    () => bulkTemplateWithFields(tab) ?? currentPageIdNow() ?? null,
  );
  const templateId =
    (chosen && pages.some((p) => p.id === chosen) ? chosen : null) ??
    pages.find((p) => p.id === currentPageIdNow())?.id ??
    pages[0]?.id ??
    '';
  const template = pages.find((p) => p.id === templateId);
  const targets = useMemo(
    () => (templateId ? bulkTargets(tab, templateId) : []),
    [tab, templateId],
  );
  const fields = useMemo(
    () => (templateId ? bulkFieldsOf(tab, templateId) : {}),
    [tab, templateId],
  );
  const fieldCounts = useMemo(
    () => new Map(pagesOf(tab).map((p) => [p.id, Object.keys(p.bulkFields ?? {}).length])),
    [tab],
  );

  // The element pressed on the page lights its row.
  const selectedId = useSyncExternalStore(
    ctx.selectionStore.subscribe,
    () => ctx.selectionStore.get().selectedId,
    () => null,
  );
  const focusId = selectedId && targets.some((t) => t.id === selectedId) ? selectedId : null;
  useEffect(() => {
    setBulkCreateOpen({ tabId: tab.id, templateId, columns: data?.columns ?? null, focusId });
  }, [tab.id, templateId, data, focusId]);
  useEffect(() => () => setBulkCreateOpen(null), []);

  // Preview: one of the first rows drawn on the template.
  const [previewOn, setPreviewOn] = useState(false);
  const [previewRow, setPreviewRow] = useState(0);
  const previewRows = Math.min(BULK_PREVIEW_ROWS, data?.rows.length ?? 0);
  const measure = useMemo(() => measureDrawnText(tab.font, tab.finish), [tab.font, tab.finish]);

  const tabRef = useRef(tab);
  const editRef = useRef(pagesView?.edit);
  useEffect(() => {
    tabRef.current = tab;
    editRef.current = pagesView?.edit;
  });
  const run = useBulkRun({
    tabNow: () => tabRef.current,
    edits: () => editRef.current?.bulk,
    storeFor: async () => {
      const { createBrowserImportImageSession } = await import('@/lib/import-images/browser');
      const session = createBrowserImportImageSession({
        ownerId: ctx.selfParticipant.id,
        designId: ctx.designId ?? null,
      });
      return (source) => session.store(source);
    },
    measure: (t) => measureDrawnText(t.font, t.finish),
    onDone: (result) => {
      track('Tab', 'Changed', result.source === 'sheet' ? 'BulkCreateSheet' : 'BulkCreateCsv');
      setAnnounce(`Made ${count(result.made.length, 'page')}`);
    },
  });
  const running = run.state.phase === 'pictures' || run.state.phase === 'building';
  useBulkPreview({
    on: previewOn && !running && run.state.phase !== 'done',
    row: Math.min(previewRow, Math.max(0, previewRows - 1)),
    tab,
    templateId,
    data,
    fields,
    targets,
    measure,
  });

  // A change of template or data starts Preview again from its first row.
  const resetPreview = () => {
    setPreviewOn(false);
    setPreviewRow(0);
  };

  const connect = useCallback(
    (elementId: string, column: string | null) => {
      if (!pagesView?.edit?.bulk?.setBulkField(templateId, elementId, column)) {
        setAnnounce("Couldn't connect it: unlock the template page first.");
        return;
      }
      const target = targets.find((t) => t.id === elementId);
      setAnnounce(
        column
          ? `${column} connected to ${target?.label ?? 'it'}`
          : `${target?.label ?? 'It'} disconnected`,
      );
    },
    [pagesView, templateId, targets],
  );

  // Why Create can't run yet, in plain words; null when it can.
  const usable = Object.values(fields).filter((c) => data?.columns.includes(c)).length;
  const room = MAX_PAGES - pages.length;
  const blocked = !data
    ? 'Pick a Sheet or a CSV to make pages from.'
    : usable === 0
      ? 'Connect a text or a picture to a column.'
      : data.rows.length > room
        ? `This tab has room for ${room.toLocaleString('en-US')} more ${room === 1 ? 'page' : 'pages'}.`
        : null;

  const [exporting, setExporting] = useState<BulkExportFormat | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  if (run.state.phase === 'done') {
    const result = run.state.result;
    return (
      <div data-bulk-create="" className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <BulkResultView
          result={result}
          templateName={template ? pageName(template) : 'the template'}
          exporting={exporting}
          exportError={exportError}
          onOpen={(pageId) => pagesView?.focusPage(pageId)}
          onExport={(format) => {
            setExporting(format);
            setExportError(null);
            exportBulkPages({
              format,
              tab: tabRef.current,
              tabs: ctx.tabs,
              madeIds: new Set(result.made.map((m) => m.id)),
              imageContext: ctx.imageContext,
              designName: ctx.designName ?? '',
            })
              .then((ok) => {
                if (!ok) setExportError('These pages are no longer on the tab.');
              })
              .catch(() => setExportError("Couldn't export the pages. Try again."))
              .finally(() => setExporting(null));
          }}
          onDone={() => {
            run.reset();
            resetPreview();
          }}
        />
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
      </div>
    );
  }

  const progress =
    run.state.phase === 'pictures'
      ? run.state.total > 0
        ? `Loading pictures ${run.state.done.toLocaleString('en-US')} of ${run.state.total.toLocaleString('en-US')}…`
        : 'Loading pictures…'
      : run.state.phase === 'building'
        ? `Making pages ${run.state.done.toLocaleString('en-US')} of ${run.state.total.toLocaleString('en-US')}…`
        : null;

  return (
    <div data-bulk-create="" className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-3">
        {!data && Object.keys(fields).length === 0 ? (
          <ToolExplainer
            art={bulkCreateArt}
            title="A page per row"
            description="Make name badges, certificates or product cards from one template page and a list."
            steps={[
              'Pick a Sheet, or paste a CSV with column names in its first row.',
              'Press a text or a picture on the page and connect it to a column.',
              'Preview the first rows, then Create: one new page per row.',
            ]}
          />
        ) : null}
        <BulkDataSection
          pick={pick}
          onPick={(next) => {
            setPick(next);
            resetPreview();
          }}
          onAnnounce={setAnnounce}
        />
        {templateId ? (
          <BulkFieldsSection
            pages={pages}
            templateId={templateId}
            onTemplate={(id) => {
              setChosen(id);
              resetPreview();
            }}
            fieldCounts={fieldCounts}
            targets={targets}
            fields={fields}
            columns={data?.columns ?? null}
            focusId={focusId}
            onSelectElement={(id) => {
              ctx.selectionStore.setSelection({ selectedId: id, multiSelectedIds: new Set() });
            }}
            onConnect={connect}
            disabled={running || template?.locked === true}
          />
        ) : null}
        {template?.locked ? (
          <p className={WARN}>This page is locked. Unlock it to connect its elements.</p>
        ) : null}
        {data && usable > 0 ? (
          <section aria-label="Preview" className="flex flex-col gap-2">
            <h3 className={HEADING}>3. Preview</h3>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={previewOn}
                disabled={running}
                onChange={(e) => {
                  setPreviewOn(e.target.checked);
                  if (e.target.checked)
                    setAnnounce(`Previewing row ${previewRow + 1} of ${previewRows}`);
                }}
                className="h-4 w-4 cursor-pointer accent-brand-700"
              />
              Preview on the template
            </label>
            {previewOn ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous row"
                  disabled={previewRow === 0}
                  onClick={() => {
                    setPreviewRow(previewRow - 1);
                    setAnnounce(`Previewing row ${previewRow} of ${previewRows}`);
                  }}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:border-brand-300 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 disabled:cursor-default disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 pointer-coarse:h-11 pointer-coarse:w-11"
                >
                  <PrevRowIcon />
                </button>
                <span className="min-w-0 flex-1 text-center text-sm text-slate-700 tabular-nums dark:text-slate-200">
                  Row {previewRow + 1} of {previewRows}
                </span>
                <button
                  type="button"
                  aria-label="Next row"
                  disabled={previewRow >= previewRows - 1}
                  onClick={() => {
                    setPreviewRow(previewRow + 1);
                    setAnnounce(`Previewing row ${previewRow + 2} of ${previewRows}`);
                  }}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:border-brand-300 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 disabled:cursor-default disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 pointer-coarse:h-11 pointer-coarse:w-11"
                >
                  <NextRowIcon />
                </button>
              </div>
            ) : (
              <p className={NOTE}>Shows the first rows on the template, without changing it.</p>
            )}
          </section>
        ) : null}
      </div>
      <ToolFooter>
        {progress ? (
          <p className={NOTE} role="status">
            {progress}
          </p>
        ) : run.state.phase === 'failed' ? (
          <p className={WARN} role="alert">
            {run.state.message}
          </p>
        ) : blocked ? (
          <p className={data && usable > 0 ? WARN : NOTE}>{blocked}</p>
        ) : null}
        <div className="flex gap-2">
          {run.state.phase === 'pictures' ? (
            <ToolFooterButton variant="secondary" onClick={run.cancel} className="flex-1">
              Cancel
            </ToolFooterButton>
          ) : null}
          <ToolFooterButton
            variant="primary"
            className="flex-1"
            busy={running}
            disabled={!running && blocked !== null}
            onClick={() => {
              if (!data || blocked) return;
              setPreviewOn(false);
              void run.create({ templateId, data, fields, targets });
            }}
          >
            {data ? `Create ${count(data.rows.length, 'Page')}` : 'Create Pages'}
          </ToolFooterButton>
        </div>
      </ToolFooter>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}
