import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@liveworkspace/document-model';
import { applyEditOperations } from './fixtures/engine';
import { applied, lines } from './fixtures/outcomes';
import type { EditOperation } from './types';

const box = (id: string, label: string, x: number, y = 0) =>
  ({ id, type: 'shape', shape: 'square', x, y, width: 140, height: 60, label }) as Element;
const badge = (over: object = {}) =>
  ({
    id: 'b1',
    type: 'shape',
    shape: 'badge',
    x: 120,
    y: -12,
    width: 40,
    height: 24,
    label: 'New',
    attachedTo: 'pay',
    attachAt: 'top-right',
    ...over,
  }) as Element;
const tabOf = (...elements: Element[]) => ({ id: 't', name: 'Tab', elements }) as Tab;
const tab = (...extra: Element[]) =>
  tabOf(box('pay', 'Pay', 0), box('ship', 'Ship', 300), badge(), ...extra);
const run = (operations: EditOperation[], on: Tab = tab()) => applyEditOperations(on, operations);
const at = (outcome: ReturnType<typeof run>, id: string) =>
  applied(outcome).tab.elements.find((el) => el.id === id);

describe('settleAttached', () => {
  it('carries a badge with the element an operation moves', () => {
    const outcome = run([{ op: 'move', target: 'pay', by: [0, 200] }]);
    expect(at(outcome, 'b1')).toMatchObject({ x: 120, y: 188, attachedTo: 'pay' });
    expect(lines(outcome)).toContain('» b1  +0,+200 (carried)');
  });

  it('removes a badge with its element, and lets go of an arrow drawn to the badge', () => {
    const arrow = {
      id: 'note',
      type: 'arrow',
      from: { kind: 'pinned', elementId: 'ship', anchor: 'w' },
      to: { kind: 'pinned', elementId: 'b1', anchor: 'e' },
    } as Element;
    const outcome = run([{ op: 'rm', target: 'pay' }], tab(arrow));
    expect(at(outcome, 'b1')).toBeUndefined();
    expect(lines(outcome)).toContain('- b1  badge "New" (pinned to pay)');
    expect(at(outcome, 'note')).toMatchObject({ to: { kind: 'free', x: 160, y: 0 } });
  });

  it('lets go of its element when an operation moves the badge away', () => {
    const moved = at(run([{ op: 'move', target: 'b1', by: [200, 200] }]), 'b1');
    expect(moved).toMatchObject({ x: 320, y: 188 });
    expect(moved).not.toHaveProperty('attachedTo');
  });

  it('leaves a mark no operation touched as it stands', () => {
    // One off its point, one naming nothing: a stored tab may hold either.
    const off = badge({ id: 'b2', y: 40 });
    const loose = badge({ id: 'b3', attachedTo: undefined });
    const outcome = run(
      [{ op: 'set', target: 'ship', fields: { label: 'Sent' } }],
      tab(off, loose),
    );
    expect(at(outcome, 'b2')).toBe(off);
    expect(at(outcome, 'b3')).toBe(loose);
  });

  it('gives a badge no place of its own in a layout', () => {
    const outcome = run(
      [{ op: 'layout', target: 'type:shape' }],
      tabOf(
        box('pay', 'Pay', 0),
        badge(),
        box('ship', 'Ship', 0, 200),
        box('bill', 'Bill', 0, 400),
      ),
    );
    const pay = at(outcome, 'pay') as { x: number; y: number };
    expect(at(outcome, 'b1')).toMatchObject({ x: pay.x + 120, y: pay.y - 12 });
    const alone = run(
      [{ op: 'layout', target: 'type:shape' }],
      tabOf(box('pay', 'Pay', 0), box('ship', 'Ship', 0, 200), box('bill', 'Bill', 0, 400)),
    );
    for (const id of ['pay', 'ship', 'bill']) expect(at(outcome, id)).toEqual(at(alone, id));
  });
});
