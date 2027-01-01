// What stops when a person leaves a space (liveworkspace/docs/specs/003-accounts/accounts.md "What stops when a person
// leaves"): one place for whatever is theirs in a space and must not outlive their place in it, whichever way they go
// (leaving, being removed, their account closing). Two kinds:
//
// - `LeavingStep`s act before their access ends, on something another service runs: each answers only once it has
//   stopped, and one that can't say so keeps the person in (503), so nothing goes on for someone who is out. What it has
//   to tell comes after they have gone.
// - The statements (`leavingStatements`, `leavingEveryTeamStatements`) go in the batch that ends their access, for what
//   this database holds.
//
// Something else that must stop with them is added to one of the two; nothing that calls them changes.

import { myWorkId } from '@liveworkspace/api-schema/my-work';
import type { KeyProviderId } from '@liveworkspace/ai';
import { aiKeyLeavingStep, teamAiKeyEvent } from '../ai-keys/notify.ts';
import { billingLeavingStep } from '../billing-notice.ts';
import { driveLeavingStep } from '../drive-leaving.ts';
import type { Env } from '../env.ts';
import { ownSpaceLeavingStep } from '../own-spaces/settle.ts';
import { endingLeavingStep } from './ending.ts';
import { readOwnSpace } from './own-space.ts';
import { type Actor, fail, ok, type Result } from './shared.ts';

/** Who is going, from which spaces, and why: they left or were removed (`left`), or their account is closing. `actorId`
 *  is whoever did it, themselves included. `place` names the place they are leaving (their member row, their time as an
 *  organisation's admin): tried again it is the same one, and back in and out again another; an account closes once. */
export type Leaving = {
  userId: string;
  spaces: readonly string[];
  reason: 'left' | 'closed';
  actorId: string;
  place?: string;
};

/** Run once they have gone; never throws. */
export type AfterLeaving = () => Promise<void>;

export interface LeavingStep {
  /** What the caller answers when it couldn't be confirmed. */
  refusal: string;
  /** Stops it, and answers once it has: what to do after they have gone, null for nothing, or `failed`. */
  stop(leaving: Leaving): Promise<AfterLeaving | null | 'failed'>;
  /** When it is done, by why they are going (`TURN`): each turn starts once the one before has stopped, and finds what it
   *  left. With none, last. */
  turn?(reason: Leaving['reason']): number;
}

/** `late`: what an account that stays open would have been changed by for nothing, so after all that can refuse. */
export const TURN = { first: 0, refusing: 1, late: 2, rest: 3 } as const;

/** Every step, for a request: what `removeMember`, an organisation's admin's removal and an account's close run. */
export const leavingSteps = (env: Env): LeavingStep[] => [
  ownSpaceLeavingStep(env),
  endingLeavingStep(env),
  driveLeavingStep(env),
  aiKeyLeavingStep(env),
  billingLeavingStep(env),
];

/** Runs `steps` before anything ends: what to run after, or the refusal of one that couldn't be confirmed. */
export type StopBefore = (leaving: Leaving) => Promise<Result<AfterLeaving>>;

export const stopBeforeLeaving =
  (steps: readonly LeavingStep[]): StopBefore =>
  async (leaving) => {
    if (leaving.spaces.length === 0) return ok(async () => {});
    const after: AfterLeaving[] = [];
    for (const now of Object.values(TURN)) {
      const turn = steps.filter((s) => (s.turn?.(leaving.reason) ?? TURN.rest) === now);
      const outcomes = await Promise.all(turn.map((step) => step.stop(leaving)));
      const failed = outcomes.indexOf('failed');
      if (failed >= 0) return fail(503, turn[failed]!.refusal);
      after.push(...outcomes.filter((outcome) => typeof outcome === 'function'));
    }
    return ok(async () => {
      for (const then of after) await then();
    });
  };

/** For a caller with nothing outside this database to stop (a test, an earlier account). */
export const NOTHING_TO_STOP: StopBefore = stopBeforeLeaving([]);

/** Every space `userId` may run something of theirs in: those they are in, their organisations', and their own My Work. */
export async function spacesOf(db: D1Database, userId: string): Promise<string[]> {
  const { results } = await db
    .prepare(
      `SELECT m.teamId AS id FROM team_member m JOIN team t ON t.id = m.teamId
       WHERE m.userId = ?1 AND m.status = 'joined' AND t.deletedAt IS NULL
       UNION
       SELECT t.id FROM team t JOIN organisation_admin a ON a.organisationId = t.organisationId
       WHERE a.userId = ?1 AND t.deletedAt IS NULL`,
    )
    .bind(userId)
    .all<{ id: string }>();
  // A My Work nobody was added to has no row, until it is an ordinary space.
  const mine = (await readOwnSpace(db, userId)) ? [] : [myWorkId(userId)];
  return [...new Set([...mine, ...results.map((row) => row.id)])];
}

/** The statements for one team, in the batch that removes them, each only if they went (`gone`): an AI key they
 *  added (ai-keys.md "When people join and leave": their provider bills it, and once out they could no longer remove it),
 *  written to the audit log. Its other admins are emailed after (`aiKeyLeavingStep`). */
export async function leavingStatements(
  db: D1Database,
  who: { teamId: string; teamName: string; userId: string | null; actor: Actor; at: number },
  gone: { sql: string; args: unknown[] },
): Promise<D1PreparedStatement[]> {
  const { teamId, teamName, userId, actor, at } = who;
  if (!userId) return [];
  const key = await db
    .prepare(
      `SELECT provider FROM ai_key WHERE owner_kind = 'team' AND owner_id = ? AND set_by = ?`,
    )
    .bind(teamId, userId)
    .first<{ provider: KeyProviderId }>();
  return [
    // Whether or not one was read above: they may have saved it since.
    db
      .prepare(
        `DELETE FROM ai_key WHERE owner_kind = 'team' AND owner_id = ? AND set_by = ? AND ${gone.sql}`,
      )
      .bind(teamId, userId, ...gone.args),
    ...(key
      ? [
          teamAiKeyEvent(
            db,
            { teamId, teamName, actor, change: 'removed', provider: key.provider, at },
            gone,
          ),
        ]
      : []),
  ];
}

/** The same for every team at once, in the batch that closes their account. */
export const leavingEveryTeamStatements = (
  db: D1Database,
  userId: string,
): D1PreparedStatement[] => [
  db.prepare(`DELETE FROM ai_key WHERE owner_kind = 'team' AND set_by = ?`).bind(userId),
];
