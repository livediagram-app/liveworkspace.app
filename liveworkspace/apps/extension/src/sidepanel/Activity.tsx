// An item's recent History beside it (extension.md "Side panel" "The item"): who did what, newest first, a comment's
// words quoted, and a run of the same person's edits told once ("Sam edited it · 4 times"). Read again every minute
// while the panel is in view, and when the item changes.
import { useEffect, useState } from 'react';
import type { ActivityView } from '../shared/types';
import { Avatar } from '../ui/Avatar';
import { RpcError } from '../shared/rpc';
import { rpc } from '../ui/rpc';
import { ago } from '../ui/time';

const REFRESH_MS = 60_000;

export type ActivityRun = ActivityView & { count: number };

/** Folds a run of the same person doing the same wordless thing (edits, mostly) into its newest line. */
export function runsOf(lines: readonly ActivityView[]): ActivityRun[] {
  const runs: ActivityRun[] = [];
  for (const line of lines) {
    const last = runs.at(-1);
    if (last && !last.text && !line.text && last.who === line.who && last.what === line.what)
      last.count += 1;
    else runs.push({ ...line, count: 1 });
  }
  return runs;
}

export function Activity({ itemId, updatedAt }: { itemId: string; updatedAt: number }) {
  const [lines, setLines] = useState<ActivityView[] | null>(null);
  // Why it has no lines: `private` when the index keeps its history for its owner and team only (an item shared with
  // the person by a link answers 404), else what went wrong, with Try Again.
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    const read = () => {
      if (document.visibilityState === 'hidden') return;
      void rpc.history({ id: itemId }).then(
        (next) => {
          if (!live) return;
          setLines(next);
          setFailed(null);
        },
        (error: unknown) => {
          if (!live) return;
          if (error instanceof RpcError && (error.code === 'not_found' || error.code === 'refused'))
            setFailed('private');
          else setFailed(error instanceof Error && error.message ? error.message : 'unknown');
        },
      );
    };
    read();
    const timer = setInterval(read, REFRESH_MS);
    document.addEventListener('visibilitychange', read);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', read);
    };
  }, [itemId, updatedAt, attempt]);

  return (
    <section aria-labelledby="activity" className="px-3.5 pb-3">
      <h2
        id="activity"
        className="mb-1.5 text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400"
      >
        Activity
      </h2>
      {lines === null && failed === null && (
        <div className="h-24 animate-shimmer rounded-lg bg-slate-100 dark:bg-slate-800" />
      )}
      {failed === 'private' && lines === null && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Its activity shows to its owner and team. It was shared with you by a link.
        </p>
      )}
      {failed !== null && failed !== 'private' && lines === null && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Its activity didn’t load ({failed}).{' '}
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="cursor-pointer font-semibold text-slate-700 underline-offset-2 hover:underline dark:text-slate-200"
          >
            Try Again
          </button>
        </p>
      )}
      {lines?.length === 0 && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Nothing has happened here lately.
        </p>
      )}
      <ol className="relative">
        {runsOf(lines ?? []).map((run, i, all) => (
          <li key={run.id} className="relative flex gap-2.5 pb-3 last:pb-0">
            {i < all.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute top-7 bottom-0 left-[11px] w-px bg-slate-200 dark:bg-slate-800"
              />
            )}
            <Avatar name={run.self ? 'You' : run.who} size={22} />
            <div className="min-w-0 flex-1 pt-0.5 text-xs leading-snug">
              <p className="text-slate-700 dark:text-slate-200">
                <b className="font-semibold text-slate-900 dark:text-white">{run.who}</b> {run.what}
                {run.count > 1 && (
                  <span className="text-slate-500 dark:text-slate-400"> · {run.count} times</span>
                )}
              </p>
              {run.text && (
                <p className="mt-1 line-clamp-3 rounded-lg bg-slate-50 px-2.5 py-1.5 text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  {run.text}
                </p>
              )}
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{ago(run.at)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
