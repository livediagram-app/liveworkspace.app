// Changing a sheet for an agent (docs/specs/029-sheets/sheet-store.md "Agents", MCP change_sheet and the CLI's sheet
// verbs): changes in order, each built against the sheet as the ones before it left it, and sent through the api's
// write route as the editor sends them (one write a call, a large one split, each with its own write id). The
// api answers with the write as it landed, which is applied here so the next change reads what is stored. A refused
// change stops the rest and says which went through. A change is checked against the store's caps whole before any
// part is sent (writesCapsProblem), and one whose later part is still refused says how much of it landed.
import type { ApiClient } from '@liveworkspace/api-client';
import { PART_WAY } from '@liveworkspace/agent-verbs/part-way';
import {
  CLIENT_HEADER,
  type ChangesetRequest,
  type ChangesetResponse,
  type SheetWriteRequest,
  type SheetWriteResponse,
  type TabRecord,
  type TabResponse,
} from '@liveplanner/api-schema';
import { tabPath } from '../verbs/shared';
import { sheetChartElements } from './sheet-charts';
import { chartsAfter, type ChartStep, type SheetChartEl } from './sheet-chart-follow';
import { darkCanvas } from './sheet-design';
import {
  applySheetWrite,
  projectCellCount,
  NOBODY,
  splitWrite,
  writesCapsProblem,
  type Rand,
  type Sheet,
  type SheetLayout,
  type SheetWrite,
  type Workbook,
} from '@liveplanner/sheets';
import { apiRefusalOf } from '../plan/api-refusal';
import { SHEET_REFUSAL_WORDS } from './sheet-refusals';
import { buildSheetChange, type SheetChange, type SheetChangeContext } from './sheet-change-build';
import { readSheets, resolveSheet, sheetWritesPath, workbookFor } from './sheet-state';

interface SheetChangesResult {
  sheetId: string;
  title: string;
  applied: string[];
  rev: number | null;
  refusal?: { code: string; message: string };
}

// What applying changes answers: the lines, the revision, a refusal, and what they did that the sheet's charts answer to.
type Applied = Omit<SheetChangesResult, 'sheetId' | 'title'> & { steps: ChartStep[] };

// The layout changes of writes, in order.
const layoutChanges = (writes: readonly SheetWrite[]) =>
  writes.flatMap((w) => (w.kind === 'layout' ? w.changes : []));

// One write through the api, and the sheet after it as stored. `guarded`: stored only while the sheet is still the one
// it was worked out from (`atRev`), else refused `sheet_busy`.
export async function sendSheetWrite(
  api: ApiClient,
  projectId: string,
  sheet: Sheet,
  write: SheetWrite,
  client: 'mcp' | 'cli',
  guarded = false,
): Promise<Sheet> {
  const body: SheetWriteRequest = {
    write,
    wid: crypto.randomUUID(),
    ...(guarded ? { atRev: sheet.rev } : {}),
  };
  const answer = await api.json<SheetWriteResponse>(sheetWritesPath(projectId, sheet.id), {
    method: 'POST',
    headers: { [CLIENT_HEADER]: client },
    body: JSON.stringify(body),
  });
  const landed = applySheetWrite(sheet, answer.applied, { now: Date.now(), by: NOBODY });
  return { ...landed.sheet, rev: answer.rev };
}

// A cap the whole change would cross, in the api's words, before anything is sent.
export function capsRefusal(
  sheet: Sheet,
  writes: readonly SheetWrite[],
  projectCells: number,
): { code: string; message: string } | null {
  const code = writesCapsProblem(sheet, writes, projectCells);
  if (!code) return null;
  console.info('[sheets] agent change over a cap', { code });
  return {
    code,
    message: `This change would pass a limit, so none of it was written: ${SHEET_REFUSAL_WORDS[code]}`,
  };
}

// A change goes in parts only when splitWrite cut its cells, so every part of one holds cells: a title, or a write
// with no cells, is always sent whole and never lands partly.
const cellsIn = (write: SheetWrite) => (write as { cells: readonly unknown[] }).cells.length;

