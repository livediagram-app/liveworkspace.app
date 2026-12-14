// @vitest-environment jsdom
// docs/specs/007-editor/describe-a-document.md "Build" and "Varied": two pages asked at a time, each told the layouts
// used so far; a page that takes a layout made beside it asked again once; pages kept by their row's words; the
// first refusal stopping the rest; a cancel.
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DocumentPageDraft, DraftOutline } from '@livedocuments/api-schema';
import { BUILD_AT_ONCE, rowKey, useDocumentBuild, type AskPage } from './useDocumentBuild';

const outline = (n: number): DraftOutline => ({
  title: 'T',
  summary: '',
  style: 'strategy',
  rows: Array.from({ length: n }, (_, i) => ({ title: `Row ${i}`, points: [] })),
});
const laid = (layout: string): DocumentPageDraft => ({
  draft: { kind: 'layout', layout, label: layout, text: {} },
});

describe('useDocumentBuild', () => {
  it('asks two at a time, telling each the layouts used, and gives every page in row order', async () => {
    let running = 0;
    let most = 0;
    const ask = vi.fn<AskPage>(async (_o, i) => {
      running += 1;
      most = Math.max(most, running);
      await Promise.resolve();
      running -= 1;
      return laid(`l${i}`);
    });
    const { result } = renderHook(() => useDocumentBuild(ask));
    let end: Awaited<ReturnType<typeof result.current.build>> | null = null;
    await act(async () => {
      end = await result.current.build(outline(4));
    });
    expect(most).toBe(BUILD_AT_ONCE);
    expect(end).toEqual({ pages: ['l0', 'l1', 'l2', 'l3'].map(laid) });
    expect(ask.mock.calls[2]![2].length).toBeGreaterThan(0);
    expect(result.current.status).toEqual(['made', 'made', 'made', 'made']);
    expect(result.current.madeOf(outline(4))).toBe(4);
  });

  it('asks a page again, once, when it took a layout used beside it', async () => {
    const answers = ['same', 'same', 'other'];
    const ask = vi.fn<AskPage>(async () => laid(answers.shift() ?? 'last'));
    const { result } = renderHook(() => useDocumentBuild(ask));
    await act(async () => {
      await result.current.build(outline(2));
    });
    expect(ask).toHaveBeenCalledTimes(3);
  });

  it('keeps what was made: building again asks only for changed or missing rows', async () => {
    const ask = vi.fn<AskPage>(async (_o, i) => laid(`l${i}`));
    const { result } = renderHook(() => useDocumentBuild(ask));
    await act(async () => {
      await result.current.build(outline(3));
    });
    ask.mockClear();
    const changed = outline(3);
    changed.rows[1] = { title: 'New', points: ['x'] };
    await act(async () => {
      await result.current.build(changed);
    });
    expect(ask.mock.calls.map((c) => c[1])).toEqual([1]);
    expect(rowKey(changed.rows[1] ?? { title: '', points: [] })).toBe(
      JSON.stringify(['New', ['x']]),
    );
  });

  it('stops on the first refusal, stopping the request beside it', async () => {
    const signals: AbortSignal[] = [];
    const ask = vi.fn<AskPage>(
      (_o, i, _u, signal) =>
        new Promise((resolve, reject) => {
          signals.push(signal);
          if (i === 0) reject(new Error('refused'));
          signal.addEventListener('abort', () => reject(new Error('aborted')));
          if (i > 1) resolve(laid(`l${i}`));
        }),
    );
    const { result } = renderHook(() => useDocumentBuild(ask));
    let end: unknown = null;
    await act(async () => {
      end = await result.current.build(outline(4));
    });
    expect(end).toEqual({ error: new Error('refused') });
    expect(signals.every((s) => s.aborted)).toBe(true);
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it('a cancel ends the build as cancelled', async () => {
    const ask = vi.fn<AskPage>(
      (_o, _i, _u, signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const { result } = renderHook(() => useDocumentBuild(ask));
    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = result.current.build(outline(3));
    });
    let end: unknown = null;
    await act(async () => {
      result.current.cancel();
      end = await pending;
    });
    expect(end).toEqual({ cancelled: true });
  });
});
