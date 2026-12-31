// @vitest-environment jsdom
import { describePerTabLoad } from '@liveworkspace/editor-suites/per-tab-load-suite';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livedocuments/document';
import { historyApplyRemoteOp, type History } from '@/hooks/canvas/useDocumentHistory';
import { rebasedSnapshot } from '@liveworkspace/workbench/lib/remote-op-log';
import { usePerTabLoad } from './usePerTabLoad';

const apiLoadTab =
  vi.fn<(owner: string, documentId: string, tabId: string) => Promise<Tab | null>>();

vi.mock('@/lib/api-client', () => ({
  apiLoadTabRevisioned: async (...a: Parameters<typeof apiLoadTab>) => {
    const tab = await apiLoadTab(...a);
    return tab ? { tab, rev: 3 } : null;
  },
}));

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const timing = vi.hoisted(() => ({ endAfterPaint: vi.fn(), cancel: vi.fn(), end: vi.fn() }));

const startEditorTiming = vi.hoisted(() => vi.fn(() => timing));

vi.mock('@/lib/timing', () => ({ startEditorTiming }));

describePerTabLoad({ noun: 'document', usePerTabLoad, apiLoadTab, startEditorTiming, timing });

// A failed tab load retries only on Retry (the nonce) or a genuine change.
// It used to refetch on EVERY re-render: the history setter was a fresh function each
// render and sat in the effect's deps, and a failure drops the tab from the
// loaded-set, so each render started another fetch. The editor re-renders on
// a 30s presence tick, so one tab left on its error overlay refetched (and
// reported `Error.Api.Http403.LoadTab`) around the clock (docs/specs/017-telemetry/telemetry.md, docs/specs/006-document/per-tab-storage.md).

const flush = () => act(async () => {});

// docs/specs/006-document/per-tab-storage.md: a tab loading for the first time (opened, or swept in by search or
// Plan) lands in every undo snapshot rather than clearing the history, so loading never loses an undo step.
describe('usePerTabLoad keeps the undo history', () => {
  it('puts a loaded tab into the present and every snapshot, and leaves an edited copy alone', async () => {
    const placeholder = (id: string): Tab => ({ id, name: id, elements: [] });
    const drawn: Tab = {
      id: 't1',
      name: 't1',
      elements: [{ id: 'e1', type: 'text', x: 0, y: 0, width: 10, height: 10 } as never],
    };
    let history: History = {
      past: [[placeholder('t1'), placeholder('t2')]],
      present: [drawn, placeholder('t2')],
      future: [] as Tab[][],
      depth: 1,
      branch: 0,
    };
    apiLoadTab.mockResolvedValue({
      ...placeholder('t2'),
      elements: [{ id: 'e2', type: 'text', x: 0, y: 0, width: 10, height: 10 }],
    });
    const hook = renderHook(() =>
      usePerTabLoad({
        hydrated: true,
        documentId: 'd1',
        activeId: 't2',
        selfId: 'me',
        sessionShareCode: null,
        sessionTabScope: null,
        tabsRef: { current: history.present },
        loadedTabIdsRef: { current: new Set(['t1']) },
        setLoadedTabIds: vi.fn(),
        setTabLoadErrors: vi.fn(),
        retryNonce: 0,
        lastSavedTabsRef: { current: [...history.present] },
        applyLoaded: (apply) => {
          history = historyApplyRemoteOp(history, apply);
        },
        noteChangesetSeen: vi.fn(),
      }),
    );
    await flush();
    expect(history.past).toHaveLength(1);
    expect(history.present.find((t) => t.id === 't2')!.elements).toHaveLength(1);
    expect(rebasedSnapshot(history, 'past', 0).find((t) => t.id === 't2')!.elements).toHaveLength(
      1,
    );
    // The drawn tab keeps its own content in the present, and its empty undo state stays as it was.
    expect(history.present.find((t) => t.id === 't1')).toBe(drawn);
    expect(rebasedSnapshot(history, 'past', 0).find((t) => t.id === 't1')!.elements).toHaveLength(
      0,
    );
    hook.unmount();
  });
});
