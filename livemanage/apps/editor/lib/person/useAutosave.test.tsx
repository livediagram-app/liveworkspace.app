// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAutosave, type SaveAnswer, type Saved } from './useAutosave';

const saved = (value: string, version: number): SaveAnswer<string> => ({
  ok: true,
  saved: { value, version },
});
const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const start = (save: (value: string, version: number) => Promise<SaveAnswer<string>>) =>
  renderHook(({ server }: { server: Saved<string> }) => useAutosave(server, save), {
    initialProps: { server: { value: 'a', version: 1 } },
  });

describe('saving as it is typed', () => {
  it('waits for typing to stop, then saves the last of it once', async () => {
    const save = vi.fn((value: string, version: number) =>
      Promise.resolve(saved(value, version + 1)),
    );
    const { result } = start(save);
    act(() => result.current.change('ab'));
    await settle(500);
    act(() => result.current.change('abc'));
    await settle(799);
    expect(save).not.toHaveBeenCalled();
    await settle(1);
    expect(save.mock.calls).toEqual([['abc', 1]]);
    expect(result.current.state).toBe('saved');
  });

  it('saves again what was typed during a save, on the version that came back', async () => {
    let answer: (a: SaveAnswer<string>) => void = () => {};
    const save = vi
      .fn<(value: string, version: number) => Promise<SaveAnswer<string>>>()
      .mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
      .mockImplementation((value, version) => Promise.resolve(saved(value, version + 1)));
    const { result } = start(save);
    act(() => result.current.change('b'));
    await settle(800);
    act(() => result.current.change('c'));
    await act(async () => answer(saved('b', 2)));
    await settle(800);
    expect(save.mock.calls).toEqual([
      ['b', 1],
      ['c', 2],
    ]);
    expect(result.current.value).toBe('c');
  });

  it('saves the last moment’s typing when it closes', async () => {
    const save = vi.fn((value: string, version: number) =>
      Promise.resolve(saved(value, version + 1)),
    );
    const { result, unmount } = start(save);
    act(() => result.current.change('b'));
    unmount();
    await settle();
    expect(save).toHaveBeenCalledWith('b', 1);
  });

  it('shows a newer copy, but never over something unsaved', async () => {
    const save = vi.fn((value: string, version: number) =>
      Promise.resolve(saved(value, version + 1)),
    );
    const { result, rerender } = start(save);
    rerender({ server: { value: 'theirs', version: 2 } });
    expect(result.current.value).toBe('theirs');
    act(() => result.current.change('mine'));
    rerender({ server: { value: 'newer', version: 3 } });
    expect(result.current.value).toBe('mine');
  });
});

describe('when someone else saved first', () => {
  const conflicted = async () => {
    const save = vi
      .fn<(value: string, version: number) => Promise<SaveAnswer<string>>>()
      .mockResolvedValueOnce({
        ok: false,
        refusal: { status: 409, body: { error: 'conflict' } },
        current: { value: 'theirs', version: 7 },
      })
      .mockImplementation((value, version) => Promise.resolve(saved(value, version + 1)));
    const hook = start(save);
    act(() => hook.result.current.change('mine'));
    await settle(800);
    return { ...hook, save };
  };

  it('keeps what was typed and saves nothing until the writer chooses', async () => {
    const { result, save } = await conflicted();
    expect(result.current).toMatchObject({ state: 'conflict', value: 'mine' });
    await act(async () => expect(await result.current.flush()).toBe(false));
    expect(save).toHaveBeenCalledTimes(1);
  });
  it('saves mine over theirs when asked', async () => {
    const { result, save } = await conflicted();
    await act(async () => result.current.keepMine());
    expect(save).toHaveBeenLastCalledWith('mine', 7);
    expect(result.current.state).toBe('saved');
  });
  it('takes theirs when asked', async () => {
    const { result, save } = await conflicted();
    act(() => result.current.useTheirs());
    expect(result.current).toMatchObject({ state: 'saved', value: 'theirs' });
    expect(save).toHaveBeenCalledTimes(1);
  });
});

it('says why a save was refused and saves again on the next change', async () => {
  const save = vi
    .fn<(value: string, version: number) => Promise<SaveAnswer<string>>>()
    .mockResolvedValueOnce({ ok: false, refusal: { status: 413, body: { error: 'file_full' } } })
    .mockImplementation((value, version) => Promise.resolve(saved(value, version + 1)));
  const { result } = start(save);
  act(() => result.current.change('b'));
  await settle(800);
  expect(result.current).toMatchObject({ state: 'failed', refusal: { status: 413 } });
  act(() => result.current.change('c'));
  await settle(800);
  expect(result.current).toMatchObject({ state: 'saved', refusal: null });
});
