// Writing a form's change (form-calls.ts): card types first, then the form (a new Form tab by a changeset, an
// existing form through its route), then the headers of the sheets its responses go to, each only once every change
// has been checked.

import type { ApiClient } from '@liveworkspace/api-client';
import {
  CLIENT_HEADER,
  type ChangesetRequest,
  type ChangesetResponse,
  type ItemTypesRequest,
} from '@liveplanner/api-schema';
import {
  sheetColumnPlan,
  sheetHeaders,
  topRowTexts,
  type FormDefinition,
} from '@liveplanner/forms';
import { ITEM_TYPE_CATALOGUE_VERSION } from '@liveplanner/items';
import { changeBoard } from '../plan/change-board';
import { apiRefusalOf } from '../plan/api-refusal';
import { isCardTypesStale, itemTypesPath } from '../plan/plan-state';
import { columnLetters, sheetFromJson, type Sheet } from '@liveplanner/sheets';
import { changeSheet } from '../sheets/change-sheet';
import { readSheets } from '../sheets/sheet-state';
import type { SheetChange } from '../sheets/sheet-change-build';
import { tabPath } from '../verbs/shared';
import { type FormDraft } from './form-draft';
import type { Client } from './form-calls';

// --- Writing ----------------------------------------------------------------------------------------------------

export async function postChangeset(
  api: ApiClient,
  projectId: string,
  tabId: string,
  body: ChangesetRequest,
  client: Client,
): Promise<ChangesetResponse> {
  return api.json<ChangesetResponse>(`${tabPath(projectId, tabId)}/changesets`, {
    method: 'POST',
    headers: { [CLIENT_HEADER]: client },
    body: JSON.stringify(body),
  });
}

// The card types as the draft left them, saved at the revision read. Another change landing first is a stale
// refusal: the caller builds again from a fresh read.
export async function saveTypes(api: ApiClient, d: FormDraft): Promise<'saved' | 'stale'> {
  if (!d.typesChanged) return 'saved';
  const body: ItemTypesRequest = {
    itemTypes: { version: ITEM_TYPE_CATALOGUE_VERSION, types: d.types },
    expectedRev: d.world.itemTypesRev,
  };
  try {
    await api.json(itemTypesPath(d.world.projectId), {
      method: 'PUT',
      body: JSON.stringify(body),
    });
    return 'saved';
  } catch (err) {
    if (isCardTypesStale(err)) return 'stale';
    throw err;
  }
}

// A sheet form's sheet holds a header for every question, as a response would leave it, planned on the builder's
// `sheetColumnPlan` (docs/specs/030-forms/forms.md "The header row"): the sheet's header row found among its top rows
// (a template's head under its title, Contacts' on row 4), the form's remembered columns honoured, and the headers it
// lacks written on that row after its last header (bold), never over one, so the columns answers already fill keep
// their meaning. A question still reading "Untitled Question" gets no column, as in the builder. A new sheet also
// freezes its header row and takes its tab's name, so it reads as the form's before anyone answers. An Editor with the
// project open keeps the same headers, so each write lands only on the sheet it was planned on; one that has moved on is
// read and planned again, so what someone else typed meanwhile is found, never written over.
const HEADER_TRIES = 5;

async function syncSheetHeaders(
  api: ApiClient,
  d: FormDraft,
  sheetId: string,
  fresh: { title: string } | null,
  client: Client,
): Promise<void> {
  const added: string[] = [];
  for (let left = HEADER_TRIES; ; left--) {
    const sheet = await sheetById(api, d.world.projectId, sheetId);
    if (!sheet) throw new Error('no such sheet');
    const plan = headerChanges(d.form, sheet, added);
    if (fresh && sheet.title !== fresh.title)
      plan.changes.push({ op: 'rename', title: fresh.title });
    if (!plan.changes.length) break;
    const done = await changeSheet(
      api,
      d.world.projectId,
      { sheet: sheetId, changes: plan.changes, atRev: sheet.rev },
      client,
    );
    // The headers come first, one change each: those that landed are this form's, whatever stopped the rest.
    added.push(...plan.added.slice(0, done.applied.length));
    if (!done.refusal) break;
    // The sheet engine answers a refusal rather than throwing: a miss all the same.
    if (done.refusal.code !== 'sheet_busy' || left <= 1) throw new Error(done.refusal.message);
  }
  if (added.length && !fresh)
    d.lines.push(
      `added the sheet's column${added.length === 1 ? '' : 's'} ${added.map((m) => `"${m}"`).join(', ')}`,
    );
}

// The sheet by id, as the engine reads it (its layout ids and cells), or null when the plan has no such sheet.
async function sheetById(
  api: ApiClient,
  projectId: string,
  sheetId: string,
): Promise<Sheet | null> {
  const found = (await readSheets(api, projectId)).find((s) => s.id === sheetId);
  return found ? sheetFromJson(found) : null;
}

