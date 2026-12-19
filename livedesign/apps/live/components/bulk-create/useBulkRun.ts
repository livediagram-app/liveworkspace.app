// A Bulk Create run (docs/specs/007-editor/bulk-create.md "A run"): the picture columns loaded and stored first,
// then one page per row built a few rows a frame, so the editor stays live, then every page added in one tab edit.
// Says how far it has got, can be cancelled while pictures load, and ends with what it made and what to look at.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BULK_BUILD_CHUNK,
  bulkPageElements,
  bulkPlan,
  bulkRowValues,
  layOutPages,
  MAX_ELEMENTS_PER_TAB,
  type BulkData,
  type BulkFields,
  type BulkTarget,
  type Element,
  type Tab,
  type TextElement,
} from '@livedesign/design';
import { MAX_TAB_BYTES, tabDataBytes } from '@liveworkspace/api-schema/tab-size';
import type {
  ImportImageSource,
  ImportImageOutcome,
} from '@liveworkspace/workbench/lib/import-images/types';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import type { MeasureTextBlock } from '@/lib/text-hug';
import { fitBulkText } from './bulk-fit';
import { loadBulkPictures, type BulkPictureLoad } from './bulk-pictures';
import type { BulkCreateEdits } from '@/hooks/editor/bulk-create-edits';

// `elementId` and `label` name the template element, so two elements on one column read apart.
export type BulkFinding = {
  row: number;
  pageId: string;
  column: string;
  elementId: string;
  label: string;
};

export type BulkResult = {
  made: { id: string; row: number; name: string }[];
  overflow: BulkFinding[];
  misses: BulkFinding[];
  source: BulkData['source'];
};

export type BulkRunState =
  | { phase: 'idle' }
  | { phase: 'pictures'; done: number; total: number }
  | { phase: 'building'; done: number; total: number }
  | { phase: 'failed'; message: string }
  | { phase: 'done'; result: BulkResult };

export type BulkRunInput = {
  tab: Tab;
  templateId: string;
  data: BulkData;
  fields: BulkFields;
  targets: readonly BulkTarget[];
};

export type BulkRunDeps = {
  // The tab as it is now, read when the run reaches each step.
  tabNow: () => Tab;
  edits: () => BulkCreateEdits | undefined;
  // Stores one picture through the import image pipeline (one session a run, made by `storeFor`).
  storeFor: () => Promise<(source: ImportImageSource) => Promise<ImportImageOutcome>>;
  measure: (tab: Tab) => (el: TextElement) => MeasureTextBlock;
  onDone?: (result: BulkResult) => void;
  // Waits for the next frame between chunks.
  nextFrame?: () => Promise<void>;
  fetchImpl?: typeof fetch;
};

const frame = () =>
  new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => resolve());
    else setTimeout(resolve, 16);
  });

const freshPageId = (taken: ReadonlySet<string>) => {
  let id: string;
  do id = `page-${crypto.randomUUID().slice(0, 8)}`;
  while (taken.has(id));
  return id;
};

/** The plain sentence for a run that could not land. */
export const BULK_TOO_LARGE =
  'These pages would make the tab too large to save. Use fewer rows, or fewer elements on the template.';
export const BULK_CHANGED = 'The pages changed while these were made. Press Create again.';
export const BULK_FAILED = "Couldn't make the pages. Try again.";

/** The pages a run made, and what to look at, with nothing yet added: the pure half of a run, for tests. */
export async function buildBulkPages(
  input: BulkRunInput,
  pictures: BulkPictureLoad,
  deps: Pick<BulkRunDeps, 'measure' | 'nextFrame'>,
  onProgress: (done: number, total: number) => void,
): Promise<
  | {
      ok: true;
      plan: Exclude<ReturnType<typeof bulkPlan>, { refused: unknown }>;
      made: Element[][];
      result: BulkResult;
    }
  | { ok: false; message: string }
