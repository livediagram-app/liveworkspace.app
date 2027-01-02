'use client';

// History (docs/specs/040-publishing/publishing.md "Roll Back"): the last publishes, each with when, who and its
// weight; Roll Back on each kept build that is not the live one. Rolling back is instant: the live address points at
// the old build's files, nothing is built again.
import { useState } from 'react';
import { Button } from '@livesites/ui';
import type { BuildSummary, TimedChange } from '@livesites/api-schema/publish';
import { rollBackTo } from './publish-client';
import { ActionError, PanelHeading, useNow } from './publish-ui';
import { historyWords, timedHistoryWords, whenWords } from './publish-words';
import { takeDownNow } from '../timed/timed-client';
import { usePublishAction } from './usePublishAction';

const NONE: readonly TimedChange[] = [];
/** Rows shown before Show All (publishing.md "The Publish panel" 8: the last three, and the live one). */
const FIRST_ROWS = 3;

export function PublishHistory({
  history,
  liveBuildId,
  canPublish,
  locked,
  timed = NONE,
}: {
  history: BuildSummary[];
  liveBuildId: string | null;
  canPublish: boolean;
  /** A publish is running: nothing rolls back under it. */
  locked: boolean;
  /** The site's timed changes: one that is showing can be taken down from its own line. */
  timed?: readonly TimedChange[];
}) {
  const [all, setAll] = useState(false);
  const action = usePublishAction();
  const now = useNow(60_000);
  if (history.length === 0) return null;
  // After a roll back the live build can be older than the last three: it shows too, so its Live tag always does.
  const liveAt = history.findIndex((b) => b.id === liveBuildId);
  const first = history.filter((_, i) => i < FIRST_ROWS || i === liveAt);
  const rows = all ? history : first;
  // With a timed change live, the last publish under it is what the site is already on.
  const under = history.find((b) => b.id === liveBuildId)?.timed
    ? history.find((b) => !b.timed)?.id
    : undefined;
  return (
    <section aria-labelledby="publish-history" className="flex flex-col gap-2">
      <PanelHeading id="publish-history">History</PanelHeading>
      <ol className="flex flex-col">
        {rows.map((b) => {
          const live = b.id === liveBuildId;
          // Undone from the line that put it up, while it still shows: the newest of its rule's.
          const up =
            b.timed &&
            b.timed.did !== 'down' &&
            rows.find((o) => o.timed?.rule === b.timed!.rule) === b
              ? timed.find((c) => c.rule === b.timed!.rule && c.state === 'showing')
              : undefined;
          return (
            <li
              key={`${b.id}-${b.at}`}
              className="flex items-center gap-3 border-b border-slate-100 py-2 last:border-b-0 dark:border-slate-800"
            >
              <div className="min-w-0 flex-1 leading-snug">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {b.timed ? timedHistoryWords(b.timed) : whenWords(b.at, now)}
                  {live ? (
                    <span className="ml-2 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                      Live
                    </span>
                  ) : null}
                </p>
                <p className="break-words text-xs text-slate-500 dark:text-slate-400">
                  {b.timed ? `${whenWords(b.at, now)}. ` : ''}
                  {historyWords(b, history)}
                </p>
              </div>
              {canPublish && up ? (
                <Button
                  size="xs"
                  variant="secondary"
                  disabled={locked || action.busy !== null}
                  aria-label={`Take down ${up.name}`}
                  onClick={() => void action.run(b.id, takeDownNow(up.rule))}
                >
                  {action.busy === b.id
                    ? 'Taking Down'
                    : up.parts.some((p) => p.kind === 'notice')
                      ? 'Take Down'
                      : 'Undo'}
                </Button>
              ) : null}
              {canPublish &&
              !live &&
              b.kept &&
              b.kind === 'publish' &&
              !b.timed &&
              b.id !== under ? (
                <Button
                  size="xs"
                  variant="secondary"
                  disabled={locked || action.busy !== null}
                  aria-label={`Roll back to the publish from ${whenWords(b.at, now).toLowerCase()}`}
                  onClick={() => void action.run(b.id, (who, d) => rollBackTo(who, d, b.id))}
                >
                  {action.busy === b.id ? 'Rolling Back' : 'Roll Back'}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ol>
      {action.error ? <ActionError message={action.error.message} /> : null}
      {history.length > first.length ? (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="self-start text-sm font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
        >
          {all ? 'Show Fewer' : `Show All ${history.length}`}
        </button>
      ) : null}
    </section>
  );
}
