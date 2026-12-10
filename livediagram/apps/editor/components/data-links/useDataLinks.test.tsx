// @vitest-environment jsdom
// Data-linked shapes kept in step (docs/specs/009-elements/data-links.md "Keeping in step", "Who may"): one read per
// source however many shapes follow it, none before sign-in and the document are in, a frame naming the Sheet (or the
// cards) reads it again and nothing else, an Editor's session saves the matched look in one quiet tick, a Participant's
// or Viewer's never, and a refusal reads as locked (the reader's own access), any other failure as paused.
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { statusColourRules, type Element, type ShapeDataLink } from '@livediagram/document';
import { IndexError, type PlanRecordsRead } from '@liveworkspace/index-client';
import { emitSourceChanged } from '@liveworkspace/workbench/components/sheet-links/sheet-link-signal';
import { DataLinkStore } from './data-link-store';
import { readDataSource, summaryOf, useDataLinks } from './useDataLinks';
import type { DataSourceStatus } from './data-link-view';

const index = vi.hoisted(() => ({ readPlanRecords: vi.fn() }));
vi.mock('@liveworkspace/workbench/lib/index-client', () => ({ indexClient: index }));

afterEach(() => vi.clearAllMocks());

const READ: PlanRecordsRead = {
  itemId: 'P1',
  itemName: 'Infra Status',
  kind: 'rows',
  sourceName: 'Services',
  tabId: 't2',
  fields: ['Service', 'Status'],
  records: [
    { id: 'r0', n: '2', values: ['Payments', 'Down'] },
    { id: 'r1', n: '3', values: ['Search', 'Up'] },
  ],
  choices: {},
  readAt: 5,
};

const link = (row: string, sheetId = 's1'): ShapeDataLink => ({
  plan: 'P1',
  source: { kind: 'row', sheetId, row },
  rules: statusColourRules('Status'),
  base: {},
});
const shape = (id: string, l: ShapeDataLink) =>
  ({
    id,
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 80,
    height: 40,
    dataLink: l,
  }) as Element;

function setup({
  elements,
  canSave = true,
  ready = true,
  read = vi.fn(async (): Promise<DataSourceStatus> => ({
    state: 'live',
    read: READ,
    index: (await import('@livediagram/document')).indexRecords(READ),
  })),
}: {
  elements: Element[];
  canSave?: boolean;
  ready?: boolean;
  read?: ReturnType<typeof vi.fn>;
}) {
  const store = new DataLinkStore();
  const tick = vi.fn();
  const hook = renderHook(
    (props: { ready: boolean }) =>
      useDataLinks({
        elements,
        itemId: 'D1',
        ready: props.ready,
        canSave,
        tick,
        grantOf: async () => 'grant',
        store,
        read: read as never,
      }),
    { initialProps: { ready } },
  );
  return { store, tick, read, hook };
}

describe('reads', () => {
  it('reads each source once however many shapes follow it, and only once ready', async () => {
    const elements = [shape('a', link('r0')), shape('b', link('r1')), shape('c', link('r0', 's2'))];
    const { read, hook, store } = setup({ elements, ready: false });
    expect(read).not.toHaveBeenCalled();
    hook.rerender({ ready: true });
    await waitFor(() => expect(store.view('a')?.state).toBe('live'));
    expect(read).toHaveBeenCalledTimes(2);
    expect(store.view('b')?.state).toBe('live');
  });

  it('reads again the source a frame names, and no other', async () => {
    const elements = [shape('a', link('r0')), shape('c', link('r0', 's2'))];
    const { read, store } = setup({ elements });
    await waitFor(() => expect(store.view('a')?.state).toBe('live'));
    read.mockClear();
    act(() => emitSourceChanged({ app: 'liveplanner', itemId: 'P1', sheetIds: ['s2'] }));
    await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    expect((read.mock.calls[0]![0] as ShapeDataLink).source).toMatchObject({ sheetId: 's2' });
    act(() => emitSourceChanged({ app: 'liveplanner', itemId: 'P9', sheetIds: ['s1'] }));
    expect(read).toHaveBeenCalledTimes(1);
  });
});

describe('the quiet save', () => {
  it("an Editor's session writes the matched look in one tick", async () => {
    const elements = [shape('a', link('r0')), shape('b', link('r1'))];
    const { tick, store } = setup({ elements });
    await waitFor(() => expect(tick).toHaveBeenCalledTimes(1));
    expect(store.view('a')?.state).toBe('live');
    const map = tick.mock.calls[0]![0] as (els: Element[]) => Element[];
    const [a, b] = map(elements) as (Element & { fillColor?: string; dataLink?: ShapeDataLink })[];
    expect(a).toMatchObject({ fillColor: '#fff1f2', dataLink: { shown: 2 } });
    expect(b).toMatchObject({ fillColor: '#ecfdf5', dataLink: { shown: 0 } });
  });

  it("a Participant's or Viewer's session never saves", async () => {
    const { tick, store } = setup({ elements: [shape('a', link('r0'))], canSave: false });
    await waitFor(() => expect(store.view('a')?.state).toBe('live'));
    expect(tick).not.toHaveBeenCalled();
  });

  it('saves nothing when the colours already carry the matched rule', async () => {
    const shown = { ...link('r0'), shown: 2 };
    const { tick, store } = setup({ elements: [shape('a', shown)] });
    await waitFor(() => expect(store.view('a')?.state).toBe('live'));
    expect(tick).not.toHaveBeenCalled();
  });
});

describe('readDataSource', () => {
  it("reads on the person's own token with the diagram's grant as the watch", async () => {
    index.readPlanRecords.mockResolvedValue(READ);
    const status = await readDataSource(link('r0'), 'D1', async () => 'g1');
    expect(status.state).toBe('live');
    expect(index.readPlanRecords).toHaveBeenCalledWith(
      'P1',
      { kind: 'rows', sheetId: 's1' },
      { grant: 'g1', watch: 'D1' },
    );
  });

  it('reads a refusal as locked and any other failure as paused', async () => {
    index.readPlanRecords.mockRejectedValueOnce(new IndexError(404, 'not_found'));
    expect((await readDataSource(link('r0'), 'D1', async () => null)).state).toBe('locked');
    expect(index.readPlanRecords).toHaveBeenLastCalledWith('P1', expect.anything(), {
      grant: null,
      watch: null,
    });
    index.readPlanRecords.mockRejectedValueOnce(new IndexError(503, 'source_unavailable'));
    expect((await readDataSource(link('r0'), 'D1', async () => null)).state).toBe('paused');
  });
});

describe('the corner badge', () => {
  it('names the first live plan, else a paused one, else nothing', () => {
    const live = { link: link('r0'), key: 'k', state: 'live', read: READ } as never;
    const paused = { link: link('r0'), key: 'p', state: 'paused' } as never;
    expect(summaryOf([paused, live], () => undefined)).toEqual({
      name: 'Infra Status',
      state: 'live',
    });
    expect(summaryOf([paused], () => ({ state: 'paused', name: 'Infra Status' }))).toEqual({
      name: 'Infra Status',
      state: 'paused',
    });
    expect(
      summaryOf([{ link: link('r0'), key: 'l', state: 'locked' } as never], () => undefined),
    ).toBeNull();
  });
});
