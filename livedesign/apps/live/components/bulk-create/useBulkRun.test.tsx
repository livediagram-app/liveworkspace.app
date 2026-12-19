// @vitest-environment jsdom
// A Bulk Create run (docs/specs/007-editor/bulk-create.md "A run", "After a run"): pictures first, then one page per
// row built a chunk at a time with progress, overflow and picture misses listed, the tab's caps refused in plain
// words, and every page added in one tab edit. 200 rows build without one long task.
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  bulkDataFromTable,
  bulkFieldSet,
  bulkFieldsOf,
  bulkTargets,
  layOutPages,
  pagesOf,
  type Element,
  type Page,
  type Tab,
} from '@livedesign/design';
import { bulkCreateEdits } from '@/hooks/editor/bulk-create-edits';

vi.mock('@liveworkspace/workbench/lib/image-search/pick', () => ({
  downloadImage: async (url: string) =>
    url.includes('missing') ? 'status-404' : new Blob([new Uint8Array([1])], { type: 'image/png' }),
}));
import { BULK_CHANGED, BULK_TOO_LARGE, buildBulkPages, useBulkRun } from './useBulkRun';

const a4: Page = { id: 'p1', orientation: 'portrait' };
const rect = layOutPages([a4])[0]!.rect;
const base = (): Tab => {
  const tab: Tab = {
    id: 't',
    name: 'T',
    pages: [a4],
    elements: [
      {
        id: 'name',
        type: 'text',
        x: rect.x + 20,
        y: rect.y + 20,
        width: 200,
        height: 40,
        label: 'Jane',
      },
      {
        id: 'pic',
        type: 'image',
        x: rect.x + 20,
        y: rect.y + 100,
        width: 80,
        height: 80,
        imageId: 'old',
      },
    ],
  };
  let t = tab;
  for (const [id, col] of [
    ['name', 'Name'],
    ['pic', 'Photo'],
  ] as const) {
    const out = bulkFieldSet(t, 'p1', id, col);
    if ('tab' in out) t = out.tab;
  }
  return t;
};
const measure = () => () => () => ({ width: 10, height: 10 });
const rowsOf = (n: number, long = -1) =>
  bulkDataFromTable(
    'Pasted CSV',
    'csv',
    ['Name', 'Photo'],
    Array.from({ length: n }, (_, i) => [
      i === long
        ? 'A name far too long to fit in this box on any number of lines it holds'
        : `Person ${i + 1}`,
      i === 1 ? 'https://x.test/missing.png' : i === 0 ? 'https://x.test/a.png' : '',
    ]),
  );
const input = (tab: Tab, n: number, long = -1) => ({
  tab,
  templateId: 'p1',
  data: rowsOf(n, long),
  fields: bulkFieldsOf(tab, 'p1'),
  targets: bulkTargets(tab, 'p1'),
});

describe('buildBulkPages', () => {
  it('builds a page per row, a chunk a frame, listing overflow and picture misses', async () => {
    const tab = base();
    const frames = vi.fn(async () => {});
    const progress: number[] = [];
    const pictures = {
      pictures: new Map([['https://x.test/a.png', { imageId: 'img-a' }]]),
      failed: new Set(['https://x.test/missing.png']),
    };
    const out = await buildBulkPages(
      input(tab, 60, 3),
      pictures,
      { measure, nextFrame: frames },
      (d) => progress.push(d),
    );
    if (!out.ok) throw new Error(out.message);
    expect(out.made).toHaveLength(60);
    expect(progress).toEqual([25, 50, 60]);
    expect(frames).toHaveBeenCalledTimes(2);
    expect(out.result.overflow).toEqual([
      { row: 4, pageId: out.plan.made[3]!.id, column: 'Name', elementId: 'name', label: 'Jane' },
    ]);
    expect(out.result.misses).toEqual([
      { row: 2, pageId: out.plan.made[1]!.id, column: 'Photo', elementId: 'pic', label: 'Picture' },
    ]);
    expect(out.result.made[0]).toMatchObject({ row: 1, name: 'Person 1' });
    expect((out.made[0]![1] as { imageId: string }).imageId).toBe('img-a');
    expect((out.made[1]![1] as { imageId: string }).imageId).toBe('old');
  });

  it('refuses a run past the tab element cap in plain words', async () => {
    const tab = base();
    const many = {
      ...tab,
      elements: [
        ...tab.elements,
        ...Array.from({ length: 9_990 }, (_, i): Element => ({
          id: `x${i}`,
          type: 'shape',
          shape: 'square',
          x: -9999,
          y: -9999,
          width: 1,
          height: 1,
        })),
      ],
    };
    const out = await buildBulkPages(
      input(many, 10),
      { pictures: new Map(), failed: new Set() },
      { measure, nextFrame: async () => {} },
      () => {},
    );
    expect(out).toEqual({ ok: false, message: BULK_TOO_LARGE });
  });
});

