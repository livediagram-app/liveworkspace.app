import { describe, expect, it } from 'vitest';
import { createImage, createPinnedArrow, createShape } from './factories';
import type { Element } from './index';
import { applyMindMoves, planMindGrowth } from './mind-grow';
import { createFlowchartStart } from './flowchart';
import { addFlowchartLane, applyFlowchartStep, planFlowchartStep } from './flowchart-grow';
import {
  applyParticipantOp,
  MIND_GROW_PX_PER_CHAR,
  participantTabChange,
} from './participant-content';
import { ME, type Endpoint, sticky, tabOf, applied } from './participant-content-test-support';

// The participant content rule on mind maps, flowcharts and images (docs/specs/013-workspace/share-roles.md "What a
// Participant changes"). The rest is participant-content.test.ts.
describe('mind maps and images (docs/specs/013-workspace/share-roles.md)', () => {
  const node = (id: string, parent: string | undefined, x: number, y: number): Element => ({
    ...createShape('mind-node', x, y),
    id,
    label: id,
    ...(parent ? { mindParentId: parent } : {}),
  });
  const map = (): Element[] => [
    node('root', undefined, 0, 0),
    node('c1', 'root', 400, 0),
    { ...createPinnedArrow('root', 'e', 'c1', 'w'), id: 'a1' },
  ];

  it('grows a branch, re-laying the nodes someone else added', () => {
    const before = tabOf(map());
    const plan = planMindGrowth(before.elements, 'root', 'child', { node: 'n2', arrow: 'a2' });
    if (!plan || !plan.arrow) throw new Error('no plan');
    const elements = [
      ...applyMindMoves(before.elements, plan.moves, plan.reanchored),
      plan.node,
      plan.arrow,
    ];
    const allowed = participantTabChange(before, tabOf(elements), ME);
    expect(allowed).not.toBeNull();
    const added = allowed!.elements.filter((e) => (e as { addedBy?: string }).addedBy === ME);
    expect(added.map((e) => e.id).sort()).toEqual(['a2', 'n2']);
  });

  it('refuses a mind node with no branch to grow from, and an arrow off the map', () => {
    const tab = tabOf(map());
    const loose = node('n9', undefined, 0, 400);
    expect(applyParticipantOp(tab, { kind: 'add', element: loose, at: 3 }, ME).result).toBe(
      'refused',
    );
    const stray = { ...createPinnedArrow('root', 'e', 's1', 'w'), id: 'a9' } as Element;
    const withSticky = tabOf([...map(), sticky('s1')]);
    expect(applyParticipantOp(withSticky, { kind: 'add', element: stray, at: 4 }, ME).result).toBe(
      'refused',
    );
  });

  it("moves anyone's mind node and turns a connector's faces, never its ends or its size", () => {
    const tab = tabOf(map());
    const moved = { ...map()[1]!, x: 420, y: 90, width: 999 } as Element;
    const r = applied(applyParticipantOp(tab, { kind: 'update', element: moved }, ME));
    expect(r.tab.elements[1]).toMatchObject({
      x: 420,
      y: 90,
      width: (map()[1] as { width: number }).width,
    });
    const arrow = map()[2] as Element & { from: Endpoint; to: Endpoint };
    const turned = {
      ...arrow,
      from: { ...arrow.from, anchor: 's' },
      to: { kind: 'pinned', elementId: 'root', anchor: 'n' },
    } as Element;
    const t = applied(applyParticipantOp(tab, { kind: 'update', element: turned }, ME));
    expect((t.tab.elements[2] as { from: Endpoint }).from.anchor).toBe('s');
    expect((t.tab.elements[2] as { to: Endpoint }).to).toEqual(arrow.to);
  });

  // docs/specs/009-elements/mind-node.md "A node grows to fit its label": writing a longer label on anyone's node
  // grows it in the same change, which must land whole; a taller node with no new words is still a resize.
  it("writes on anyone's mind node and lets it grow to fit, never resizing it otherwise", () => {
    const before = tabOf(map());
    const c1 = map()[1] as Element & { height: number };
    const relabelled = { ...c1, label: 'A much longer idea', height: c1.height + 24 } as Element;
    const allowed = participantTabChange(before, tabOf([map()[0]!, relabelled, map()[2]!]), ME);
    expect(allowed?.elements[1]).toMatchObject({
      label: 'A much longer idea',
      height: c1.height + 24,
    });
    const stretched = { ...c1, height: c1.height + 24 } as Element;
    expect(participantTabChange(before, tabOf([map()[0]!, stretched, map()[2]!]), ME)).toBeNull();
    const shrunk = { ...c1, label: 'x', height: c1.height - 10 } as Element;
    expect(participantTabChange(before, tabOf([map()[0]!, shrunk, map()[2]!]), ME)).toBeNull();
    // Grown, but only as far as its label could need: one changed letter never stretches it 10 million px.
    // The room's op lands it at the ceiling; a whole-tab change asking past it does not land at all.
    const stretchedFar = { ...c1, label: 'Ab', height: 1e7 } as Element;
    const capped = applied(
      applyParticipantOp(before, { kind: 'update', element: stretchedFar }, ME),
    );
    expect(capped.tab.elements[1]).toMatchObject({
      label: 'Ab',
      height: c1.height + 2 * MIND_GROW_PX_PER_CHAR,
    });
    expect(
      participantTabChange(before, tabOf([map()[0]!, stretchedFar, map()[2]!]), ME),
    ).toBeNull();
  });

  it('keeps what it added addable: its connector stays on the map, its node stays one', () => {
    const own = { ...createPinnedArrow('root', 'e', 'c1', 'w'), id: 'a2', addedBy: ME };
    const tab = tabOf([...map(), sticky('s1'), own]);
    const repointed = { ...own, to: { kind: 'pinned', elementId: 's1', anchor: 'w' } };
    expect(
      applyParticipantOp(tab, { kind: 'update', element: repointed as Element }, ME),
    ).toMatchObject({ result: 'refused', reason: 'not-holdable' });
  });

  it("adds an image, and swaps the picture on and resizes anyone's image, never restyling it", () => {
    const tab = tabOf([]);
    const img = { ...createImage(0, 0), id: 'i1' } as Element;
    expect(applied(applyParticipantOp(tab, { kind: 'add', element: img, at: 0 }, ME)).changed).toBe(
      true,
    );
    const theirs = tabOf([{ ...img, imageId: 'old' } as Element]);
    const swapped = {
      ...img,
      imageId: 'new',
      naturalWidth: 640,
      naturalHeight: 480,
      width: 5,
      objectFit: 'cover',
    };
    const r = applied(
      applyParticipantOp(theirs, { kind: 'update', element: swapped as Element }, ME),
    );
    expect(r.tab.elements[0]).toMatchObject({
      imageId: 'new',
      naturalWidth: 640,
      width: 5,
    });
    expect(r.tab.elements[0]).not.toHaveProperty('objectFit');
  });
});

