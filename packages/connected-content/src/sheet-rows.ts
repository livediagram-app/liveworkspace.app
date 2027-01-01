// A liveplanner sheet's rows for a site (livesites/docs/specs/050-connected-content/connected-content.md "Sheet rows"):
// the sheet's headings (`GET /api/projects/:id/sheet-columns`), then its rows holding only the columns the section's
// slots draw (`GET /api/projects/:id/sheet-rows`), filtered, sorted, grouped and cut by liveplanner, which works the
// formulas out. Each value is checked again here: this is what a public page is built from.
import { countOf, cut, finished, webHref, type SheetChoice } from './cards';
import {
  CARD_FIELD_KINDS,
  GROUPED_SHOWS,
  resolveSlots,
  shownAs,
  type CardFieldKind,
} from './cards-slots';
import { itemPathOf, type AppReads } from './pictures';
import {
  ReadFailure,
  type CardsRef,
  type ConnectedCard,
  type ConnectedCards,
  type SheetSetting,
} from './types';

/** liveplanner's answer (`SiteSheetRowsResponse`), as far as the reader reads it. */
export type SheetRowsAnswer = {
  rows?: { id: string; group?: string; values?: Record<string, unknown> }[];
  groups?: string[];
  total?: number;
};

const OTHER = '';

/** The platform's own picture addresses: never a sheet's to name, as they open by who is asking. */
const OWN_PICTURE = /\/api\/images\//i;

/** A sheet picture's address: a web one over https, or null. */
export function sheetPicture(text: string): string | null {
  const href = webHref(text);
  if (!href || !href.startsWith('https://')) return null;
  return OWN_PICTURE.test(decodedPath(href)) ? null : href;
}

function decodedPath(href: string): string {
  const { pathname } = new URL(href);
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

function rowValue(kind: CardFieldKind, v: unknown): string | null {
  if (typeof v !== 'string' || !v.trim()) return null;
  switch (kind) {
    case 'image':
      return sheetPicture(v);
    case 'link':
      return webHref(v);
    case 'date':
      return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
    case 'checkbox':
      return v === 'true' ? v : null;
    default:
      return cut(v.trim());
  }
}

const showOf = (source: CardsRef): string => shownAs({ ...source, show: source.show ?? 'grid' });

/** Which of the link's settings name a column the sheet doesn't offer any more. */
export function lostSettings(sheet: SheetChoice, source: CardsRef): SheetSetting[] {
  const ids = new Set(sheet.columns.map((c) => c.id));
  return (['groupBy', 'where', 'sortBy'] as const).filter((k) => source[k] && !ids.has(source[k]));
}

/** What the section asks of the sheet, or null when there is nothing to ask for: no slot has a column, or the filter's
 *  column is gone (showing every row then could publish what the filter kept back). */
export function rowsQuery(sheet: SheetChoice, source: CardsRef): URLSearchParams | null {
  const { slots } = resolveSlots(sheet.columns, source.slots, showOf(source));
  const cols = [...new Set(Object.values(slots).filter(Boolean))];
  const lost = lostSettings(sheet, source);
  if (!cols.length || lost.includes('where')) return null;
  const grouped = GROUPED_SHOWS.includes(showOf(source));
  return new URLSearchParams({
    sheet: sheet.id,
    cols: cols.join(','),
    limit: String(countOf(source.count)),
    ...(grouped && source.groupBy && !lost.includes('groupBy') ? { group: source.groupBy } : {}),
    ...(source.where ? { where: source.where, is: source.is ?? '' } : {}),
    ...(source.sortBy && !lost.includes('sortBy') ? { sort: source.sortBy } : {}),
    ...(source.sortBy && source.reverse ? { reverse: '1' } : {}),
  });
}

/** The sheet's rows as a Cards section draws them. */
export function sheetRowsOf(
  sheet: SheetChoice,
  answer: SheetRowsAnswer | null,
  source: CardsRef,
  name: string,
): ConnectedCards {
  const { slots, missing } = resolveSlots(sheet.columns, source.slots, showOf(source));
  const mapped = new Set(Object.values(slots).filter(Boolean));
  const fields = sheet.columns.filter((c) => mapped.has(c.id));
  const lost = lostSettings(sheet, source);
  const rows = answer?.rows ?? [];
  const groups = answer?.groups ?? [];
  const cards: ConnectedCard[] = rows.slice(0, countOf(source.count)).map((row) => {
    const values: Record<string, string> = {};
    for (const f of fields) {
      const v = rowValue(f.kind, row.values?.[f.id]);
      if (v !== null) values[f.id] = v;
    }
    return {
      id: row.id,
      status: groups.length ? (row.group ?? OTHER) : OTHER,
      done: false,
      values,
    };
  });
  // A sheet with no groups is one group; rows with none, beside others, are drawn last under Other.
  const columns = groups.length
    ? groups.map((g) => ({ status: g, name: g }))
    : GROUPED_SHOWS.includes(showOf(source))
      ? [{ status: OTHER, name: sheet.name }]
      : [];
  return finished({
    kind: 'cards',
    name,
    slots,
    ...(missing.length ? { missing } : {}),
    ...(lost.length ? { lost } : {}),
    fields: fields.map(({ id, label, kind }) => ({ id, label, kind })),
    columns,
    cards,
    total: answer?.total ?? cards.length,
    version: '',
  });
}

/** A plan's sheets with their columns, or the one named. */
export async function readSheetChoices(
  r: AppReads,
  planId: string,
  sheetId?: string,
): Promise<SheetChoice[]> {
  const grant = await r.grantFor(planId, 'plan');
  const q = sheetId ? `?${new URLSearchParams({ sheet: sheetId })}` : '';
  const path = `${itemPathOf('liveplanner', planId)}/sheet-columns${q}`;
  const res = await r.appGet('liveplanner', path, grant, 'sheet');
  const body = await r.json<{ sheets?: SheetChoice[] }>(res);
  return (body.sheets ?? []).map(({ id, name, columns }) => ({
    id,
    name,
    columns: columns
      .filter((c) => CARD_FIELD_KINDS.includes(c.kind))
      .map((c) => ({ id: c.id, label: c.label, kind: c.kind })),
  }));
}

export async function readSheetRows(
  r: AppReads,
  source: CardsRef & { sheet: string },
  name: string,
): Promise<ConnectedCards> {
  const [sheet] = await readSheetChoices(r, source.itemId, source.sheet);
  if (!sheet) throw new ReadFailure('gone', 'This sheet isn’t there any more.');
  const query = rowsQuery(sheet, source);
  if (!query) return sheetRowsOf(sheet, { rows: [], total: 0 }, source, name);
  const grant = await r.grantFor(source.itemId, 'plan');
  const path = `${itemPathOf('liveplanner', source.itemId)}/sheet-rows?${query}`;
  const res = await r.appGet('liveplanner', path, grant, 'sheet');
  return sheetRowsOf(sheet, await r.json<SheetRowsAnswer>(res), source, name);
}
