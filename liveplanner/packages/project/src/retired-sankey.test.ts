// A Plan tab holds no Sankey diagram (docs/specs/009-elements/sankey.md "Stored Sankeys"): a stored one is dropped
// on the way in, so the tab still loads, and an arrow pinned to it keeps its place as a free end.
import { describe, expect, it } from 'vitest';
import { createPinnedArrow } from './factories';
import { createShape } from './shape-factory';
import { migrateIncomingTab, migrateStoredTab } from './stored-tab';
import { dropRetiredSankeys } from './retired-sankey';
import { isValidTab } from './validate';
import type { Element, Tab } from './index';

const box = { ...createShape('square', 0, 0), id: 'box', x: 0, y: 0, width: 100, height: 60 };
// As a former editor stored it: the kind and its flows, which no liveplanner type names any more.
const sankey = {
  ...createShape('square', 0, 0),
  id: 'sk',
  shape: 'sankey',
  x: 300,
  y: 0,
  width: 200,
  height: 100,
  sankeyFlows: [{ from: 'Salary', to: 'Budget', value: 3 }],
} as unknown as Element;
const arrow = { ...createPinnedArrow('box', 'e', 'sk', 'w'), id: 'ar' } as Element;

const tabOf = (elements: Element[]): Tab => ({ id: 't', name: 'T', elements });

describe('a stored Sankey', () => {
  it('is dropped, and the tab still loads and validates', () => {
    const tab = migrateStoredTab(tabOf([box, sankey, arrow]));
    expect(tab.elements.map((e) => e.id)).toEqual(['box', 'ar']);
    expect(isValidTab(tab)).toBe(true);
  });

  it('frees an arrow end pinned to it where it was drawn, and keeps the other end pinned', () => {
    const [, kept] = dropRetiredSankeys([box, sankey, arrow]);
    expect(kept).toMatchObject({ id: 'ar', from: { kind: 'pinned', elementId: 'box' } });
    expect(kept).toMatchObject({ to: { kind: 'free', x: 300, y: 50 } });
  });

  it('is dropped from a tab that arrives from outside (a peer, a file)', () => {
    const tab = migrateIncomingTab(tabOf([box, sankey])) as Tab;
    expect(tab.elements.map((e) => e.id)).toEqual(['box']);
    expect(isValidTab(tab)).toBe(true);
  });

  it('leaves a tab with none as it was', () => {
    const elements = [box, { ...arrow, to: { kind: 'free', x: 1, y: 1 } } as Element];
    expect(dropRetiredSankeys(elements)).toBe(elements);
  });
});
