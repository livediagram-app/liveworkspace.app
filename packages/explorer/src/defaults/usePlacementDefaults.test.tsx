// The page's copy of the default folders (usePlacementDefaults.ts): a change the index refuses takes back itself alone.
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { IndexClient } from '@liveworkspace/index-client';
import { usePlacementDefaults } from './usePlacementDefaults';

const KEY = 'liveplanner';

async function store() {
  const answers: { ok: () => void; no: () => void }[] = [];
  const hold = () =>
    new Promise<void>((resolve, reject) =>
      answers.push({ ok: resolve, no: () => reject(new Error('refused')) }),
    );
  const client = {
    listPlacementDefaults: () => Promise.resolve({ defaults: [{ key: KEY, folderId: 'f1' }] }),
    setPlacementDefault: hold,
    clearPlacementDefault: hold,
  } as unknown as IndexClient;
  const { result } = renderHook(() => usePlacementDefaults(client, vi.fn()));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  return { answers, set: (id: string) => act(() => void result.current.set(KEY, id)), result };
}

describe('usePlacementDefaults', () => {
  it('keeps the newer folder when the older choice is refused after it was taken', async () => {
    const { answers, set, result } = await store();
    set('f2');
    set('f3');
    await act(async () => answers[1]!.ok());
    await act(async () => answers[0]!.no());
    expect(result.current.defaults.get(KEY)).toBe('f3');
  });

  it('goes back to the first folder when both choices are refused', async () => {
    const { answers, set, result } = await store();
    set('f2');
    set('f3');
    await act(async () => answers[1]!.no());
    expect(result.current.defaults.get(KEY)).toBe('f2');
    await act(async () => answers[0]!.no());
    expect(result.current.defaults.get(KEY)).toBe('f1');
  });
});
