// An agent giving a form's sheet its headers while someone else changes the sheet (docs/specs/030-forms/forms.md "The
// header row"): nothing they typed is written over, and each header lands once.
import { describe, expect, it } from 'vitest';
import { topRowTexts, type FormSheetDestination } from '@liveplanner/forms';
import {
  applySheetWrite,
  NOBODY,
  sheetFromJson,
  sheetToJson,
  type SheetWrite,
} from '@liveplanner/sheets';
import { changeSheet } from '../sheets/change-sheet';
import { fakeApi } from '../testing/fake-api';
import { bugForm, formPlan, formTabBody } from '../testing/forms';
import { sheetJson, sheetServer, type SheetServer } from '../testing/sheets';
import { changeForm } from './form-calls';

const form = {
  ...bugForm(),
  sheet: { tabId: 'budget', sheetId: 'sheet_budget' } as FormSheetDestination,
};

// Someone types a header of their own where the form's new column would go (F1).
function typesNotes(server: SheetServer): void {
  const sheet = sheetFromJson(server.sheets[0]!);
  const [r] = sheet.layout.rows;
  const write: SheetWrite = {
    kind: 'cells',
    cells: [{ r: r!, c: sheet.layout.cols[5]!, i: { s: 'Notes' } }],
  };
  const { sheet: next } = applySheetWrite(sheet, write, { now: 0, by: NOBODY });
  server.sheets[0] = { ...sheetToJson(next), rev: sheet.rev + 1 };
}

const heads = (server: SheetServer) => {
  const sheet = sheetFromJson(server.sheets[0]!);
  return [...topRowTexts(sheet).get(sheet.layout.rows[0]!)!.values()];
};

async function agentAsks(meanwhile: (write: number, server: SheetServer) => void) {
  const server = sheetServer(
    'doc',
    [sheetJson({ id: 'sheet_budget', tabId: 'budget', title: 'Budget' })],
    { meanwhile },
  );
  const routes = new Proxy(server.routes, {
    has: (t, k: string) => k in t || k in own,
    get: (t, k: string) => own[k] ?? t[k],
  });
  const own: Record<string, unknown> = {
    '/projects/doc/plan': formPlan(),
    '/projects/doc/tabs/form': { tab: formTabBody(form) },
    '/projects/doc/tabs/budget': { tab: { id: 'budget', kind: 'sheet', elements: [], rev: 1 } },
    '/projects/doc/tabs/form/form': { rev: 8 },
    '/projects/doc/item-types': { ok: true },
  };
  const r = await changeForm(
    fakeApi(routes),
    'doc',
    undefined,
    [{ op: 'add_question', question: { type: 'email', prompt: 'Email' } }],
    'mcp',
  );
  return { server, r };
}

describe('an agent heading a sheet someone else is changing', () => {
  it.each([1, 2, 4, 6])(
    'keeps what they type just before write %i, and doubles no header',
    async (when) => {
      const { server, r } = await agentAsks((n, s) => n === when && typesNotes(s));
      expect(r).toMatchObject({ ok: true, made: [] });
      const seen = heads(server);
      expect(seen).toEqual(expect.arrayContaining(['Notes', 'Email']));
      expect(new Set(seen).size).toBe(seen.length);
    },
  );

  it('gives a header that landed before the sheet moved on its look all the same', async () => {
    const { server } = await agentAsks((n, s) => n === 3 && typesNotes(s));
    const sheet = sheetFromJson(server.sheets[0]!);
    const row = sheet.layout.rows[0]!;
    const [first] = sheet.layout.cols;
    expect(sheet.cells.get(`${row}:${first}`)?.format).toMatchObject({ b: true });
  });

  it('gives up on a sheet that never holds still, and says the first response writes them', async () => {
    const { server, r } = await agentAsks((_n, s) => {
      s.sheets[0] = { ...s.sheets[0]!, rev: s.sheets[0]!.rev + 1 };
    });
    expect(r.ok && r.made).toEqual(["the sheet's new columns are written by the first response"]);
    expect(server.writes).toHaveLength(5);
  });

  it('writes nothing worked out at a rev the sheet has left', async () => {
    const server = sheetServer('doc', [sheetJson({ id: 'sheet_1', tabId: 't', title: 'Costs' })]);
    const changes = [{ op: 'set' as const, at: 'A1', rows: [['x']] }];
    const done = await changeSheet(
      fakeApi(server.routes),
      'doc',
      { sheet: 'Costs', changes, atRev: 99 },
      'cli',
    );
    expect(done).toMatchObject({ applied: [], refusal: { code: 'sheet_busy' } });
    expect(server.writes).toEqual([]);
  });
});
