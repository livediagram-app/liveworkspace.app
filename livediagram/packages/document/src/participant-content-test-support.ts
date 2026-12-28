// What the participant content rule's tests share (participant-content.test.ts, participant-content-maps.test.ts):
// the two people, the elements and the tab they change, and an op that must be applied.
import type { Element, Tab } from './index';
import type { ParticipantOpResult } from './participant-content';

export const ME = 'a'.repeat(32);
export const THEM = 'b'.repeat(32);
export const box = { x: 10, y: 20, width: 120, height: 80 };
export type Endpoint = { kind: string; elementId?: string; anchor?: unknown };

export const sticky = (id: string, extra: Record<string, unknown> = {}): Element => ({
  id,
  type: 'sticky',
  ...box,
  label: 'Went well',
  fillColor: '#fef08a',
  ...extra,
});
export const shape = (id: string, extra: Record<string, unknown> = {}): Element =>
  ({
    id,
    type: 'shape',
    shape: 'rectangle',
    ...box,
    label: 'Column',
    ...extra,
  }) as unknown as Element;
export const table = (id: string): Element => ({
  id,
  type: 'table',
  ...box,
  cells: [
    ['a', 'b'],
    ['c', 'd'],
  ],
});

export function tabOf(elements: Element[], extra: Partial<Tab> = {}): Tab {
  return { id: 't1', name: 'Retro', elements, ...extra };
}

export function applied(r: ParticipantOpResult) {
  if (r.result !== 'applied') throw new Error(`refused: ${r.reason}`);
  return r;
}
