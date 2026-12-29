import { describe, expect, it } from 'vitest';
import {
  activeComponentSessions,
  deriveComponentFromSession,
  endBrokenSessions,
  finishComponentEdit,
  isEditedInstance,
  sessionMembers,
  startComponentEdit,
  sessionChangeOnto,
  stampSessionMembers,
  withSessionsAsDrawn,
  withSessionsFolded,
} from './component-session';
import { applyComponentPatch } from './component-patch';
import { duplicateElements } from './duplicate';
import { pageCopySet } from './page-content';
import { arrow, box, instanceOf, navMain } from './components.test.fixtures';
import {
  createShape,
  settleChips,
  type ArrowElement,
  type Element,
  type ShapeElement,
} from './index';
import type { CanvasComponent } from './components';

const main = navMain();

describe('the edit session', () => {
  it('starts: the instance hidden, the main after it as marked plain elements without overrides', () => {
    const inst = instanceOf(main, {
      width: 400,
      height: 80,
      componentOverrides: { brand: { label: 'X' } },
    });
    const els: Element[] = [box('inst-bar', 0, 0), inst];
    const out = startComponentEdit(els, 'inst', main, 'me');
    expect(activeComponentSessions(out).map((e) => e.id)).toEqual(['inst']);
    const members = sessionMembers(out, 'inst');
    expect(members.map((m) => m.id)).toEqual(['inst-bar-2', 'inst-brand', 'inst-icon']);
    expect(members[1]).toMatchObject({
      label: 'Acme',
      componentMember: { instanceId: 'inst', elementId: 'brand' },
    });
    expect(members[0]).toMatchObject({ x: 100, y: 50, width: 400, height: 80 });
    expect(startComponentEdit(out, 'inst', main, 'me')).toBe(out);
    expect(startComponentEdit(els, 'nope', main, 'me')).toBe(els);
  });

  it("never fades the main with the instance's opacity, however many sessions it goes through", () => {
    let current = main;
    for (let round = 0; round < 2; round++) {
      const inst = instanceOf(current, { opacity: 0.5 });
      const started = startComponentEdit([inst], 'inst', current, 'me');
      // The members are the main: drawn unfaded.
      expect(sessionMembers(started, 'inst').every((m) => m.opacity === undefined)).toBe(true);
      current = deriveComponentFromSession(started, 'inst', current, 2)!;
    }
    expect(current.elements.every((e) => e.opacity === undefined)).toBe(true);
  });

  it('lets go of a badge put on something outside the session, which would carry it off in the next one', () => {
    const inst = instanceOf(main);
    const started = startComponentEdit([box('far', 900, 900), inst], 'inst', main, 'me');
    const badge = {
      ...createShape('badge', 0, 0),
      id: 'bd',
      x: 880,
      y: 890,
      label: 'New',
      attachedTo: 'far',
      attachAt: 'top-left',
      componentMember: { instanceId: 'inst', elementId: 'bd' },
    } as ShapeElement;
    const derived = deriveComponentFromSession([...started, badge], 'inst', main, 2)!;
    const kept = derived.elements.find((e) => e.id === 'bd') as ShapeElement;
    expect(kept.label).toBe('New');
    expect(kept.attachedTo).toBeUndefined();
    expect(kept.attachAt).toBeUndefined();
  });

  it("keeps a pointer note's tip through a session at another scale", () => {
    const note = box('note', 0, 0, 50, 30, { shape: 'pointer-note', pointerTip: { x: 50, y: 60 } });
    const small = { ...main, width: 100, height: 100, elements: [note] };
    const inst = instanceOf(small, { width: 200, height: 200 });
    const started = startComponentEdit([inst], 'inst', small, 'me');
    expect(sessionMembers(started, 'inst')[0]).toMatchObject({ pointerTip: { x: 100, y: 120 } });
    const derived = deriveComponentFromSession(started, 'inst', small, 2)!;
    expect(derived.elements[0]).toMatchObject({ pointerTip: { x: 50, y: 60 } });
  });

  it('stamps elements added during the one session open', () => {
    const started = startComponentEdit([instanceOf(main)], 'inst', main, 'me');
    const added = [
      ...started,
      box('new', 0, 0),
      { id: 'img', type: 'image', x: 0, y: 0, width: 1, height: 1, imageId: null } as Element,
    ];
    const out = stampSessionMembers(started, added, 'me');
    expect(out.find((e) => e.id === 'new')!.componentMember).toEqual({
      instanceId: 'inst',
      elementId: 'new',
    });
    expect(out.find((e) => e.id === 'img')!.componentMember).toBeUndefined();
    expect(stampSessionMembers(started, started, 'me')).toBe(started);
    // Someone else's add during it stays theirs (a Participant's would be refused by the room, marked).
    expect(stampSessionMembers(started, added, 'other')).toBe(added);
    const none = [box('a', 0, 0)];
    expect(stampSessionMembers([], none, 'me')).toBe(none);
  });

  it('derives the main from its members, back in the frame at the instance scale', () => {
    const inst = instanceOf(main, { width: 400, height: 80 });
    let els = startComponentEdit([box('outside', 0, 0), inst], 'inst', main, 'me');
    // Move the brand, add a joined arrow and one pinned outside, and a new attached chip.
    els = els.map((e) => (e.id === 'inst-brand' ? { ...e, x: (e as ShapeElement).x + 20 } : e));
    els = [
      ...els,
      {
        ...arrow(
          'ar',
          { kind: 'pinned', elementId: 'inst-bar', anchor: 'e' },
          { kind: 'pinned', elementId: 'outside', anchor: 'w' },
        ),
        curveOffset: { dx: 4, dy: 4 },
        elbowOffset: { dx: 2, dy: 2 },
        curvePoints: [{ dx: 2, dy: 2 }],
        componentMember: { instanceId: 'inst', elementId: 'ar' },
      },
      {
        ...arrow(
          'ar2',
          { kind: 'on-arrow', arrowId: 'ar', t: 0.5 },
          { kind: 'free', x: 140, y: 90 },
        ),
        componentMember: { instanceId: 'inst', elementId: 'ar2' },
      },
      {
        ...arrow(
          'ar3',
          { kind: 'on-arrow', arrowId: 'elsewhere', t: 0.5 },
          { kind: 'free', x: 100, y: 50 },
        ),
        componentMember: { instanceId: 'inst', elementId: 'ar3' },
      },
      {
        ...box('chip', 100, 50, 4, 4),
        attachedTo: 'inst-bar',
        componentMember: { instanceId: 'inst', elementId: 'chip' },
      },
    ];
    const derived = deriveComponentFromSession(els, 'inst', main, 9)!;
    expect(derived).toMatchObject({ width: 200, height: 40, updatedAt: 9 });
    expect(derived.elements.map((e) => e.id)).toEqual([
      'bar',
      'brand',
      'icon',
      'ar',
      'ar2',
      'ar3',
      'chip',
    ]);
    expect(derived.elements[1]).toMatchObject({ x: 20, y: 10 });
    expect(derived.elements[1]).not.toHaveProperty('componentMember');
    const ar = derived.elements[3] as ArrowElement;
    expect(ar.from).toEqual({ kind: 'pinned', elementId: 'bar', anchor: 'e' });
    expect(ar.to.kind).toBe('free');
    expect(ar.curveOffset).toEqual({ dx: 2, dy: 2 });
    expect(ar.elbowOffset).toEqual({ dx: 1, dy: 1 });
    expect(ar.curvePoints).toEqual([{ dx: 1, dy: 1 }]);
    const ar2 = derived.elements[4] as ArrowElement;
    expect(ar2.from).toEqual({ kind: 'on-arrow', arrowId: 'ar', t: 0.5 });
    expect(ar2.to).toEqual({ kind: 'free', x: 20, y: 20 });
    expect((derived.elements[5] as ArrowElement).from.kind).toBe('free');
    expect((derived.elements[6] as { attachedTo?: string }).attachedTo).toBe('bar');
  });

  it('derives nothing without members or an instance', () => {
    expect(deriveComponentFromSession([instanceOf(main)], 'inst', main, 1)).toBeNull();
    expect(deriveComponentFromSession([], 'inst', main, 1)).toBeNull();
  });

  it('finishes: members gone, the instance shown; with no members the instance goes too', () => {
    const started = startComponentEdit([instanceOf(main), box('keep', 0, 0)], 'inst', main, 'me');
    const done = finishComponentEdit(started, 'inst');
    expect(done.map((e) => e.id)).toEqual(['inst', 'keep']);
    expect(done[0]).not.toHaveProperty('componentEditBy');
    const emptied = started.filter((e) => !e.componentMember);
    expect(finishComponentEdit(emptied, 'inst').map((e) => e.id)).toEqual(['keep']);
  });

  it('ends a session the moment its last member is deleted, taking the instance with it', () => {
    const started = startComponentEdit([instanceOf(main), box('keep', 0, 0)], 'inst', main, 'me');
    expect(isEditedInstance(started[0]!)).toBe(true);
    expect(isEditedInstance(instanceOf(main))).toBe(false);
    expect(isEditedInstance(box('keep', 0, 0))).toBe(false);
    // One member deleted of several: the session stays.
    const members = sessionMembers(started, 'inst');
    const fewer = started.filter((e) => e.id !== members[0]!.id);
    expect(endBrokenSessions(started, fewer)).toBe(fewer);
    // The last one deleted: the instance goes too, nothing else changes.
    const emptied = started.filter((e) => !e.componentMember);
    expect(endBrokenSessions(fewer, emptied).map((e) => e.id)).toEqual(['keep']);
    // Its instance deleted, some members left where its page did not reach: they go too, nothing else changes.
    const orphaned = started.filter((e) => e.id !== 'inst');
    expect(endBrokenSessions(started, orphaned).map((e) => e.id)).toEqual(['keep']);
    // No session, or a session that never had members in the previous state (just started): left alone.
    const plain = [instanceOf(main), box('keep', 0, 0)];
    expect(endBrokenSessions(plain, plain)).toBe(plain);
    expect(endBrokenSessions(emptied, emptied)).toBe(emptied);
  });

  // Opening a session on a resized instance and closing it with no edit leaves the main as it was: the settle after
  // the start refits a badge to its text and renumbers a step's disc at the instance's scale.
  it('leaves a main holding a step number and a badge as it was (no edit made)', () => {
    const step = settleChips(
      [],
      [{ ...createShape('step', 0, 0), id: 'st', label: '1' }],
    )[0] as ShapeElement;
    const badge = settleChips(
      [],
      [{ ...createShape('badge', 0, 0), id: 'bd', x: 60, y: 0, label: 'New' }],
    )[0] as ShapeElement;
    const chips: CanvasComponent = {
      id: 'c',
      name: 'C',
      width: 200,
      height: 100,
      updatedAt: 1,
      elements: [step, badge],
    };
    const before: Element[] = [instanceOf(chips, { width: 400, height: 200 })];
    const started = startComponentEdit(before, 'inst', chips, 'me');
    const derived = deriveComponentFromSession(settleChips(before, started), 'inst', chips, 2)!;
    expect(derived.elements).toEqual(chips.elements);
  });

  // "Two people changing different elements of one main both keep their change": a live derive lays only the
  // session's own change over the main as it now is, never its old copy of an element a peer changed.
  it("keeps a peer's change to an element the session never touched", () => {
    const session = startComponentEdit([instanceOf(main)], 'inst', main, 'me');
    const first = main.elements[0] as ShapeElement;
    const fromPeer = applyComponentPatch(main, { upsert: [{ ...first, fillColor: '#ff0000' }] }, 5);
    // Nothing changed in the session: nothing to save.
    const same = deriveComponentFromSession(session, 'inst', fromPeer, 6)!;
    expect(sessionChangeOnto(fromPeer, main, same, 6)).toBeNull();
    // The session moves another element: that move lands, the peer's colour stays.
    const second = main.elements[1]!;
    const moved = session.map((e) =>
      e.componentMember?.elementId === second.id ? { ...e, x: (e as ShapeElement).x + 10 } : e,
    );
    const derived = deriveComponentFromSession(moved, 'inst', fromPeer, 7)!;
    const saved = sessionChangeOnto(fromPeer, main, derived, 7)!;
    expect((saved.elements[0] as ShapeElement).fillColor).toBe('#ff0000');
    expect((saved.elements[1] as ShapeElement).x).toBe((second as ShapeElement).x + 10);
  });

  it('copies an open session as its instance alone, so the component is never doubled', () => {
    const started = startComponentEdit([instanceOf(main)], 'inst', main, 'me');
    const all = new Set(started.map((e) => e.id));
    const { newElements } = duplicateElements(started, all, 500, 0);
    expect(newElements).toHaveLength(1);
    expect(isEditedInstance(newElements[0]!)).toBe(false);
    // The members alone are still copied, to join the session as new ones.
    const members = new Set(sessionMembers(started, 'inst').map((e) => e.id));
    expect(duplicateElements(started, members, 5, 5).newElements).toHaveLength(3);
    // A page's copy takes the same.
    expect([...pageCopySet(started, all)]).toEqual(['inst']);
    const folded = withSessionsFolded(started);
    expect(folded).toEqual([instanceOf(main)]);
    expect(withSessionsFolded(folded)).toBe(folded);
  });

  it('keeps an open session read from a file as it was drawn', () => {
    const started = startComponentEdit([instanceOf(main)], 'inst', main, 'me');
    const line = arrow(
      'line',
      { kind: 'pinned', elementId: 'inst', anchor: 'w' },
      { kind: 'free', x: 0, y: 0 },
    );
    const drawn = withSessionsAsDrawn([...started, line]);
    expect(drawn.map((e) => e.id)).toEqual(['inst-bar', 'inst-brand', 'inst-icon', 'line']);
    expect(drawn.some((e) => e.componentMember)).toBe(false);
    expect(drawn[3]).toMatchObject({ from: { kind: 'free', x: 100, y: 70 } });
    expect(withSessionsAsDrawn(drawn)).toBe(drawn);
  });

  it('lets go of what others put on a member once the session is done', () => {
    const started = startComponentEdit([instanceOf(main)], 'inst', main, 'me');
    const line = arrow(
      'line',
      { kind: 'free', x: 0, y: 0 },
      { kind: 'pinned', elementId: 'inst-icon', anchor: 'n' },
    );
    const badge = { ...createShape('badge', 260, 50), id: 'badge' } as ShapeElement;
    const held = { ...badge, attachedTo: 'inst-icon', attachAt: 'top-left' } as ShapeElement;
    const before = [...started, line, held];
    const done = finishComponentEdit(before, 'inst');
    expect(done.map((e) => e.id)).toEqual(['inst', 'line', 'badge']);
    // Freed where it was drawn: the icon's top middle.
    expect((done[1] as ArrowElement).to).toEqual({ kind: 'free', x: 280, y: 60 });
    // Still there after the settle that follows every commit, where a deleted host's marks go with it.
    expect(settleChips(before, done).some((e) => e.id === 'badge')).toBe(true);
    // Deleting the members ends the session the same way.
    const members = new Set(sessionMembers(before, 'inst').map((e) => e.id));
    const ended = endBrokenSessions(
      before,
      before.filter((e) => !members.has(e.id)),
    );
    expect(ended.map((e) => e.id)).toEqual(['line', 'badge']);
  });
});
