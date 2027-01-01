// Who is asking, as the person's object is told by the Worker, and the one check every request to it passes.
import type { ItemAgentVia } from '@liveworkspace/index-client';
import { can, type Doing, type Level } from '@livepeople/people';

export type Caller = {
  /** Their account's id. */
  id: string;
  name: string;
  /** The assistant or script acting for them, or null for a person in a browser. */
  agent: string | null;
  /** The door that assistant or script came in by. */
  via?: ItemAgentVia;
  /** What the index's grant gives them, or null for someone it gives nothing. */
  level: Level | null;
  /** The person's space as the caller is told of it: null for their own. */
  team?: string | null;
};

export type Answer = { status: number; body: unknown };

export const answer = (status: number, body: unknown = null): Answer => ({ status, body });
export const refuse = (status: number, error: string, more: object = {}): Answer =>
  answer(status, { error, ...more });

/** The same answer for no such person and for one they can't open, so a guess learns nothing. */
export const NOT_FOUND = refuse(404, 'not_found');
export const FORBIDDEN = refuse(403, 'forbidden');
/** What an assistant asks for that only a human may do. */
export const NEEDS_A_PERSON = refuse(403, 'needs_a_person');

/** Null to go on, or the refusal. */
export function gate(caller: Caller, doing: Doing, about = { mine: false }): Answer | null {
  if (can(caller.level, doing, about)) return null;
  return can(caller.level, 'read') ? FORBIDDEN : NOT_FOUND;
}