describe('removing mind nodes (docs/specs/013-workspace/share-roles.md)', () => {
  const node = (id: string, parent?: string): Element => ({
    ...createShape('mind-node', 0, 0),
    id,
    ...(parent ? { mindParentId: parent } : {}),
  });
  const line = { ...createPinnedArrow('root', 'e', 'kid', 'w'), id: 'a1' } as Element;

  it("removes anyone's mind node and its connector together, never anyone's other arrow", () => {
    const before = tabOf([node('root'), node('kid', 'root'), line, sticky('s1')]);
    const after = tabOf([node('root'), sticky('s1')]);
    expect(participantTabChange(before, after, ME)).not.toBeNull();
    const stray = { ...createPinnedArrow('root', 'e', 's1', 'w'), id: 'a2' } as Element;
    const withStray = tabOf([node('root'), sticky('s1'), stray]);
    expect(applyParticipantOp(withStray, { kind: 'remove', id: 'a2' }, ME)).toMatchObject({
      result: 'refused',
      reason: 'not-own',
    });
  });
});

describe('flowcharts (docs/specs/009-elements/flowchart.md "Share roles")', () => {
  const chart = (): Element[] => {
    const start = { ...createFlowchartStart(0, 0), id: 'start', flowchartId: 'start' };
    return [start];
  };

  it('grows a step, laying out the steps and lanes someone else added', () => {
    const laned = addFlowchartLane(
      applyFlowchartStep(
        chart(),
        planFlowchartStep(chart(), 'start', 'next', { step: 'p1', connector: 'c1' })!,
      ),
      'start',
      ['l1', 'l2'],
    );
    const before = tabOf(laned);
    const plan = planFlowchartStep(laned, 'p1', 'next', { step: 'p2', connector: 'c2' })!;
    const allowed = participantTabChange(before, tabOf(applyFlowchartStep(laned, plan)), ME);
    expect(allowed).not.toBeNull();
    const added = allowed!.elements.filter((e) => (e as { addedBy?: string }).addedBy === ME);
    expect(added.map((e) => e.id).sort()).toEqual(['c2', 'p2']);
  });

  it('refuses a step in no chart on the tab, and an arrow from a step to anything else', () => {
    const tab = tabOf([...chart(), sticky('s1')]);
    const stray = { ...createFlowchartStart(0, 400), id: 'x', flowchartId: 'elsewhere' } as Element;
    expect(applyParticipantOp(tab, { kind: 'add', element: stray, at: 2 }, ME).result).toBe(
      'refused',
    );
    const arrow = { ...createPinnedArrow('start', 's', 's1', 'n'), id: 'a9' } as Element;
    expect(applyParticipantOp(tab, { kind: 'add', element: arrow, at: 2 }, ME).result).toBe(
      'refused',
    );
  });

  it("moves anyone's step and resizes a chart's lane, never retyping a step", () => {
    const start = chart()[0]!;
    const lane = { ...createShape('lane', 0, 0), id: 'l1', flowchartId: 'start' } as Element;
    const tab = tabOf([start, lane]);
    const moved = { ...start, x: 300, y: 40, shape: 'diamond' } as Element;
    const r = applied(applyParticipantOp(tab, { kind: 'update', element: moved }, ME));
    expect(r.tab.elements[0]).toMatchObject({ x: 300, y: 40, shape: 'stadium' });
    const grown = { ...lane, width: 1400, height: 260 } as Element;
    const g = applied(applyParticipantOp(tab, { kind: 'update', element: grown }, ME));
    expect(g.tab.elements[1]).toMatchObject({ width: 1400, height: 260 });
  });

  it("never removes someone else's step", () => {
    const tab = tabOf(chart());
    expect(applyParticipantOp(tab, { kind: 'remove', id: 'start' }, ME).result).toBe('refused');
  });
});
