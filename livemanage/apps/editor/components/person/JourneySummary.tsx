'use client';

// How far along a journey is, at a glance: each phase's share, how many steps are done and what is next.
import { progressOf, stepDoneOn, stepsOf, type Journey } from '@livemanage/people';
import { Bar, Quiet } from './bits';

export function JourneySummary({ journey }: { journey: Journey }) {
  const { done, all } = progressOf(journey);
  const next = stepsOf(journey).find((step) => stepDoneOn(journey, step) === null);
  return (
    <>
      <ol className="flex gap-1.5">
        {journey.phases.map((phase) => {
          const part = progressOf(journey, phase);
          return (
            <li key={phase.id} className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Bar share={part.all ? part.done / part.all : 0} />
              <span className="truncate text-[13px] text-body">{phase.title}</span>
            </li>
          );
        })}
      </ol>
      <Quiet className="wrap-anywhere">
        {next ? `${done} of ${all} steps done. Next: ${next.title}.` : `All ${all} steps done.`}
      </Quiet>
    </>
  );
}
