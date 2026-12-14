// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  emptyCardDismissed,
  restoreEmptyCard,
  subscribeEmptyCardDismissed,
} from '../canvas/empty-card-dismissed';
import { closeStartsOnReplacedTabs, replacementTabIds } from './replaced-tab-starts';

// livediagram/docs/specs/007-editor/start-diagramming.md "When it shows": a tab list that takes every saved tab away
// closes the new tabs' starts for the session.
const tabs = (...ids: string[]) => ids.map((id) => ({ id }));
const keysOf = (id: string) => [`${id}:a`, `${id}:b`];

afterEach(() => {
  for (const id of ['tab-1', 'x']) keysOf(id).forEach(restoreEmptyCard);
  localStorage.clear();
});

describe('replacementTabIds', () => {
  it('names the tabs that arrived in place of every saved one', () => {
    expect(replacementTabIds(tabs('linked'), tabs('tab-1'))).toEqual(['tab-1']);
    expect(replacementTabIds(tabs('a', 'b'), tabs('x', 'y'))).toEqual(['x', 'y']);
  });

  it('names none while a saved tab is kept, or before anything was saved', () => {
    expect(replacementTabIds(tabs('a', 'linked'), tabs('a', 'tab-1'))).toEqual([]);
    expect(replacementTabIds(tabs('a'), tabs('a'))).toEqual([]);
    expect(replacementTabIds([], tabs('tab-1'))).toEqual([]);
  });

  it('stays linear on a long list', () => {
    const saved = tabs(...Array.from({ length: 20_000 }, (_, i) => `s${i}`));
    const list = tabs(...Array.from({ length: 20_000 }, (_, i) => `n${i}`));
    expect(cpuMsOf(() => replacementTabIds(saved, list))).toBeLessThan(cpuBudgetMs(50));
  });
});

describe('closeStartsOnReplacedTabs', () => {
  it("closes every key of each replacement's start, for this session only, and tells the readers", () => {
    let told = 0;
    const off = subscribeEmptyCardDismissed(() => told++);
    closeStartsOnReplacedTabs(tabs('linked'), tabs('tab-1'), keysOf);
    off();
    expect(keysOf('tab-1').every(emptyCardDismissed)).toBe(true);
    expect(told).toBe(2);
    expect(localStorage.length).toBe(0);
  });

  it('closes nothing for a list that keeps a saved tab', () => {
    closeStartsOnReplacedTabs(tabs('a'), tabs('a', 'x'), keysOf);
    expect(keysOf('x').some(emptyCardDismissed)).toBe(false);
  });

  it('tells the readers once however often a key is closed', () => {
    closeStartsOnReplacedTabs(tabs('linked'), tabs('tab-1'), keysOf);
    let told = 0;
    const off = subscribeEmptyCardDismissed(() => told++);
    closeStartsOnReplacedTabs(tabs('linked'), tabs('tab-1'), keysOf);
    off();
    expect(told).toBe(0);
  });
});
