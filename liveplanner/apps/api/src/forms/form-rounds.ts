// A form's survey rounds on the api (docs/specs/030-forms/forms.md "Survey rounds", blueprint §6e). Only a start or a
// rename here changes them: every other save of a form keeps them as stored (keepFormRounds), and a response joins the
// round the form is in as it is written (inCurrentRound).
import type { FormRoundResponse, RoomOp } from '@liveplanner/api-schema';
import {
  HEADER_SCAN_ROWS,
  SHEET_ROUND_KEY,
  answeredInRound,
  asksOtherwise,
  keepRounds,
  noteReworded,
  readForm,
  renameRound,
  roundNameProblem,
  roundsFull,
  sheetHeadersWrite,
  startRound,
  type FormDefinition,
} from '@liveplanner/forms';
import { formPatch } from '@liveplanner/project';
import type { SheetPerson } from '@liveplanner/sheets';
import {
  formResponseNumber,
  getLiveFormLink,
  isTabRevStale,
  readRowTexts,
  readSheetHead,
  upsertTabAtRev,
  type FormLinkRow,
} from '../db';
import { readStoredTab } from '../changesets/stored-tab';
import { SUBMIT_ATTEMPTS } from '../changesets/submit';
import { TabTooLargeError } from '../limits';
import { relayRoomOps } from '../room-client';
import type { PlanRouteContext } from '../routes/context';
import { SHEET_WRITE_RETRIES } from '../routes/sheet-route-kit';
import { storeSheetWrite } from '../routes/sheet-write-route';
import type { PlanEnv } from '../types';
import { readFormTab } from './form-tab';

type Where = { projectId: string; tabId: string };

/** A form about to be saved over `stored`, with the rounds the plan holds, and each question the save rewords after the
 *  current round's answers noted as they saw it. The response number is read only when a question changed. */
export async function keepFormRounds<T>(
  env: PlanEnv,
  { projectId, tabId }: Where,
  stored: unknown,
  next: T,
): Promise<T> {
  const before = readForm(stored);
  const after = readForm(next);
  if (!before || !after) return next;
  // As sent, not as read, so nothing else a newer editor stores is lost here.
  const kept = keepRounds(before, next as FormDefinition);
  if (!asksOtherwise(before, after)) return kept as T;
  const received = await formResponseNumber(env, projectId, tabId);
  const noted = noteReworded(
    before,
    { ...after, ...(before.reworded ? { reworded: before.reworded } : {}) },
    answeredInRound(before, received),
  );
  const { reworded: _r, ...rest } = kept;
  return (noted.reworded ? { ...rest, reworded: noted.reworded } : rest) as T;
}

/** `form` in the round the plan has it in now: read again as a response is written, after everything awaited before. */
export async function inCurrentRound(
  env: PlanEnv,
  link: Pick<FormLinkRow, 'project_id' | 'tab_id'>,
  form: FormDefinition,
): Promise<FormDefinition> {
  const now = await readFormTab(env, link.project_id, link.tab_id);
  return now ? keepRounds(now.form, form) : form;
}

export type RoundRefusal = { status: number; error: string; round?: number };
type RoundResult = { ok: true; body: FormRoundResponse } | ({ ok: false } & RoundRefusal);

const refused = (status: number, error: string, extra: { round?: number } = {}): RoundResult => {
  console.info('[forms] round.refused', { error });
  return { ok: false, status, error, ...extra };
};

// The form changed at the revision read, again on a lost race, and relayed as an editor's own edit is.
async function writeRound(
  env: PlanEnv,
  where: Where,
  change: (form: FormDefinition) => Promise<{ form: FormDefinition; round: number } | RoundResult>,
): Promise<RoundResult> {
  const { projectId, tabId } = where;
  for (let attempt = 1; attempt <= SUBMIT_ATTEMPTS; attempt += 1) {
    const stored = await readStoredTab(env, projectId, tabId);
    const form = readForm(stored?.tab.kind === 'form' ? stored.tab.form : null);
    if (!stored || !form) return refused(404, 'not_found');
    if (stored.tab.locked) return refused(409, 'tab_locked');
    const next = await change(form);
    if ('ok' in next) return next;
    try {
      const rev = await upsertTabAtRev(
        env,
        projectId,
        { ...stored.tab, form: next.form },
        stored.orderIndex,
        stored.rev,
      );
      const changed = formPatch(form, next.form);
      const op: RoomOp = {
        kind: 'tab-meta',
        tabId,
        patch: { form: next.form },
        ...(changed ? { formPatch: changed } : {}),
        // For an editor from before `formPatch`, which takes the rounds alone by this.
        formRounds: true,
      };
      await relayRoomOps(env, projectId, [op], '[forms] round');
      return { ok: true, body: { ...next, rev } };
    } catch (err) {
      if (err instanceof TabTooLargeError) return refused(413, 'too_large');
      if (!isTabRevStale(err)) throw err;
    }
  }
  return refused(409, 'tab_busy');
}

