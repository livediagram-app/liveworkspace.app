// The pins store (liveworkspace/docs/specs/004-index/one-explorer.md "Pinned"): changes show at once, and one the index
// refuses takes back itself alone, whatever else was pinned or unpinned meanwhile.
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { IndexClient, Item } from '@liveworkspace/index-client';
import { makeItem } from '../../test/fakeClient';
import { PinsProvider, usePins } from './pins';

type Answer = { ok: (value?: unknown) => void; no: () => void };

function store(first: Item[] | null) {
  const calls: Record<string, Answer> = {};
  const hold = (name: string) =>
    new Promise<unknown>((resolve, reject) => {
      calls[name] = { ok: resolve, no: () => reject(new Error('refused')) };
    });
  const client = {
    pinItem: (id: string) => hold(`pin ${id}`),
    unpinItem: (id: string) => hold(`unpin ${id}`),
    orderPins: () => hold('order'),
    listPins: () => hold('list'),
  } as unknown as IndexClient;
  const toast = { show: vi.fn(), error: vi.fn() };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <PinsProvider client={client} toast={toast as never}>
      {children}
    </PinsProvider>
  );
  const { result } = renderHook(() => usePins(), { wrapper });
  if (first) act(() => result.current.seed(first));
  return { calls, toast, pins: () => result.current };
}

describe('usePins', () => {
  const [a, b, c] = [makeItem(1), makeItem(2), makeItem(3)];

  it('takes back a refused pin alone, keeping one made after it', async () => {
    const { calls, pins } = store([a]);
    act(() => pins().pin(b));
    act(() => pins().pin(c));
    await act(async () => calls[`pin ${c.id}`]!.ok());
    expect(pins().ids).toEqual([a.id, b.id, c.id]);
    await act(async () => calls[`pin ${b.id}`]!.no());
    expect(pins().ids).toEqual([a.id, c.id]);
  });

  it('puts a refused unpin back without undoing the unpin after it', async () => {
    const { calls, pins } = store([a, b, c]);
    act(() => pins().unpin(a));
    act(() => pins().unpin(b));
    await act(async () => calls[`unpin ${b.id}`]!.ok());
    await act(async () => calls[`unpin ${a.id}`]!.no());
    expect(pins().ids).toEqual([a.id, c.id]);
  });

  it('puts the order back, not the pins, when only the order is refused', async () => {
    const { calls, pins } = store([a, b]);
    act(() => pins().reorder([b.id, a.id]));
    act(() => pins().pin(c));
    expect(pins().ids).toEqual([b.id, a.id, c.id]);
    await act(async () => calls[`pin ${c.id}`]!.ok());
    await act(async () => calls['order']!.no());
    expect(pins().ids).toEqual([a.id, b.id, c.id]);
  });

  it('learns what is pinned from a first read that lands while a pin is still out', async () => {
    const { calls, pins } = store(null);
    act(() => pins().ensure());
    await act(async () => {});
    act(() => pins().pin(c));
    await act(async () => calls['list']!.ok({ pins: [a, b] }));
    await act(async () => calls[`pin ${c.id}`]!.ok());
    expect(pins().ids).toEqual([a.id, b.id, c.id]);
  });

  // Work Tracker 2086: with Pinned taken off Home nothing on screen would show a new pin.
  it('says where to see a pin made while Pinned is off Home, and nothing while it is on', async () => {
    const { calls, pins, toast } = store([]);
    act(() => pins().pin(a));
    await act(async () => calls[`pin ${a.id}`]!.ok());
    expect(toast.show).not.toHaveBeenCalled();
    const add = vi.fn();
    act(() => pins().tellHome({ shown: false, add }));
    act(() => pins().pin(b));
    // Only once the index has it.
    expect(toast.show).not.toHaveBeenCalled();
    await act(async () => calls[`pin ${b.id}`]!.ok());
    expect(toast.show).toHaveBeenLastCalledWith(`Pinned ${b.title}. Pinned isn’t on your Home.`, {
      action: { label: 'Add Pinned', run: add },
    });
    act(() => pins().replace(c, b.id));
    await act(async () => calls[`pin ${c.id}`]!.ok());
    expect(toast.show).toHaveBeenCalledTimes(2);
  });

  it('learns it from the index away from Home, where there is no Home to put it on', async () => {
    const { calls, pins, toast } = store(null);
    act(() => pins().ensure());
    await act(async () => {});
    await act(async () => calls['list']!.ok({ pins: [], onHome: false }));
    act(() => pins().pin(a));
    await act(async () => calls[`pin ${a.id}`]!.ok());
    expect(toast.show).toHaveBeenLastCalledWith(
      `Pinned ${a.title}. Add the Pinned widget to Home to see it.`,
    );
  });
});
