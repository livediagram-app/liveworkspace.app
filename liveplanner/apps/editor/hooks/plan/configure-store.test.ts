// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  configurableKind,
  setConfiguring,
  useConfigurableBoard,
  useConfigurableTarget,
  useConfiguring,
  useConfiguringHere,
  useRegisterConfigurable,
} from './configure-store';

// docs/specs/026-plan/configure.md "Where it opens": the tab's surface registers itself while someone who may configure
// it has it on screen, and the cluster's Configure tool opens and closes Configure over it.
afterEach(() => act(() => setConfiguring(false)));

describe('the Configure store', () => {
  it('holds the registered surface while it is on, and clears it after', () => {
    const board = renderHook(() => useConfigurableBoard());
    expect(board.result.current).toBeNull();
    const reg = renderHook(({ on }) => useRegisterConfigurable('board', 'b1', on), {
      initialProps: { on: true },
    });
    expect(board.result.current).toBe('b1');
    expect(configurableKind()).toBe('board');
    reg.rerender({ on: false });
    expect(board.result.current).toBeNull();
    expect(configurableKind()).toBeNull();
  });

  it('names a sheet, a form or a dashboard by kind, and no board then', () => {
    const target = renderHook(() => useConfigurableTarget());
    const board = renderHook(() => useConfigurableBoard());
    const reg = renderHook(() => useRegisterConfigurable('sheet', 's1', true));
    expect(target.result.current).toEqual({ kind: 'sheet', id: 's1' });
    expect(board.result.current).toBeNull();
    reg.unmount();
  });

  it('leaves a newer surface registered when an older one unmounts', () => {
    const board = renderHook(() => useConfigurableBoard());
    const first = renderHook(() => useRegisterConfigurable('board', 'b1', true));
    const second = renderHook(() => useRegisterConfigurable('board', 'b2', true));
    first.unmount();
    expect(board.result.current).toBe('b2');
    second.unmount();
  });

  it('opens Configure over its own surface only, and closes it when the surface goes', () => {
    const reg = renderHook(() => useRegisterConfigurable('form', 'f1', true));
    const here = renderHook(() => useConfiguringHere('form', 'f1'));
    const other = renderHook(() => useConfiguringHere('sheet', 'f1'));
    act(() => setConfiguring(true));
    expect(here.result.current).toBe(true);
    expect(other.result.current).toBe(false);
    const open = renderHook(() => useConfiguring());
    reg.unmount();
    expect(open.result.current).toBe(false);
  });

  it('opens and closes Configure, telling only on a change', () => {
    let renders = 0;
    const open = renderHook(() => {
      renders++;
      return useConfiguring();
    });
    expect(open.result.current).toBe(false);
    act(() => setConfiguring(true));
    expect(open.result.current).toBe(true);
    const seen = renders;
    act(() => setConfiguring(true));
    expect(renders).toBe(seen);
    act(() => setConfiguring(false));
    expect(open.result.current).toBe(false);
  });
});
