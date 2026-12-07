'use client';

// Your Ideas (docs/specs/026-plan/public-roadmap.md "Your Ideas"): the ideas this browser suggested on this roadmap,
// newest first, each with where it is now: its column (in its colour, with its votes, opening its view) while it is on
// the roadmap, In Review while it waits in a column the page does not show, Closed once archived.
import { useId } from 'react';
import type { RoadmapMyIdea } from '@liveplanner/api-schema';
import type { FormLook } from '@liveplanner/project';
import { RoadmapDialogHeader, RoadmapDialogShell } from './RoadmapDialogShell';
import { Dot, Glyph, dotColor } from './roadmap-ui';

function StatePill({ idea }: { idea: RoadmapMyIdea }) {
  if (idea.state === 'shown')
    return (
      <span
        className="inline-flex max-w-[45%] shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold text-slate-800 dark:text-slate-100"
        style={{ background: `color-mix(in srgb, ${dotColor(idea.color)} 14%, transparent)` }}
      >
        <Dot color={idea.color} />
        <span className="text-optical-line truncate">{idea.column}</span>
      </span>
    );
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${
        idea.state === 'review'
          ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
      }`}
    >
      <span className="text-optical-line">{idea.state === 'review' ? 'In Review' : 'Closed'}</span>
    </span>
  );
}

export function YourIdeasDialog({
  look,
  ideas,
  onOpenIdea,
  onClose,
}: {
  look: FormLook;
  // null while they are read.
  ideas: readonly RoadmapMyIdea[] | null;
  onOpenIdea: (cardId: string) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  return (
    <RoadmapDialogShell look={look} open onClose={onClose} titleId={titleId}>
      <RoadmapDialogHeader
        titleId={titleId}
        icon={<Glyph.ideaLarge />}
        title="Your Ideas"
        line="Ideas you suggested from this browser, and where they are now."
        onClose={onClose}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {ideas === null ? (
          <p role="status" className="px-3 py-8 text-center text-[14px] text-slate-500">
            Loading your ideas…
          </p>
        ) : ideas.length === 0 ? (
          <p className="px-3 py-8 text-center text-[14px] text-slate-500 dark:text-slate-400">
            Ideas you suggest from this browser show here.
          </p>
        ) : (
          <ul className="flex flex-col">
            {ideas.map((idea) => {
              const body = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium text-slate-900 dark:text-slate-50">
                      {idea.title}
                    </span>
                    {idea.state === 'shown' && idea.votes !== undefined ? (
                      <span className="text-[12px] tabular-nums text-slate-500 dark:text-slate-400">
                        {idea.votes} {idea.votes === 1 ? 'vote' : 'votes'}
                      </span>
                    ) : idea.state === 'review' ? (
                      <span className="text-[12px] text-slate-500 dark:text-slate-400">
                        The team is reading it.
                      </span>
                    ) : null}
                  </span>
                  <StatePill idea={idea} />
                </>
              );
              return (
                <li key={idea.id}>
                  {idea.state === 'shown' ? (
                    <button
                      type="button"
                      onClick={() => onOpenIdea(idea.id)}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--form-accent)_7%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--form-accent)]"
                    >
                      {body}
                    </button>
                  ) : (
                    <div className="flex items-center gap-3 px-3 py-2.5">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </RoadmapDialogShell>
  );
}
