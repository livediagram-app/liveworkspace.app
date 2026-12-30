// A plan's Sheets for a Cards section of a livesites site (docs/specs/015-api/api.md "Sheet rows for a site"): GET
// /api/projects/:id/sheet-columns, each Sheet's headings to map, and GET /api/projects/:id/sheet-rows, one Sheet's rows
// holding only the columns asked for. The caller's own read access; a grant confined to one tab reaches that tab's
// Sheets. A Sheet no element draws (deleted, waiting to expire) is gone.
import type {
  SiteSheet,
  SiteSheetColumnsResponse,
  SiteSheetRowsResponse,
} from '@liveplanner/api-schema';
import type { Sheet, Workbook } from '@liveplanner/sheets';
import { readPlanHead } from '../plan-room/plan-content';
import { EXPORT_LOCALE, readTabs, sheetIdsOf, tabWorkbook } from '../plan-room/plan-export';
import { siteRows, siteTable } from '../plan-room/site-table';
import { json, methodNotAllowed } from '../responses';
import type { PlanRouteContext } from './context';
import { sheetCaller, sheetNotFound } from './sheet-route-kit';

export const SITE_SHEETS_MAX = 50;
export const SITE_ROWS_MAX = 100;
const COLS_MAX = 12;
const WORDS_MAX = 100;
const NO_STORE = { headers: { 'Cache-Control': 'no-store' } };

/** The drawn Sheets this caller reaches, a tab's worked out together, in tab order; only `sheetId`'s when named. */
async function* drawnSheets(
  ctx: PlanRouteContext,
  projectId: string,
  scope: string | null,
  sheetId: string | null,
): AsyncGenerator<{ wb: Workbook; sheet: Sheet }> {
  const [{ itemTypes }, tabs] = await Promise.all([
    readPlanHead(ctx.env, projectId),
    readTabs(ctx.env, projectId),
  ]);
  for (const tab of tabs) {
    if (scope !== null && tab.id !== scope) continue;
    const drawn = new Set(sheetIdsOf(tab.elements));
    if (!drawn.size || (sheetId !== null && !drawn.has(sheetId))) continue;
    const { wb, sheets } = await tabWorkbook(ctx.env, projectId, itemTypes, tab.id, scope);
    for (const sheet of sheets)
      if (drawn.has(sheet.id) && (sheetId === null || sheet.id === sheetId)) yield { wb, sheet };
  }
}

export async function handleSiteSheetRoutes(ctx: PlanRouteContext): Promise<Response | null> {
  const { segments, request, url } = ctx;
  if (segments[3] !== 'sheet-columns' && segments[3] !== 'sheet-rows') return null;
  if (segments.length !== 4) return null;
  if (request.method !== 'GET') return methodNotAllowed();
  const projectId = segments[2]!;
  const caller = await sheetCaller(ctx, projectId, 'read');
  if (caller instanceof Response) return caller;
  const q = url.searchParams;
  const sheetId = q.get('sheet');

  if (segments[3] === 'sheet-columns') {
    const sheets: SiteSheet[] = [];
    for await (const { wb, sheet } of drawnSheets(ctx, projectId, caller.scopeTab, sheetId)) {
      if (sheets.length >= SITE_SHEETS_MAX) break;
      sheets.push({
        id: sheet.id,
        name: sheet.title,
        tabId: sheet.tabId,
        columns: siteTable(wb, sheet, EXPORT_LOCALE).columns.map(({ id, label, kind }) => ({
          id,
          label,
          kind,
        })),
      });
    }
    if (sheetId !== null && !sheets.length) return sheetNotFound();
    const body: SiteSheetColumnsResponse = { sheets };
    return json(body, NO_STORE);
  }

  const cols = (q.get('cols') ?? '').split(',').filter(Boolean);
  const limit = Number(q.get('limit') ?? SITE_ROWS_MAX);
  const offset = Number(q.get('offset') ?? 0);
  const is = q.get('is') ?? '';
  if (
    !sheetId ||
    !cols.length ||
    cols.length > COLS_MAX ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > SITE_ROWS_MAX ||
    !Number.isInteger(offset) ||
    offset < 0 ||
    is.length > WORDS_MAX
  )
    return json({ error: 'invalid' }, { status: 400 });
  for await (const { wb, sheet } of drawnSheets(ctx, projectId, caller.scopeTab, sheetId)) {
    const read = siteRows(siteTable(wb, sheet, EXPORT_LOCALE), {
      cols,
      limit,
      offset,
      is,
      ...(q.get('group') ? { group: q.get('group')! } : {}),
      ...(q.get('where') ? { where: q.get('where')! } : {}),
      ...(q.get('sort') ? { sort: q.get('sort')! } : {}),
      reverse: q.get('reverse') === '1',
    });
    if (read === 'column_gone') return json({ error: 'column_gone' }, { status: 409 });
    const body: SiteSheetRowsResponse = read;
    console.info('[sheets] site rows read', { rows: read.rows.length, total: read.total });
    return json(body, NO_STORE);
  }
  return sheetNotFound();
}