// What a change whose later part was refused left behind, as its applied line: the cells that landed.
function partlyLine(line: string, parts: readonly SheetWrite[], sent: number): string {
  const total = parts.reduce((n, p) => n + cellsIn(p), 0);
  const landed = parts.slice(0, sent).reduce((n, p) => n + cellsIn(p), 0);
  return `partly ${line}: ${landed} of its ${total} cells landed before the refusal`;
}

// Builds and sends each change in turn against the workbook, which follows every landed write.
async function applySheetChanges(
  api: ApiClient,
  projectId: string,
  wb: Workbook,
  sheetId: string,
  changes: readonly SheetChange[],
  client: 'mcp' | 'cli',
  projectCells: number,
  rand: Rand = Math.random,
  context: SheetChangeContext = {},
  guarded = false,
): Promise<Applied> {
  const applied: string[] = [];
  const steps: ChartStep[] = [];
  let rev: number | null = null;
  let cells = projectCells;
  for (const change of changes) {
    const sheet = wb.sheet(sheetId)!;
    const others = wb
      .sheetList()
      .filter((s) => s.id !== sheetId)
      .map((s) => s.title);
    const built = buildSheetChange(wb, sheetId, change, others, rand, context);
    if (!built.ok)
      return { applied, rev, steps, refusal: { code: built.code, message: built.message } };
    const over = capsRefusal(sheet, built.writes, cells);
    if (over) return { applied, rev, steps, refusal: over };
    const parts = built.writes.flatMap((w) => splitWrite(w));
    let next = sheet;
    let sent = 0;
    const landed = (parts: readonly SheetWrite[]) => {
      wb.updateSheet(next);
      rev = next.rev;
      if (next.layout !== sheet.layout)
        steps.push({
          did: 'layout',
          before: sheet.layout,
          after: next.layout,
          changes: layoutChanges(parts),
        });
    };
    try {
      for (const part of parts) {
        next = await sendSheetWrite(api, projectId, next, part, client, guarded);
        sent++;
      }
    } catch (err) {
      const refusal = apiRefusalOf(err);
      if (!refusal && applied.length === 0 && sent === 0) throw err;
      if (sent > 0) {
        // Some parts landed: the sheet holds them, so say so rather than report nothing applied.
        landed(parts.slice(0, sent));
        applied.push(partlyLine(built.line, parts, sent));
      }
      return { applied, rev, steps, refusal: refusal ?? PART_WAY };
    }
    if (next !== sheet) {
      cells += next.cells.size - sheet.cells.size;
      landed(parts);
    }
    applied.push(built.line);
    if (built.charts?.length) steps.push({ did: 'add', charts: built.charts });
    if (built.clearCharts !== undefined) steps.push({ did: 'clear', range: built.clearCharts });
  }
  return { applied, rev, steps };
}

