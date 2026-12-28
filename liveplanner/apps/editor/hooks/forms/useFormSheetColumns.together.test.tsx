// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FormDefinition } from '@liveplanner/forms';
import type { Tab } from '@liveplanner/project';
import {
  applySheetWrite,
  sheetToJson,
  type Cell,
  type Sheet,
  type SheetWrite,
} from '@liveplanner/sheets';
import type { SheetsBridge } from '@/hooks/sheets/useSheetsBridge';
import { SheetStore } from '@/components/sheets/sheet-store-client';
import { ApiError } from '@/lib/api/core';
import { FORM_COLUMNS_SYNC_MS } from './form-sheet-columns';
import { useFormSheetColumns } from './useFormSheetColumns';

// Two Editors with one Form tab open, each keeping its sheet's columns at the same moment (docs/specs/030-forms/
// forms.md "Columns before any response"), over one stored sheet and a sheet store each.

const stores = vi.hoisted(() => new Map<unknown, unknown>());
vi.mock('@/components/sheets/sheet-store-client', async (real) => ({
  ...(await real<object>()),
  sheetStoreOf: (bridge: unknown) => stores.get(bridge),
}));

const by = { id: 'a', name: 'A', color: '#000000' };
const ID = 'shtAAAAAA001';
let stored: Sheet;
// Each Editor reads the sheet as its tab opens, then again to write: those second reads are answered together, so both
// plan on the same sheet.
let together: number;
let waiting: number;
let gate: { open: () => void; opened: Promise<void> };
// What the next writes are answered with instead of being taken.
let refusals: ApiError[];

const apiOf = (reads = 0) => ({
  fetchSheets: async () => {
    const json = sheetToJson(stored);
    reads += 1;
    if (reads === 2) {
      waiting += 1;
      if (waiting === together) gate.open();
      await gate.opened;
    }
    return [json];
  },
  writeSheet: async (
    _s: unknown,
    _id: string,
    req: { write: SheetWrite; wid?: string; atRev?: number },
  ) => {
    const refused = refusals.shift();
    if (refused) throw refused;
    if (req.atRev !== undefined && req.atRev !== stored.rev)
      throw new ApiError('sheet write', 409, 'sheet_busy');
    const landed = applySheetWrite(stored, req.write, { now: 1, by });
    stored = landed.sheet;
    return { applied: landed.applied, rev: stored.rev, cells: [] };
  },
  createSheet: async () => sheetToJson(stored),
  deleteSheet: async () => {},
});

type Asked = { id: string; prompt: string };
const form = (questions: Asked[]): FormDefinition => ({
  v: 1,
  heading: 'Sign Up',
  sections: [{ id: 's-1', title: '', questions: questions.map((q) => ({ ...q, type: 'short' })) }],
  sheet: { tabId: 'stab', sheetId: ID },
});
const tabOf = (f: FormDefinition) =>
  ({ id: 'ftab', name: 'Sign Up', kind: 'form', elements: [], form: f }) as unknown as Tab;

const toast = vi.fn();
function editor(start: FormDefinition) {
  const bridge = {} as SheetsBridge;
  stores.set(
    bridge,
    new SheetStore({
      scope: { projectId: 'd1', ownerId: 'o', shareCode: null, tabId: null },
      self: () => by,
      locale: 'en-GB',
      pushUndo: () => {},
      toast,
      api: apiOf(),
      wait: (ms) => new Promise((done) => setTimeout(done, ms)),
    }),
  );
  let current = start;
  const save = (change: (f: FormDefinition) => FormDefinition) => {
    current = change(current);
    view.rerender({ tab: tabOf(current) });
  };
  const view = renderHook(
    ({ tab }: { tab: Tab }) =>
      useFormSheetColumns({ tab, canEdit: true, bridge, changeFormQuietly: save }),
    { initialProps: { tab: tabOf(start) } },
  );
  return {
    form: () => current,
    edit: (f: FormDefinition) => {
      current = f;
      view.rerender({ tab: tabOf(f) });
    },
    leave: () => view.unmount(),
  };
}
const flush = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const settled = async () => {
  for (let i = 0; i < 6; i += 1) await flush(FORM_COLUMNS_SYNC_MS);
};
const headers = () =>
  stored.layout.cols.map((c) => {
    const i = stored.cells.get(`raaa:${c}`)?.input;
    return i && 's' in i ? i.s : null;
  });

beforeEach(() => {
  vi.useFakeTimers();
  toast.mockClear();
  stores.clear();
  stored = {
    id: ID,
    tabId: 'stab',
    title: 'Responses',
    layout: { rows: ['raaa', 'rbbb'], cols: ['caaa'] },
    cells: new Map<string, Cell>(),
    rev: 0,
    createdAt: 1,
    updatedAt: 1,
    updatedBy: by,
  };
  waiting = 0;
  together = 2;
  refusals = [];
  let open = () => {};
  const opened = new Promise<void>((resolve) => (open = resolve));
  gate = { open, opened };
});
afterEach(() => vi.useRealTimers());

const NAME = { id: 'q-name', prompt: 'Name' };
const AGE = { id: 'q-age', prompt: 'Age' };
const TOWN = { id: 'q-town', prompt: 'Town' };

describe('two Editors keeping one sheet form’s columns', () => {
  it('gives the sheet each header once', async () => {
    const one = editor(form([NAME]));
    const two = editor(form([NAME]));
    await settled();
    expect(headers()).toEqual(['#', 'Submitted', 'Name']);
    expect(two.form().sheet!.columns).toEqual(one.form().sheet!.columns);
    expect(one.form().sheet!.columns!['q-name']).toBe(stored.layout.cols[2]);
    expect(toast).not.toHaveBeenCalled();
  });

  it('gives a question each just added its own column', async () => {
    const one = editor(form([NAME, AGE]));
    const two = editor(form([NAME, TOWN]));
    await settled();
    expect([...headers()].sort()).toEqual(['#', 'Age', 'Name', 'Submitted', 'Town']);
    expect(one.form().sheet!.columns!['q-age']).not.toBe(two.form().sheet!.columns!['q-town']);
  });

  it('sends the headers again after no answer, planned anew, and remembers their columns', async () => {
    together = 1;
    refusals = [new ApiError('sheet write', 0, null), new ApiError('sheet write', 503, null)];
    const one = editor(form([NAME]));
    await settled();
    expect(headers()).toEqual(['#', 'Submitted', 'Name']);
    expect(one.form().sheet!.columns!['q-name']).toBe(stored.layout.cols[2]);
    expect(toast).not.toHaveBeenCalled();
  });

  it('says a refusal once, and stops when the Form tab is left', async () => {
    together = 1;
    refusals = [new ApiError('sheet write', 413, 'sheet_full')];
    const refused = editor(form([NAME]));
    await settled();
    expect(toast).toHaveBeenCalledTimes(1);
    expect(refused.form().sheet!.columns).toBeUndefined();

    refusals = [new ApiError('sheet write', 0, null)];
    const left = editor(form([NAME]));
    await flush(FORM_COLUMNS_SYNC_MS + 100);
    left.leave();
    await settled();
    expect(refusals).toEqual([]);
    expect(headers()).toEqual([null]);
  });
});
