// A run its item watches (liveworkspace/docs/specs/018-automations/automations.md "Runs, limits and loops": "A run its
// item watches"; blueprint item-engine.md the same): what an app that keeps its own record of what a trigger reached
// hears of each step, so nothing already reached is reached twice and nothing that failed goes unsaid. Types only.
import type { ItemPart, ItemRun } from '../../item';

/** How a watched step went. `limit`: a day's or an hour's cap held it back, and it may be tried again from `until`.
 *  `month`: the owner's runs are used. `unsure`: it may have gone, and nobody can say. `reached`: the typed-in
 *  addresses an email went to. */
export type WatchedOutcome = {
  ok: boolean;
  text: string;
  limit?: { until: number };
  month?: true;
  unsure?: true;
  reached?: readonly string[];
};

/** What a watched step may do: `skip`, nothing (it was done before); `except`, all but these addresses. */
export type WatchedStart = { skip: string } | { except: readonly string[] };

export interface RunWatch {
  /** Before a step acts. Null: it goes on as it is. */
  begin(step: ItemPart, at: string): WatchedStart | null;
  ended(step: ItemPart, at: string, outcome: WatchedOutcome): void;
  /** What a step is known by to the services it pushes to, in place of the run's own id and the step's number. */
  key(step: ItemPart, at: string): string;
  /** The run as it ended, once; null when it never started, with `why` when a limit stopped it. */
  over(run: ItemRun | null, why?: 'day' | 'month'): void;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** The next UTC day: when a day's limit starts again. */
export const nextDay = (now: number): number => (Math.floor(now / DAY_MS) + 1) * DAY_MS;
