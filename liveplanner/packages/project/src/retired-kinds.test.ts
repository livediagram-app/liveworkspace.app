// A Plan tab holds none of the diagram kinds Plan has no (docs/specs/009-elements/retired-kinds.md): a stored one is
// dropped on the way in, so the tab still loads, an arrow pinned to it keeps its place as a free end, and a
// flowchart's fields come off the plain shapes they tagged.
import { describe, expect, it } from 'vitest';
import { createPinnedArrow } from './factories';
import { createShape } from './shape-factory';
import { migrateIncomingElements, migrateIncomingTab, migrateStoredTab } from './stored-tab';
import { RETIRED_KINDS, dropRetiredKinds } from './retired-kinds';
import { SHAPE_KINDS, isValidTab } from './validate';
import type { Element, Tab } from './index';

const box = { ...createShape('square', 0, 0), id: 'box', x: 0, y: 0, width: 100, height: 60 };
// As the diagram editor stored it: the kind and its own fields, which no liveplanner type names any more.
const retired = (kind: string, id = `r-${kind}`): Element =>
  ({
    ...createShape('square', 0, 0),
    id,
    shape: kind,
    x: 300,
    y: 0,
    width: 200,
    height: 100,
    conceptRows: [{ label: 'A' }],
    checklistItems: [{ text: 'x', done: false }],
    sequenceParticipants: [{ id: 'a', label: 'A' }],
  }) as unknown as Element;
const arrowTo = (id: string, to: string) =>
  ({ ...createPinnedArrow('box', 'e', to, 'w'), id }) as Element;

const tabOf = (elements: Element[]): Tab => ({ id: 't', name: 'T', elements });

describe('the retired kinds', () => {
  it('are no shape kind of liveplanner', () => {
    expect([...RETIRED_KINDS].filter((k) => SHAPE_KINDS.has(k))).toEqual([]);
  });

  it.each([...RETIRED_KINDS])(
    'a stored %s is dropped, and its tab still loads and validates',
    (kind) => {
      const tab = migrateStoredTab(tabOf([box, retired(kind, 'gone'), arrowTo('ar', 'gone')]));
      expect(tab.elements.map((e) => e.id)).toEqual(['box', 'ar']);
      expect(isValidTab(tab)).toBe(true);
    },
  );

  it('drops every retired kind from one tab at once', () => {
    const all = [...RETIRED_KINDS].map((k) => retired(k));
    const tab = migrateStoredTab(tabOf([box, ...all]));
    expect(tab.elements.map((e) => e.id)).toEqual(['box']);
    expect(isValidTab(tab)).toBe(true);
  });

  it('frees an arrow end pinned to one where it was drawn, and keeps the other end pinned', () => {
    const [, kept] = dropRetiredKinds([box, retired('mind-node', 'gone'), arrowTo('ar', 'gone')]);
    expect(kept).toMatchObject({ id: 'ar', from: { kind: 'pinned', elementId: 'box' } });
    expect(kept).toMatchObject({ to: { kind: 'free', x: 300, y: 50 } });
  });

  it('takes the flowchart fields off a plain shape and keeps the shape', () => {
    const step = { ...box, flowchartId: 'f1', flowDirection: 'down', flowLaneId: 'l1' } as Element;
    const [kept] = dropRetiredKinds([step]);
    expect(kept).toEqual(box);
    expect(isValidTab(migrateStoredTab(tabOf([step])))).toBe(true);
  });

  it('is dropped from a tab that arrives from outside (a peer, a file)', () => {
    const tab = migrateIncomingTab(tabOf([box, retired('card')])) as Tab;
    expect(tab.elements.map((e) => e.id)).toEqual(['box']);
    expect(isValidTab(tab)).toBe(true);
  });

  it('is dropped from pasted elements', () => {
    expect(migrateIncomingElements([box, retired('sequence')]).map((e) => e.id)).toEqual(['box']);
  });

  it('leaves a tab with none as it was', () => {
    const elements = [
      box,
      { ...arrowTo('ar', 'box'), to: { kind: 'free', x: 1, y: 1 } } as Element,
    ];
    expect(dropRetiredKinds(elements)).toBe(elements);
    const tab = tabOf(elements);
    expect(migrateStoredTab(tab).elements).toBe(elements);
  });
});
