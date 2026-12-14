import { describe, expect, it } from 'vitest';
import type { Element } from '@liveworkspace/element-model/element';
import {
  ALIGN_ITEMS,
  ALIGN_SHORTCUT_SECTION,
  ALIGN_TELEMETRY,
  alignActionForKey,
  alignChoices,
  alignCommands,
  alignedElements,
  alignKeys,
  alignSelectedIds,
  alignTelemetryType,
} from './align-actions';

// liveworkspace/docs/specs/011-workbench/align-and-distribute.md.
const sq = (id: string, x: number, y: number): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width: 100,
  height: 100,
});
const at = (els: Element[], id: string) => els.find((e) => e.id === id) as { x: number; y: number };

describe('alignChoices', () => {
  it('offers Align from two, or one on a page, and Distribute from three', () => {
    expect(alignChoices(0)).toEqual({ align: false, distribute: false, toPage: false });
    expect(alignChoices(1).align).toBe(false);
    expect(alignChoices(1, true)).toEqual({ align: true, distribute: false, toPage: true });
    expect(alignChoices(2)).toEqual({ align: true, distribute: false, toPage: false });
    expect(alignChoices(3, true)).toEqual({ align: true, distribute: true, toPage: false });
  });
});

describe('alignedElements', () => {
  const els = [sq('a', 0, 0), sq('b', 300, 50), sq('c', 700, 10)];
  const ids = new Set(['a', 'b', 'c']);
  it('aligns, distributes, and names what moved', () => {
    const top = alignedElements(els, ids, { kind: 'align', edge: 'top' }, new Set());
    expect(els.map((e) => at(top.elements, e.id).y)).toEqual([0, 0, 0]);
    expect([...top.movedIds].sort()).toEqual(['b', 'c']);
    const spread = alignedElements(els, ids, { kind: 'distribute', axis: 'horizontal' }, new Set());
    expect(at(spread.elements, 'b').x).toBe(350);
  });

  it('aligns one element to a target box, and hands back the board when nothing moves', () => {
    const one = alignedElements(els, new Set(['a']), { kind: 'align', edge: 'right' }, new Set(), {
      x: 0,
      y: 0,
      width: 400,
      height: 400,
    });
    expect(at(one.elements, 'a').x).toBe(300);
    const none = alignedElements(els, ids, { kind: 'align', edge: 'left' }, new Set(['b', 'c']));
    expect(none.elements).toBe(els);
    expect(none.movedIds.size).toBe(0);
  });
});

describe('ALIGN_ITEMS', () => {
  it('gives every action a distinct key and a telemetry type', () => {
    const keys = ALIGN_ITEMS.map((i) => alignKeys(i).join(''));
    expect(new Set(keys).size).toBe(ALIGN_ITEMS.length);
    expect(keys).toEqual(['⌥A', '⌥H', '⌥D', '⌥W', '⌥V', '⌥S', '⌥⇧H', '⌥⇧V']);
    for (const { action } of ALIGN_ITEMS) {
      expect(ALIGN_TELEMETRY[action.kind === 'align' ? action.edge : action.axis]).toBeTruthy();
    }
    expect(alignTelemetryType({ kind: 'distribute', axis: 'vertical' })).toBe(
      'DistributeVertically',
    );
    expect(ALIGN_SHORTCUT_SECTION.rows.map((r) => r.label)).toEqual(
      ALIGN_ITEMS.map((i) => i.label),
    );
  });
});

describe('alignSelectedIds', () => {
  it('reads the multi-selection, else the one selected', () => {
    expect([
      ...alignSelectedIds({ selectedId: 'a', multiSelectedIds: new Set(['b', 'c']) }),
    ]).toEqual(['b', 'c']);
    expect([...alignSelectedIds({ selectedId: 'a', multiSelectedIds: new Set() })]).toEqual(['a']);
    expect(alignSelectedIds({ selectedId: null, multiSelectedIds: new Set() }).size).toBe(0);
  });
});

describe('alignCommands', () => {
  it('lists what the selection offers, by the menus names', () => {
    expect(alignCommands({ align: false })).toEqual([]);
    const two = alignCommands({ align: true });
    expect(two.map((c) => c.name)).toEqual([
      'Align Left',
      'Align Centre',
      'Align Right',
      'Align Top',
      'Align Middle',
      'Align Bottom',
    ]);
    const three = alignCommands({ align: true, distribute: true });
    expect(three.at(-1)).toMatchObject({
      id: 'distribute-vertical',
      name: 'Distribute Vertically',
      action: { kind: 'distribute', axis: 'vertical' },
    });
    const page = alignCommands({ align: true, toPage: true, distribute: true });
    expect(page).toHaveLength(6);
    expect(page[1]).toMatchObject({ id: 'align-centre', name: 'Align Centre to Page' });
    expect(page[1]!.keywords).toContain('center');
  });
});

// "Keys".
describe('alignActionForKey', () => {
  const key = (code: string, more: Partial<KeyboardEvent> = {}) => ({
    code,
    altKey: true,
    shiftKey: false,
    metaKey: false,
    ctrlKey: false,
    ...more,
  });

  it('reads Alt with A, H, D, W, V, S as the six aligns', () => {
    expect(alignActionForKey(key('KeyA'))).toEqual({ kind: 'align', edge: 'left' });
    expect(alignActionForKey(key('KeyH'))).toEqual({ kind: 'align', edge: 'centre' });
    expect(alignActionForKey(key('KeyD'))).toEqual({ kind: 'align', edge: 'right' });
    expect(alignActionForKey(key('KeyW'))).toEqual({ kind: 'align', edge: 'top' });
    expect(alignActionForKey(key('KeyV'))).toEqual({ kind: 'align', edge: 'middle' });
    expect(alignActionForKey(key('KeyS'))).toEqual({ kind: 'align', edge: 'bottom' });
  });

  it('reads Alt+Shift with H and V as Distribute', () => {
    expect(alignActionForKey(key('KeyH', { shiftKey: true }))).toEqual({
      kind: 'distribute',
      axis: 'horizontal',
    });
    expect(alignActionForKey(key('KeyV', { shiftKey: true }))).toEqual({
      kind: 'distribute',
      axis: 'vertical',
    });
    expect(alignActionForKey(key('KeyA', { shiftKey: true }))).toBeNull();
  });

  it('leaves plain keys, Cmd, Ctrl and AltGr alone', () => {
    expect(alignActionForKey(key('KeyA', { altKey: false }))).toBeNull();
    expect(alignActionForKey(key('KeyA', { metaKey: true }))).toBeNull();
    expect(alignActionForKey(key('KeyA', { ctrlKey: true }))).toBeNull();
    expect(
      alignActionForKey({ ...key('KeyA'), getModifierState: (k: string) => k === 'AltGraph' }),
    ).toBeNull();
    expect(alignActionForKey(key('KeyQ'))).toBeNull();
  });
});
