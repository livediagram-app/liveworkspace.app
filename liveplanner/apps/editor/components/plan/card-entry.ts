// A board's title box (docs/specs/026-plan/plan-board.md "Add a card", Work Tracker 1642): the type a cell's box starts
// with, the title it saves, what a key does in it, and what its type chip reads. Pure, so the rules are tested without
// a board.
import {
  defaultStatusOf,
  typeAllowsStatus,
  type ItemTypeDef,
  type LaneHead,
} from '@liveplanner/items';
import { hasTemplates, type NewCard } from './card-template-start';

// The column's type: the first the board takes whose Default State is the column's status, else the first that uses
// the status, else the board's first. Undefined only on a board that takes no type.
export function entryDefaultType(
  types: readonly ItemTypeDef[],
  status: string,
): ItemTypeDef | undefined {
  return (
    types.find((t) => defaultStatusOf(t) === status) ??
    types.find((t) => typeAllowsStatus(t, status)) ??
    types[0]
  );
}

// The type a cell's box starts with: in a row (or Rows section) by Type, that row's, so the card lands in the row it was
// added in; anywhere else the column's.
export function entryCellType(
  types: readonly ItemTypeDef[],
  status: string,
  lane: Pick<LaneHead, 'field' | 'value'> | undefined,
): ItemTypeDef | undefined {
  const row = lane?.field === 'type' ? types.find((t) => t.id === lane.value) : undefined;
  return row ?? entryDefaultType(types, status);
}

// The title a box saves: one line (a pasted line break is a space), trimmed; '' when there is nothing but space.
export function entryTitle(raw: string): string {
  return raw.replace(/[\r\n]+/g, ' ').trim();
}

// What a key does in the box: Enter adds and keeps it open, Shift+Enter adds and opens the card, Escape closes it.
// A keyboard composing text (an IME) keeps its Enter.
export type EntryKey = 'add' | 'open' | 'cancel';
export function entryKey(e: {
  key: string;
  shiftKey: boolean;
  isComposing?: boolean;
  keyCode?: number;
}): EntryKey | null {
  // keyCode 229: a composing keyboard's Enter, on a browser that does not set isComposing.
  if (e.isComposing || e.keyCode === 229) return null;
  if (e.key === 'Escape') return 'cancel';
  if (e.key === 'Enter') return e.shiftKey ? 'open' : 'add';
  return null;
}

// Whether the box's type chip is a button: there is another type, or a template, to pick.
export function entryChoosable(types: readonly ItemTypeDef[]): boolean {
  return types.length > 1 || types.some(hasTemplates);
}

// What the type chip names: the type ("Bug"), with its template once one is picked ("Bug · Crash").
export function entryChipLabel(type: ItemTypeDef, start: NewCard | undefined): string {
  const template = start?.template
    ? type.templates?.find((t) => t.id === start.template)
    : undefined;
  return template ? `${type.label} · ${template.name}` : type.label;
}

// The title box's type chip in a narrow box: below 13rem (208 px) of box width its name gives way to the type's small
// card. A slot board's column draws the box about 160 px wide, where the name would be cut to "T…"; a board column
// (about 250 px) and a phone's keep it. The name stays for assistive technology and names the chip's hover card.
export const ENTRY_NARROW_NAME = '@max-[13rem]/entry:sr-only';
export const ENTRY_CHIP_HINT = 'Switch the type, or start from a card template, before adding.';
export const ENTRY_LABEL_HINT = 'The type this board adds.';
