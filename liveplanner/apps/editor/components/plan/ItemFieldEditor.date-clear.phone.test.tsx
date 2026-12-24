// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import {
  ITEM_TYPES,
  requiredFieldEmptied,
  type Item,
  type ItemFieldValue,
  type ItemTypeDef,
} from '@liveplanner/items';
import { ItemFieldEditor, type ItemFieldContext } from './ItemFieldEditor';

// docs/specs/004-interface-design/date-fields.md "Clearing a date" (Work Tracker 2013): on an iPhone the system picker
// changes a date but never empties it, so a card's Start, Due and custom Date clear with their own Clear. At phone
// size (390px, a touch screen): set a date, then clear it with a tap, and the box never moves.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('./PlanContext', () => ({ usePlan: () => null }));

const TASK: ItemTypeDef = {
  ...ITEM_TYPES[1],
  id: 'release',
  label: 'Release',
  fields: ['title', 'status', 'start', 'due', 'f-launch', 'f-review'],
  custom: [
    { id: 'f-launch', label: 'Launch Date', kind: 'date', required: true },
    { id: 'f-review', label: 'Review', kind: 'date' },
  ],
};

const SAM = { id: 'p-sam', name: 'Sam Lee', color: '#2563eb' };
const make = (fields: Item['fields']): Item => ({
  id: 'item0001',
  type: 'release',
  key: 1,
  rank: 'i',
  fields: { title: 'Ship it', ...fields },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: SAM,
  updatedBy: SAM,
});

// A card whose saves land, as the panel's do, but for a required field, refused as the panel's wiring refuses it.
function Card({
  f,
  start,
  onSave,
}: {
  f: string;
  start: Item['fields'];
  onSave: (field: string, value: unknown) => void;
}) {
  const [item, setItem] = useState(() => make(start));
  const ctx: ItemFieldContext = {
    item,
    type: TASK,
    statuses: [],
    people: [],
    canEdit: true,
    labels: new Map(),
    onSave: (field: string, value: ItemFieldValue | undefined) => {
      onSave(field, value);
      if (requiredFieldEmptied(TASK, item.fields, field, value)) return Promise.resolve(false);
      setItem((it) => {
        const fields = { ...it.fields };
        if (value === undefined) delete fields[field];
        else fields[field] = value;
        return { ...it, fields };
      });
      return Promise.resolve(true);
    },
    onPatch: vi.fn(),
    onOpenItem: vi.fn(),
  };
  return <ItemFieldEditor f={f} ctx={ctx} />;
}

const tap = (el: HTMLElement) => {
  fireEvent.pointerDown(el, { pointerType: 'touch' });
  fireEvent.click(el, { detail: 1 });
};

beforeEach(() => {
  Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
  window.matchMedia = vi.fn((q: string) => ({
    matches: q.includes('pointer: coarse') || q.includes('max-width'),
    media: q,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
});
afterEach(cleanup);

describe.each([
  { f: 'due', name: 'Due' },
  { f: 'start', name: 'Start' },
  { f: 'f-review', name: 'Review' },
])('a card’s $name on a phone', ({ f, name }) => {
  it('is set, then cleared with a tap on Clear, in the same place', () => {
    const onSave = vi.fn();
    render(<Card f={f} start={{}} onSave={onSave} />);
    const input = document.getElementById(`item-item0001-${f}`) as HTMLInputElement;
    const clear = document.querySelector<HTMLButtonElement>(`button[aria-label="Clear ${name}"]`)!;
    // Nothing to clear yet: the button keeps its room, hidden.
    expect(clear.disabled).toBe(true);
    expect(clear.className).toContain('invisible');

    fireEvent.change(input, { target: { value: '2026-12-24' } });
    expect(onSave).toHaveBeenLastCalledWith(f, '2026-12-24');
    expect(screen.getByRole('button', { name: `Clear ${name}` })).toBe(clear);
    expect(clear.className).toMatch(/\btouch-target\b/);

    tap(clear);
    expect(onSave).toHaveBeenLastCalledWith(f, undefined);
    expect(input.value).toBe('');
    // The same box and button, in the same row: nothing moved.
    expect(document.getElementById(`item-item0001-${f}`)).toBe(input);
    expect(clear.parentElement).toBe(input.parentElement);
    expect(clear.disabled).toBe(true);
  });
});

describe('a required Date on a phone', () => {
  it('keeps its date when Clear is tapped, the panel saying why', () => {
    const onSave = vi.fn();
    render(<Card f="f-launch" start={{ 'f-launch': '2026-12-24' }} onSave={onSave} />);
    tap(screen.getByRole('button', { name: 'Clear Launch Date' }));
    expect(onSave).toHaveBeenLastCalledWith('f-launch', undefined);
    expect(
      requiredFieldEmptied(TASK, { 'f-launch': '2026-12-24' }, 'f-launch', undefined)?.label,
    ).toBe('Launch Date');
    expect((document.getElementById('item-item0001-f-launch') as HTMLInputElement).value).toBe(
      '2026-12-24',
    );
  });
});