> {
  const { tab, templateId, data, fields, targets } = input;
  const names = data.rows.map((r) => r[0] ?? '');
  const plan = bulkPlan(tab, templateId, names, freshPageId);
  if ('refused' in plan) {
    debugLog('[bulk] refused', { why: plan.refused });
    return { ok: false, message: plan.refused === 'page_limit' ? BULK_TOO_LARGE : BULK_FAILED };
  }
  const rects = new Map(layOutPages(plan.pages).map((p) => [p.id, p.rect]));
  const measure = deps.measure(tab);
  const kinds = new Map(targets.map((t) => [t.id, t.kind]));
  const labels = new Map(targets.map((t) => [t.id, t.label]));
  const finding = (row: number, pageId: string, elementId: string): BulkFinding => ({
    row,
    pageId,
    column: fields[elementId]!,
    elementId,
    label: labels.get(elementId) ?? '',
  });
  const pictureFields = Object.entries(fields).filter(
    ([id, column]) => kinds.get(id) === 'picture' && data.columns.includes(column),
  );
  const made: Element[][] = [];
  const overflow: BulkFinding[] = [];
  const misses: BulkFinding[] = [];
  const wait = deps.nextFrame ?? frame;
  for (let i = 0; i < data.rows.length; i++) {
    const row = data.rows[i]!;
    const page = plan.made[i]!;
    const rect = rects.get(page.id)!;
    const values = bulkRowValues(fields, targets, data.columns, row, pictures.pictures);
    const built = bulkPageElements(plan, page, values, (el, template) =>
      fitBulkText(el, template, rect, measure),
    );
    made.push(built.elements);
    for (const id of built.overflowed) overflow.push(finding(i + 1, page.id, id));
    for (const [id, column] of pictureFields) {
      const value = (row[data.columns.indexOf(column)] ?? '').trim();
      if (value !== '' && !pictures.pictures.has(value)) misses.push(finding(i + 1, page.id, id));
    }
    if ((i + 1) % BULK_BUILD_CHUNK === 0 || i === data.rows.length - 1) {
      onProgress(i + 1, data.rows.length);
      if (i < data.rows.length - 1) await wait();
    }
  }
  const count = tab.elements.length + made.reduce((n, els) => n + els.length, 0);
  if (count > MAX_ELEMENTS_PER_TAB) return { ok: false, message: BULK_TOO_LARGE };
  const bytes = tabDataBytes({
    ...tab,
    pages: plan.pages,
    elements: [...tab.elements, ...made.flat()],
  });
  if (bytes > MAX_TAB_BYTES) return { ok: false, message: BULK_TOO_LARGE };
  return {
    ok: true,
    plan,
    made,
    result: {
      made: plan.made.map((m, i) => ({ id: m.id, row: i + 1, name: names[i]!.trim() })),
      overflow,
      misses,
      source: data.source,
    },
  };
}

export function useBulkRun(deps: BulkRunDeps) {
  const [state, setState] = useState<BulkRunState>({ phase: 'idle' });
  const cancelled = useRef(false);
  const mounted = useRef(true);
  const depsRef = useRef(deps);
  useEffect(() => {
    depsRef.current = deps;
  });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelled.current = true;
    };
  }, []);
  const set = (next: BulkRunState) => {
    if (mounted.current) setState(next);
  };

  const create = useCallback(async (input: Omit<BulkRunInput, 'tab'>) => {
    const d = depsRef.current;
    cancelled.current = false;
    const started = performance.now();
    try {
      // 1. Pictures: every distinct address in a picture field's column.
      const kinds = new Map(input.targets.map((t) => [t.id, t.kind]));
      const at = Object.entries(input.fields)
        .filter(
          ([id, column]) => kinds.get(id) === 'picture' && input.data.columns.includes(column),
        )
        .map(([, column]) => input.data.columns.indexOf(column));
      const values = input.data.rows.flatMap((r) => at.map((i) => r[i] ?? ''));
      let pictures: BulkPictureLoad = { pictures: new Map(), failed: new Set() };
      if (values.some((v) => v.trim() !== '')) {
        set({ phase: 'pictures', done: 0, total: 0 });
        const store = await d.storeFor();
        pictures = await loadBulkPictures(values, store, {
          onProgress: (done, total) => set({ phase: 'pictures', done, total }),
          cancelled: () => cancelled.current,
          fetchImpl: d.fetchImpl,
        });
        if (cancelled.current) {
          set({ phase: 'idle' });
          return;
        }
      }
      // 2. The pages, built a few rows a frame from the tab as it is now.
      set({ phase: 'building', done: 0, total: input.data.rows.length });
      const built = await buildBulkPages(
        { ...input, tab: d.tabNow() },
        pictures,
        d,
        (done, total) => set({ phase: 'building', done, total }),
      );
      if (!built.ok) {
        set({ phase: 'failed', message: built.message });
        return;
      }
      // 3. One tab edit.
      const edits = d.edits();
      if (!edits?.addBulkPages(built.plan, built.made)) {
        set({ phase: 'failed', message: edits ? BULK_CHANGED : BULK_FAILED });
        return;
      }
      debugLog('[bulk] run', {
        rows: input.data.rows.length,
        overflow: built.result.overflow.length,
        misses: built.result.misses.length,
        ms: Math.round(performance.now() - started),
      });
      d.onDone?.(built.result);
      set({ phase: 'done', result: built.result });
    } catch (err) {
      console.warn('[bulk] run failed', err);
      set({ phase: 'failed', message: BULK_FAILED });
    }
  }, []);

  const cancel = useCallback(() => {
    cancelled.current = true;
  }, []);
  const reset = useCallback(() => set({ phase: 'idle' }), []);

  return { state, create, cancel, reset };
}
