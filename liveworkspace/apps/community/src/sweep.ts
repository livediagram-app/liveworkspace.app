// The sweep (liveworkspace/docs/specs/007-community/community.md "The sweep"): every five minutes, from the cron, each
// app's posts checked longest ago are checked against the index through the app's own door, and a post whose document
// is gone, archived or in the Trash is removed. It is what catches a post no room knows of (one the
// migration carried over), a purge whose `gone` was lost, and a document trashed or archived from the Explorer, which
// talks to the index alone. Per app and run: one indexed read, one request, one batch, and one question to accounts when
// any of the posts is in an organisation (organisations.ts).

import {
  COMMUNITY_APPS,
  COMMUNITY_STATES_DOOR,
  COMMUNITY_SWEEP_BATCH,
  type CommunityApp,
  type CommunityAppSync,
  type CommunityDocumentState,
} from '@liveworkspace/community';
import { COMMUNITY_SWEEP_EVERY_MS, COMMUNITY_SWEEP_TIMEOUT_MS } from './config';
import { appKey, appOrigin, type Env } from './env';
import { refreshOrganisations } from './organisations';
import { syncStatements } from './posts';
import { underSpacesRule } from './rows';

type SweepRow = {
  id: string;
  document: string;
  share_code: string;
  owner: string;
  document_state: string;
  state: string;
  space_rule: number;
  organisation: string | null;
};
// `spaces`: decided by the spaces' rule, with the organisation its document is in now.
type SweepAnswer = {
  state: CommunityDocumentState | 'gone';
  spaces: boolean;
  organisation: string | null;
};

const STATES = new Set<string>(['public', 'closed', 'away', 'gone']);

// The app's posts whose last check is older than COMMUNITY_SWEEP_EVERY_MS, oldest first, at most a batch.
export async function claimSweepBatch(
  env: Env,
  app: CommunityApp,
  now: number,
): Promise<SweepRow[]> {
  const result = await env.COMMUNITY_DB.prepare(
    `SELECT id, document, share_code, owner, document_state, state, space_rule, organisation FROM posts WHERE app = ? AND checked_at < ?
      ORDER BY checked_at LIMIT ?`,
  )
    .bind(app, now - COMMUNITY_SWEEP_EVERY_MS, COMMUNITY_SWEEP_BATCH)
    .all<SweepRow>();
  return result.results ?? [];
}

// Where each post's document stands, as the app's door answers it, or null when it did not answer well.
async function askAppStates(
  env: Env,
  app: CommunityApp,
  rows: SweepRow[],
): Promise<Map<string, SweepAnswer> | null> {
  const key = appKey(env, app);
  const origin = appOrigin(env, app);
  if (!key || !origin) return null;
  let res: Response;
  try {
    res = await fetch(`${origin}${COMMUNITY_STATES_DOOR}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        posts: rows.map((r) => ({
          id: r.document,
          code: r.share_code,
          owner: r.owner,
          // One closed since before the spaces' rule is asked about by the old one, and stays closed in a team.
          ...(underSpacesRule(r) ? { spaces: true } : {}),
        })),
      }),
      signal: AbortSignal.timeout(COMMUNITY_SWEEP_TIMEOUT_MS),
    });
  } catch (error) {
    console.warn('[community] sweep unanswered', { app, error: String(error) });
    return null;
  }
  const body = res.ok
    ? ((await res.json().catch(() => null)) as { states?: unknown } | null)
    : null;
  const states = body?.states;
  if (!Array.isArray(states)) {
    console.warn('[community] sweep unanswered', { app, status: res.status });
    return null;
  }
  const answers = new Map<string, SweepAnswer>();
  for (const entry of states as unknown[]) {
    const e = entry as Partial<SweepAnswer> & { id?: unknown };
    if (typeof e?.id === 'string' && typeof e.state === 'string' && STATES.has(e.state)) {
      answers.set(e.id, {
        state: e.state,
        spaces: e.spaces === true,
        organisation: typeof e.organisation === 'string' ? e.organisation : null,
      });
    }
  }
  return answers;
}

// Whether an answer changes the post: gone always does; away does for a listed post (it goes) or a state not yet
// away; public and closed only when the stored state differs.
// By the spaces' rule, a post it did not hold for yet and one whose organisation is another now change too.
const changes = (row: SweepRow, { state, spaces, organisation }: SweepAnswer): boolean =>
  state === 'gone' ||
  state !== row.document_state ||
  (state === 'away' && row.state === 'listed') ||
  (spaces && (row.space_rule === 0 || organisation !== row.organisation));

// The answers as one sync, and the whole batch stamped checked, in one D1 batch. Answers how many posts it removed or
// changed the state of.
async function applySweep(
  env: Env,
  app: CommunityApp,
  rows: SweepRow[],
  answers: Map<string, SweepAnswer>,
  now: number,
): Promise<number> {
  const sync: CommunityAppSync = { documents: [], gone: [] };
  for (const row of rows) {
    const answer = answers.get(row.document);
    if (!answer || !changes(row, answer)) continue;
    const { state, spaces, organisation } = answer;
    if (spaces) sync.spaces = true;
    if (state === 'gone') sync.gone.push(row.document);
    else
      sync.documents.push({
        document: row.document,
        state,
        ...(spaces ? { spaces: true, organisation } : {}),
      });
  }
  await env.COMMUNITY_DB.batch([
    ...syncStatements(env, app, sync, rows),
    env.COMMUNITY_DB.prepare(
      'UPDATE posts SET checked_at = ? WHERE app = ? AND id IN (SELECT value FROM json_each(?))',
    ).bind(now, app, JSON.stringify(rows.map((r) => r.id))),
  ]);
  return sync.gone.length + sync.documents.length;
}

// One app's run: nothing due, or no answer, changes nothing.
export async function sweepApp(env: Env, app: CommunityApp, now: number): Promise<number> {
  if (!appKey(env, app) || !appOrigin(env, app)) return 0;
  const rows = await claimSweepBatch(env, app, now);
  if (rows.length === 0) return 0;
  const answers = await askAppStates(env, app, rows);
  if (!answers) return 0;
  const changed = await applySweep(env, app, rows, answers, now);
  const organisations = [...answers.values()].flatMap((a) => a.organisation ?? []);
  await refreshOrganisations(env, [...new Set(organisations)]);
  if (changed > 0) console.info('[community] swept', { app, checked: rows.length, changed });
  return changed;
}

// The cron's run: every app in turn, one failing never stopping the others.
export async function sweepCommunity(env: Env, now = Date.now()): Promise<void> {
  for (const app of COMMUNITY_APPS) {
    try {
      await sweepApp(env, app, now);
    } catch (error) {
      console.error('[community] sweep failed', { app, error: String(error) });
    }
  }
}