// The changes that give `sheet` (null: a new, empty sheet) the form's headers, from the plan the builder makes: each
// header cell a `set` by A1 (as text: a set reads text as typed, so "2024" would be a number and "=Score" a formula,
// and a response, which finds its column by a text header, would then add a second column; a leading ' keeps it
// text), the new ones bold and fitted, and the freeze a sheet given its first headers gets. `added`: the new headers. `mine`: headers an
// earlier try wrote before the sheet moved on, which still want their look.
export function headerChanges(
  form: Pick<FormDefinition, 'sections' | 'sheet'>,
  sheet: Pick<Sheet, 'layout' | 'cells'> | null,
  mine: readonly string[] = [],
): { changes: SheetChange[]; added: string[] } {
  const layout = sheet?.layout ?? { rows: [], cols: [] };
  const texts = sheet ? topRowTexts(sheet) : new Map<string, Map<string, string>>();
  const plan = sheetColumnPlan({
    form,
    layout,
    rowTexts: texts,
    columns: form.sheet?.columns,
    namedOnly: true,
  });
  // Every column id the plan may name, in sheet order: the sheet's, then any it inserts at the end.
  const cols = [...layout.cols];
  for (const ch of plan.changes) if (ch.k === 'insertCols') cols.push(...ch.ids);
  const row = plan.headerIndex + 1;
  const changes: SheetChange[] = [];
  const added: string[] = [];
  const bold: number[] = [];
  texts.get(layout.rows[plan.headerIndex] ?? '')?.forEach((text, col) => {
    if (mine.includes(text)) bold.push(layout.cols.indexOf(col));
  });
  // Given no renamed wording, the plan writes only the headers the sheet lacks: each one text, new and bold.
  for (const cell of plan.cells) {
    const header = (cell.i as { s: string }).s;
    const col = cols.indexOf(cell.c);
    changes.push({ op: 'set', at: `${columnLetters(col)}${row}`, rows: [[`'${header}`]] });
    added.push(header);
    bold.push(col);
  }
  if (bold.length) {
    const from = columnLetters(Math.min(...bold));
    const to = columnLetters(Math.max(...bold));
    changes.push({ op: 'format', range: `${from}${row}:${to}${row}`, format: { bold: true } });
    // Widths fitted to the headers, so a long question never runs over the column beside it.
    changes.push({ op: 'resize', cols: `${from}:${to}`, fit: true });
  }
  if (plan.changes.some((ch) => ch.k === 'freeze')) changes.push({ op: 'freeze', rows: 1 });
  return { changes, added };
}

const failureWords = (err: unknown): string => apiRefusalOf(err)?.message ?? 'the api failed.';

// The responses tabs a draft makes, after what the project holds (made already when a new project carried them),
// each new sheet given its headers; then the boards that now take the form's card type. The form itself has landed by
// now, so a failure here is a line of the answer, never the call's: sent again, add_form would make a second form.
export async function writeAround(
  api: ApiClient,
  d: FormDraft,
  client: Client,
  tabsMade: boolean,
  // The form as it was read, when it was changed: its sheet is synced only when a header is new to it.
  before: FormDefinition | null = null,
): Promise<string[]> {
  const made: string[] = [];
  for (const tab of d.newTabs) {
    const refused = tabsMade
      ? null
      : await postChangeset(
          api,
          d.world.projectId,
          tab.id,
          {
            replace: {
              elements: tab.elements,
              kind: tab.kind === 'sheet' ? 'sheet' : 'board',
              name: tab.name,
              ...(tab.theme ? { theme: tab.theme } : {}),
            },
            summary: `Add ${tab.name}`,
          },
          client,
        ).then(() => null, failureWords);
    if (refused !== null) {
      made.push(
        `${tab.kind === 'sheet' ? 'Sheet' : 'Board'} tab "${tab.name}" could not be made: ${refused} The form's responses have nowhere to go until change_form gives it one`,
      );
      continue;
    }
    made.push(`${tab.kind === 'sheet' ? 'Sheet' : 'Board'} tab "${tab.name}" (${tab.id})`);
    const sheet = d.sheets.find((s) => s.tabId === tab.id);
    // The headers are a head start: the first response writes any it finds missing, so a miss here is said, not fatal.
    if (sheet)
      await syncSheetHeaders(api, d, sheet.sheetId, { title: tab.name }, client).catch(() =>
        made.push(`its header row is written by the first response`),
      );
  }
  // A sheet form's existing sheet gains a column for each question it lacks one for, read only when the form now asks
  // for a header it did not (a sheet read loads the project's sheets).
  const target = d.form.sheet;
  const had = new Set(before ? sheetHeaders(before).map((h) => h.header.toLowerCase()) : []);
  const newHeader = sheetHeaders(d.form).some((h) => !had.has(h.header.toLowerCase()));
  const switched = before?.sheet?.sheetId !== target?.sheetId;
  if (target && (newHeader || switched) && !d.newTabs.some((t) => t.id === target.tabId))
    await syncSheetHeaders(api, d, target.sheetId, null, client).catch(() =>
      made.push(`the sheet's new columns are written by the first response`),
    );
  for (const board of d.changedBoards.values()) {
    const changed = await changeBoard(
      api,
      d.world.projectId,
      // A board is changed only when it confines its types, so it names them.
      { board: board.elementId, types: board.types! },
      client,
    ).catch((err: unknown) => ({ ok: false as const, message: failureWords(err) }));
    made.push(
      changed.ok
        ? `"${board.tabName}" now takes the form's card type`
        : `"${board.tabName}" could not take the form's card type: ${changed.message}`,
    );
  }
  return made;
}