// What changes did to the sheet's charts on its tab, in one changeset (sheet-chart-follow.ts): the charts `clear_charts`
// took removed, those a resize, insert or delete left over other cells moved back onto their cells, those whose cells a
// sort or a deletion moved reading them where they are now, and the charts changes made added over the Sheet element,
// each with its first read. The lines it adds to the answer; none when nothing changed. New charts on a tab with no
// Sheet framing the sheet are not placed, and that is said.
async function updateSheetCharts(
  api: ApiClient,
  projectId: string,
  tab: TabRecord,
  wb: Workbook,
  sheetId: string,
  before: SheetLayout,
  steps: readonly ChartStep[],
  client: 'mcp' | 'cli',
): Promise<string[]> {
  const els = tab.elements as unknown as SheetChartEl[];
  const { removed, changed, added: made } = chartsAfter(els, sheetId, before, steps);
  const frame = tab.elements.find(
    (el) =>
      el.type === 'shape' &&
      el.shape === 'plan-sheet' &&
      (el as { planSheet?: { sheetId?: string } }).planSheet?.sheetId === sheetId,
  ) as { x: number; y: number; width: number; height: number } | undefined;
  const added = frame ? sheetChartElements(wb, frame, sheetId, made) : [];
  const lines: string[] = [];
  if (made.length && !frame)
    lines.push('no Sheet on its tab frames the sheet, so its charts were not placed');
  const operations = [
    ...removed.map((target) => ({ op: 'rm', target })),
    ...changed.map(({ id, ...fields }) => ({ op: 'set', target: id, fields })),
    ...added.map((element) => ({ op: 'add', element })),
  ];
  if (operations.length === 0) return lines;
  const body: ChangesetRequest = {
    operations,
    base: { rev: tab.rev, elements: {} },
    summary: 'Charts of the sheet',
  };
  await api.json<ChangesetResponse>(`${tabPath(projectId, tab.id)}/changesets`, {
    method: 'POST',
    headers: { [CLIENT_HEADER]: client },
    body: JSON.stringify(body),
  });
  const count = (n: number, verb: string) => `${verb} ${n === 1 ? 'a chart' : `${n} charts`}`;
  const moved = changed.filter((c) => c.sheetAnchor);
  if (removed.length) lines.push(count(removed.length, 'removed'));
  if (moved.length)
    lines.push(
      `${count(moved.length, 'moved')} back onto the cells ${moved.length === 1 ? 'it sits' : 'they sit'} on`,
    );
  const relinked = changed.filter((c) => c.chartSource).length;
  if (relinked)
    lines.push(`${count(relinked, 'kept')} reading ${relinked === 1 ? 'its' : 'their'} cells`);
  if (added.length) lines.push(count(added.length, 'placed'));
  return lines;
}

// The changes that touch the sheet's charts on its tab: a design and the chart changes, and those that move cells.
const TOUCHES_CHARTS: ReadonlySet<SheetChange['op']> = new Set([
  'design',
  'chart',
  'clear_charts',
  'resize',
  'sort',
  'insert_rows',
  'insert_cols',
  'delete_rows',
  'delete_cols',
]);

// `atRev`: the rev the changes were worked out at. A sheet that has moved on since, before them or between them, is
// refused `sheet_busy`, for the caller to work them out again (a form's headers, forms/form-write.ts).
export async function changeSheet(
  api: ApiClient,
  projectId: string,
  input: { sheet: string; changes: readonly SheetChange[]; atRev?: number },
  client: 'mcp' | 'cli',
): Promise<SheetChangesResult> {
  const sheets = await readSheets(api, projectId);
  const found = resolveSheet(sheets, input.sheet);
  if (!found.ok) {
    const { code, message } = found;
    return { sheetId: '', title: input.sheet, applied: [], rev: null, refusal: { code, message } };
  }
  const { id, tabId } = found.sheet;
  const guarded = input.atRev !== undefined;
  if (guarded && found.sheet.rev !== input.atRev)
    return {
      sheetId: id,
      title: found.sheet.title,
      applied: [],
      rev: null,
      refusal: { code: 'sheet_busy', message: SHEET_REFUSAL_WORDS.sheet_busy },
    };
  const wb = await workbookFor(api, projectId, sheets, tabId);
  const before = wb.sheet(id)!.layout;
  // A design is tinted for its tab's canvas, and charts are on the tab: read it only when a change needs it.
  const needsTab = input.changes.some((c) => TOUCHES_CHARTS.has(c.op));
  const tab = needsTab ? (await api.json<TabResponse>(tabPath(projectId, tabId))).tab : null;
  const dark = darkCanvas(tab?.backgroundColor);
  const { steps, ...result } = await applySheetChanges(
    api,
    projectId,
    wb,
    id,
    input.changes,
    client,
    projectCellCount(sheets),
    Math.random,
    { dark },
    guarded,
  );
  if (tab) {
    try {
      const lines = await updateSheetCharts(api, projectId, tab, wb, id, before, steps, client);
      result.applied.push(...lines);
    } catch (err) {
      // The cells have landed by now, so any failure is said beside them.
      const refusal = apiRefusalOf(err) ?? PART_WAY;
      return { sheetId: id, title: wb.sheet(id)!.title, ...result, refusal };
    }
  }
  return { sheetId: id, title: wb.sheet(id)!.title, ...result };
}
