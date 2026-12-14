// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCardHold } from './useCardHold';
import { WRITE_HOLD_MAX_MS } from '@/lib/card-lock';

// docs/specs/012-collaboration/README.md "The card lock": what this person says they hold, and whether the card
// they have open is theirs to change.
type Props = {
  openItemId: string | null;
  draggingId: string | null;
  locks: ReadonlyMap<string, unknown>;
  writing: boolean;
};

function setup(initial: Partial<Props> = {}) {
  const publish = vi.fn();
  const props: Props = {
    openItemId: null,
    draggingId: null,
    locks: new Map(),
    writing: false,
    ...initial,
  };
  const hook = renderHook(
    (p: Props) =>
      useCardHold({
        openItemId: p.openItemId,
        draggingId: p.draggingId,
        canEditCards: true,
        locks: p.locks,
        isWriting: () => p.writing,
        publish,
      }),
    { initialProps: props },
  );
  return { publish, hook, props };
}

describe('useCardHold', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('holds an open card to edit, and to read when somebody else held it first', () => {
    const { publish, hook, props } = setup({ openItemId: 'c1' });
    expect(publish).toHaveBeenLastCalledWith('c1', 'edit');
    expect(hook.result.current.editing).toBe(true);
    // A peer's later hold never takes it from us.
    hook.rerender({ ...props, openItemId: 'c1', locks: new Map([['c1', 1]]) });
    expect(hook.result.current.editing).toBe(true);
    // Another card, already held: opens to read, and edits once they let go.
    const locks = new Map([['c2', 1]]);
    hook.rerender({ ...props, openItemId: 'c2', locks });
    expect(hook.result.current.editing).toBe(false);
    expect(publish).toHaveBeenLastCalledWith('c2', 'view');
    hook.rerender({ ...props, openItemId: 'c2', locks: new Map() });
    expect(hook.result.current.editing).toBe(true);
  });

  it('keeps a closed card held while its change is on the way, then lets go', () => {
    const { publish, hook, props } = setup({ openItemId: 'c1', writing: true });
    hook.rerender({ ...props, openItemId: null, writing: true });
    expect(publish).toHaveBeenLastCalledWith('c1', 'edit');
    hook.rerender({ ...props, openItemId: null, writing: false });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(publish).toHaveBeenLastCalledWith(null, 'view');
  });

  it('lets go of a change that never lands at the cap', () => {
    const { publish, hook, props } = setup({ openItemId: 'c1', writing: true });
    hook.rerender({ ...props, openItemId: null, writing: true });
    act(() => {
      vi.advanceTimersByTime(WRITE_HOLD_MAX_MS + 300);
    });
    expect(publish).toHaveBeenLastCalledWith(null, 'view');
  });

  it('says a drag over everything else', () => {
    const { publish, hook, props } = setup({ openItemId: 'c1' });
    hook.rerender({ ...props, openItemId: 'c1', draggingId: 'c2' });
    expect(publish).toHaveBeenLastCalledWith('c2', 'drag');
  });
});
