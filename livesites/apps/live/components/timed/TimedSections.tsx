'use client';
// The timed changes in the Publish panel (docs/specs/040-publishing/timed-changes.md "What people see"): Waiting for
// You, then Timed Changes, above What Gets Published. Neither is drawn with nothing in it.
import type { PublishStatus } from '@livesites/api-schema/publish';
import { PanelHeading } from '@/components/publish/publish-ui';
import { AskCard } from './AskCard';
import { TimedCard } from './TimedCard';

export function TimedSections({ status }: { status: PublishStatus }) {
  const asks = status.asks ?? [];
  const timed = status.timed ?? [];
  // A question answered stays a little under those still open, so its answer is seen.
  const shown = asks
    .filter((a) => a.state === 'waiting')
    .concat(asks.filter((a) => a.state !== 'waiting').slice(0, 2));
  return (
    <>
      {shown.length ? (
        <section aria-labelledby="publish-asks" className="flex flex-col gap-2.5">
          <PanelHeading id="publish-asks">Waiting for You</PanelHeading>
          <ul className="flex flex-col gap-2.5">
            {shown.map((a) => (
              <li key={a.id}>
                <AskCard ask={a} can={status.can.publish} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {timed.length ? (
        <section aria-labelledby="publish-timed" className="flex flex-col gap-2.5">
          <PanelHeading id="publish-timed">Timed Changes</PanelHeading>
          <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200 px-3.5 dark:divide-slate-800 dark:border-slate-700">
            {timed.map((c) => (
              <li key={c.rule} className="py-3">
                <TimedCard change={c} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

/** Said under What Gets Published while there are any: what a publish doesn't take with it, and what takes none. */
export const TIMED_APART = 'Timed changes go live by themselves and never take these with them.';
