// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import type { MutableRefObject } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TRASH_STATUS, type Item } from '@liveplanner/items';
import { useArrivedCard } from './useArrivedCard';

// docs/specs/026-plan/plan-board.md "Its address" (Work Tracker 2123): a card opened by its address that can't be shown
// says so, and is never only the bare plan.
const item = (status: string): Item =>
  ({ id: 'c1', fields: { title: 'Fix login', status } }) as never;
const holding = (it?: Item) => new Map(it ? [[it.id, it]] : []);

type Props = {
  openItemId: string | null;
  items: ReadonlyMap<string, Item>;
  loaded: boolean;
  failed: boolean;
  tabScoped: boolean;
};

function setup(over: Partial<Props> = {}, arriving: string | null = 'c1') {
  const arrivingRef: MutableRefObject<string | null> = { current: arriving };
  const closeItem = vi.fn();
  const say = vi.fn();
  const initialProps: Props = {
    openItemId: 'c1',
    items: holding(),
    loaded: true,
    failed: false,
    tabScoped: false,
    ...over,
  };
  const hook = renderHook((p: Props) => useArrivedCard({ ...p, arrivingRef, closeItem, say }), {
    initialProps,
  });
  return { ...hook, props: initialProps, arrivingRef, closeItem, say };
}

describe('useArrivedCard', () => {
  it.each(['doing', 'done'])('leaves a card in %s open and says nothing', (status) => {
    const { closeItem, say } = setup({ items: holding(item(status)) });
    expect(closeItem).not.toHaveBeenCalled();
    expect(say).not.toHaveBeenCalled();
  });

  it('says a card that no longer exists was deleted, and closes it', () => {
    const { closeItem, say, arrivingRef } = setup();
    expect(say.mock.calls).toEqual([['This card was deleted']]);
    expect(closeItem).toHaveBeenCalledOnce();
    expect(arrivingRef.current).toBeNull();
  });

  it('says where a card in the Trash is', () => {
    const { closeItem, say } = setup({ items: holding(item(TRASH_STATUS)) });
    expect(say.mock.calls).toEqual([['This card was deleted. It’s in the plan’s Trash.']]);
    expect(closeItem).toHaveBeenCalledOnce();
  });

  it('says a link sharing one tab can’t open a card it does not show', () => {
    const { say } = setup({ tabScoped: true });
    expect(say.mock.calls).toEqual([['You can’t open this card from this link']]);
  });

  it('waits for the cards to be read afresh, then says it once', () => {
    // The kept copy still held the card; the fresh read does not.
    const { rerender, props, closeItem, say, arrivingRef } = setup({
      loaded: false,
      items: holding(item('doing')),
    });
    arrivingRef.current = null; // the address was written while the kept copy showed it
    expect(say).not.toHaveBeenCalled();
    rerender({ ...props, loaded: true, items: holding() });
    rerender({ ...props, loaded: true, items: holding() });
    expect(say).toHaveBeenCalledTimes(1);
    expect(closeItem).toHaveBeenCalledTimes(1);
  });

  it('says so when the cards could not be read', () => {
    const { closeItem, say } = setup({ loaded: false, failed: true });
    expect(say.mock.calls).toEqual([['Couldn’t load this card. Reload the page to try again.']]);
    expect(closeItem).toHaveBeenCalledOnce();
  });

  it('says nothing of a card opened from the plan, or one deleted after it was shown', () => {
    const fromPlan = setup({}, null);
    expect(fromPlan.say).not.toHaveBeenCalled();
    const shown = setup({ items: holding(item('doing')) });
    shown.arrivingRef.current = null;
    shown.rerender({ ...shown.props, items: holding() });
    expect(shown.say).not.toHaveBeenCalled();
  });
});
