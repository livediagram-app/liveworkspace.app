// Plan records on the index (liveworkspace/docs/specs/004-index/plan-records.md, its blueprint): an element in one app
// following one row of a plan's Sheet or one card of its Board, value by value, on the reader's own access, as a sheet
// range is read (sheet-sources.ts, whose access and watch rules this shares).
//
//   POST /items/:id/plan-records   one Sheet's rows or one Board's cards; `watch` (with the reader item's grant) asks
//                                  the plan to tell it when that Sheet, or its cards, change

import { DoorError } from '@liveworkspace/app-doors';
import {
  readPlanRecordsAsk,
  type PlanRecordsAsk,
  type PlanRecordsRead,
} from '@liveworkspace/index-client';
import type { RouteContext } from './context';
import { badRequest, fail, json, notFound, readObject } from './http';
import { doorsFor, ownSource, watcherOf } from './sheet-sources';

// A door's refusal as the index answers it.
function doorRefusal(err: unknown): Response {
  const status = err instanceof DoorError ? err.status : 0;
  if (status === 404) return notFound();
  if (status === 400) return badRequest('invalid_source');
  console.warn('[index] plan-records door failed', { status });
  return fail(503, 'source_unavailable');
}

export async function handlePlanRecords(ctx: RouteContext, id: string): Promise<Response> {
  if (ctx.request.method !== 'POST') return notFound();
  const body = await readObject(ctx.request);
  const ask = readPlanRecordsAsk(body);
  if (!ask) return badRequest('invalid_source');
  const loaded = await ownSource(ctx, id);
  if (loaded instanceof Response) return loaded;
  const watcher = await watcherOf(ctx, body?.watch);
  const doors = doorsFor(ctx.env);
  // A tab-scoped link reads its own tab's Sheet or Board only. With a watch asked, the source's tab is checked before
  // the read, so a refused read never leaves a watch behind (that reader would be told of changes it cannot read).
  const tab = loaded.access.tabId;
  let read;
  try {
    if (tab && watcher) {
      const onTab =
        ask.kind === 'rows'
          ? (await doors.listSheets(loaded.row.app, id)).some(
              (s) => s.id === ask.sheetId && s.tabId === tab,
            )
          : (await doors.listPlanData(loaded.row.app, id)).boards.some(
              (b) => b.id === ask.boardId && b.tabId === tab,
            );
      if (!onTab) return notFound();
    }
    // The scope is the reader's access, never its body's: a formula on a Sheet reads only its tab's cards.
    const scoped: PlanRecordsAsk =
      ask.kind === 'rows'
        ? { kind: 'rows', sheetId: ask.sheetId, ...(tab ? { scope: tab } : {}) }
        : ask;
    read = await doors.readPlanRecords(loaded.row.app, id, { ...scoped, watcher });
  } catch (err) {
    return doorRefusal(err);
  }
  if (tab && read.tabId !== tab) return notFound();
  const answer: PlanRecordsRead = {
    ...read,
    itemId: id,
    itemName: loaded.row.title,
    kind: ask.kind,
    readAt: Date.now(),
  };
  return json(answer);
}