export async function startFormRound(
  ctx: PlanRouteContext,
  where: Where,
  start: { after: number; name?: string | undefined; by: SheetPerson },
): Promise<RoundResult> {
  const { env } = ctx;
  const { projectId, tabId } = where;
  // The Round column a first try made is kept for the next.
  let column: string | null = null;
  const result = await writeRound(env, where, async (form) => {
    const link = await getLiveFormLink(env, projectId, tabId);
    if (!link) return refused(409, 'form_not_published');
    const current = form.rounds?.length ?? 1;
    if (start.after !== current) return refused(409, 'round_changed', { round: current });
    if (roundsFull(form)) return refused(409, 'rounds_full');
    if (start.name !== undefined) {
      const problem = roundNameProblem(form, start.name);
      if (problem === 'taken') return refused(409, 'round_name_taken');
      if (problem) return refused(400, 'invalid_name');
    }
    const next = startRound(form, {
      ...(start.name !== undefined ? { name: start.name } : {}),
      now: Date.now(),
      since: link.created_at,
      received: await formResponseNumber(env, projectId, tabId),
    });
    if (next.sheet && !next.sheet.columns?.[SHEET_ROUND_KEY]) {
      column ??= await makeRoundColumn(ctx, projectId, next, start.by);
      if (column)
        next.sheet = {
          ...next.sheet,
          columns: { ...next.sheet.columns, [SHEET_ROUND_KEY]: column },
        };
    }
    return { form: next, round: current + 1 };
  });
  if (result.ok) console.info('[forms] round.started', { projectId, round: result.body.round });
  return result;
}

export async function renameFormRound(
  env: PlanEnv,
  where: Where,
  rename: { round: number; name: string },
): Promise<RoundResult> {
  const result = await writeRound(env, where, async (form) => {
    if (!form.rounds?.[rename.round - 1]) return refused(404, 'round_not_found');
    const problem = roundNameProblem(form, rename.name, rename.round);
    if (problem === 'taken') return refused(409, 'round_name_taken');
    if (problem) return refused(400, 'invalid_name');
    return { form: renameRound(form, rename.round, rename.name), round: rename.round };
  });
  if (result.ok) console.info('[forms] round.renamed', { projectId: where.projectId });
  return result;
}

// The sheet's Round column, always one of its own (a person's Round is left alone), with any header it lacks, planned
// on the sheet as stored and written only to that; its id. Null when the sheet cannot take it now: the next response
// makes it.
async function makeRoundColumn(
  ctx: PlanRouteContext,
  projectId: string,
  form: FormDefinition,
  by: SheetPerson,
): Promise<string | null> {
  const { env } = ctx;
  const { sheetId, tabId, columns } = form.sheet!;
  for (let attempt = 0; attempt < SHEET_WRITE_RETRIES; attempt += 1) {
    const head = await readSheetHead(env, projectId, sheetId);
    if (!head || head.tabId !== tabId) break;
    const { write, columns: planned } = sheetHeadersWrite({
      form,
      layout: head.layout,
      rowTexts: await readRowTexts(
        env,
        projectId,
        sheetId,
        head.layout.rows.slice(0, HEADER_SCAN_ROWS),
      ),
      columns,
      namedOnly: true,
      ownRound: true,
    });
    // The Round header is always new here, so there is always something to write.
    const res = await storeSheetWrite(
      ctx,
      projectId,
      sheetId,
      { write: write!, unchecked: true },
      by,
      null,
      { atRev: head.rev },
    );
    if (res.ok) return planned[SHEET_ROUND_KEY]!;
    if (res.status !== 409) break;
  }
  console.warn('[forms] round.column-unwritten', { projectId });
  return null;
}