describe('useBulkRun', () => {
  const harness = (tab0: Tab) => {
    let tab = tab0;
    const goTo = vi.fn();
    const edits = () =>
      bulkCreateEdits({
        tabId: 't',
        tab,
        commitTab: (change) => {
          tab = change(tab) ?? tab;
        },
        onGoTo: goTo,
        mayEdit: () => true,
      });
    const store = vi.fn(async () => ({
      ok: true as const,
      imageId: 'img',
      width: 2,
      height: 2,
      kind: 'uploaded' as const,
    }));
    const fetchImpl = (async () =>
      new Response(new Blob([new Uint8Array([1])], { type: 'image/png' }), {
        headers: { 'content-type': 'image/png' },
      })) as unknown as typeof fetch;
    const onDone = vi.fn();
    const hook = renderHook(() =>
      useBulkRun({
        tabNow: () => tab,
        edits,
        storeFor: async () => store,
        measure,
        onDone,
        nextFrame: async () => {},
        fetchImpl,
      }),
    );
    return { hook, now: () => tab, goTo, store, onDone, setTab: (t: Tab) => (tab = t) };
  };

  it('makes 200 pages in one tab edit after the template, and goes to the first', async () => {
    const h = harness(base());
    const { tab: _t, ...rest } = input(h.now(), 200);
    await act(async () => {
      await h.hook.result.current.create(rest);
    });
    await waitFor(() => expect(h.hook.result.current.state.phase).toBe('done'));
    const pages = pagesOf(h.now());
    expect(pages).toHaveLength(201);
    expect(pages[0]).toEqual(pagesOf(base())[0]);
    expect(pages[1]!.name).toBe('Person 1');
    expect(h.goTo).toHaveBeenCalledWith(pages[1]!.id);
    expect(h.store).toHaveBeenCalledTimes(1);
    expect(h.onDone).toHaveBeenCalledTimes(1);
  });

  it('says so when the pages changed under the run, adding nothing', async () => {
    const tab = base();
    const { tab: _t, ...rest } = input(tab, 3);
    const addBulkPages = vi.fn(() => false);
    const hook = renderHook(() =>
      useBulkRun({
        tabNow: () => tab,
        edits: () => ({ setBulkField: () => true, addBulkPages }),
        storeFor: async () => async () => ({
          ok: false as const,
          failure: 'upload-failed' as const,
        }),
        measure,
        nextFrame: async () => {},
      }),
    );
    await act(async () => {
      await hook.result.current.create(rest);
    });
    expect(hook.result.current.state).toEqual({ phase: 'failed', message: BULK_CHANGED });
  });

  it('refuses to add pages planned before the page list changed', () => {
    let tab = base();
    const plan = {
      made: [{ id: 'm1', dx: 0, dy: 0 }],
      pages: [...pagesOf(tab), { id: 'm1', orientation: 'portrait' as const }],
    };
    tab = { ...tab, pages: [...pagesOf(tab), { id: 'peer', orientation: 'portrait' }] };
    const commitTab = vi.fn();
    const edits = bulkCreateEdits({
      tabId: 't',
      tab,
      commitTab,
      onGoTo: () => {},
      mayEdit: () => true,
    });
    expect(edits.addBulkPages(plan as never, [[]])).toBe(false);
    expect(commitTab).not.toHaveBeenCalled();
    expect(
      bulkCreateEdits({
        tabId: 't',
        tab,
        commitTab,
        onGoTo: () => {},
        mayEdit: () => false,
      }).setBulkField('p1', 'name', null),
    ).toBe(false);
  });

  it('stops with nothing made when cancelled while pictures load', async () => {
    const h = harness(base());
    const { tab: _t, ...rest } = input(h.now(), 3);
    h.store.mockImplementationOnce(async () => {
      h.hook.result.current.cancel();
      return { ok: true as const, imageId: 'img', width: 2, height: 2, kind: 'uploaded' as const };
    });
    await act(async () => {
      await h.hook.result.current.create(rest);
    });
    expect(h.hook.result.current.state.phase).toBe('idle');
    expect(pagesOf(h.now())).toHaveLength(1);
  });
});
