'use client';

// The Courses view's overview (docs/specs/030-knowledgebase/courses.md "The overview"; owner's pick, Option 1 "Shelf
// and Guide" of "Courses Overview: Design Options"): a shelf of course cards beside a guide. Each card wears a cover in
// one of six tints, says my progress and, for an Editor, the team's, and carries its two actions as real buttons (Start,
// Continue or Look Back, and Edit), everything else in its ⋯ menu. Chips and a search narrow the shelf. On wide
// screens a sidebar puts the numbers at a glance over an illustrated How Courses Work; narrower, the guide runs as a
// strip above the shelf. No Study | Build switch: Study and Edit are on every card.
import { useNow } from '@liveworkspace/workbench/hooks/ui/useNow';
import { useState } from 'react';
import { Button, CountBadge, lucideGlyph } from '@liveknowledge/ui';
import { CourseProblem, type CourseProblemKind } from './CourseProblem';
import type { CourseSummary, CoursesResponse } from '@liveknowledge/api-schema';
import { lucideSearch, lucideX } from '@liveworkspace/icons/lucide';
import { Shelf } from './CourseCard';
import { AtAGlance, YourLearning } from './CourseListSidebar';
import { Guide, GuideIcon, GuideStrip, setGuideHidden, useGuideHidden } from './CourseGuide';
import { EmptyEditor, EmptyLearner, Loading } from './CourseListEmpty';
import { isMine, isOverdue, type Filter, type CourseListActions } from './course-list-parts';

export type { CourseListActions, CoursePanel } from './course-list-parts';

const SearchIcon = lucideGlyph(lucideSearch, 15);
const ClearIcon = lucideGlyph(lucideX, 14);

type ListState =
  | { status: 'loading' }
  | { status: 'ready'; data: CoursesResponse }
  | { status: 'failed'; kind: CourseProblemKind };

// ---- The view ----

export function CourseList({ state, actions }: { state: ListState; actions: CourseListActions }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const guideHidden = useGuideHidden();
  // A minute's grain is enough for Due and Overdue.
  const now = useNow(true, 60_000);

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'failed')
    return <CourseProblem what="courses" kind={state.kind} onRetry={actions.onRetry} />;

  const { builds } = state.data;
  // A learner sees only Open courses; a Draft waits for its Editors.
  const all = builds ? state.data.courses : state.data.courses.filter((c) => c.state === 'open');
  if (all.length === 0)
    return builds ? <EmptyEditor onCreate={actions.onCreate} /> : <EmptyLearner />;

  const chips: { value: Filter; label: string; count: number }[] = builds
    ? [
        { value: 'all', label: 'All', count: all.length },
        { value: 'mine', label: 'Assigned to Me', count: all.filter(isMine).length },
        { value: 'open', label: 'Open', count: all.filter((c) => c.state === 'open').length },
        { value: 'draft', label: 'Draft', count: all.filter((c) => c.state === 'draft').length },
        { value: 'overdue', label: 'Overdue', count: all.filter((c) => isOverdue(c, now)).length },
      ]
    : [
        { value: 'all', label: 'All', count: all.length },
        { value: 'todo', label: 'To Do', count: all.filter((c) => !c.mine.passed).length },
        { value: 'passed', label: 'Passed', count: all.filter((c) => c.mine.passed).length },
        { value: 'overdue', label: 'Overdue', count: all.filter((c) => isOverdue(c, now)).length },
      ];
  const keeps: Record<Filter, (c: CourseSummary) => boolean> = {
    all: () => true,
    mine: isMine,
    open: (c) => c.state === 'open',
    draft: (c) => c.state === 'draft',
    overdue: (c) => isOverdue(c, now),
    todo: (c) => !c.mine.passed,
    passed: (c) => !!c.mine.passed,
  };
  const words = query.trim().toLowerCase();
  const shown = all.filter(
    (c) =>
      keeps[filter](c) &&
      (!words ||
        c.title.toLowerCase().includes(words) ||
        (c.description ?? '').toLowerCase().includes(words)),
  );
  const mine = shown.filter(isMine);
  const rest = shown.filter((c) => !isMine(c));
  const nearCap = builds && all.length >= state.data.max - 5;

  return (
    <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-6 px-4 pt-5 pb-10 sm:px-6 xl:overflow-y-auto xl:px-7">
        {/* Narrower than the sidebar wants, the guide runs as a strip above the shelf; on a phone, below it, so the
            courses come first. */}
        {!guideHidden ? (
          <div className="max-sm:hidden xl:hidden">
            <GuideStrip builds={builds} />
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2.5">
          <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
            {chips.map((chip) => {
              const on = filter === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFilter(chip.value)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold whitespace-nowrap motion-safe:transition-colors motion-safe:duration-micro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 max-sm:h-9 ${
                    on
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <span className="text-optical-centre">{chip.label}</span>
                  <CountBadge count={chip.count} tone={on ? 'neutral' : 'brand'} />
                </button>
              );
            })}
          </div>
          <span className="flex-1" />
          {guideHidden ? (
            <Button variant="ghost" size="xs" onClick={() => setGuideHidden(false)}>
              <GuideIcon />
              <span>How Courses Work</span>
            </Button>
          ) : null}
          <label className="flex h-8 w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-slate-400 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/25 sm:w-56 dark:border-slate-700 dark:bg-slate-900">
            <SearchIcon />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search courses"
              aria-label="Search courses"
              className="min-w-0 flex-1 bg-transparent text-[13px] text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear the search"
                onClick={() => setQuery('')}
                className="rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <ClearIcon />
              </button>
            ) : null}
          </label>
        </div>
        {shown.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 px-6 py-10 text-center text-[13.5px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No courses match. Try another filter{words ? ' or other words' : ''}.
          </p>
        ) : null}
        {mine.length ? (
          <Shelf
            title="Assigned to You"
            courses={mine}
            builds={builds}
            actions={actions}
            now={now}
          />
        ) : null}
        {rest.length ? (
          <Shelf
            title={
              builds
                ? mine.length
                  ? 'Everything Else'
                  : 'All Courses'
                : mine.length
                  ? 'Also Open to You'
                  : 'Open to You'
            }
            note={
              nearCap
                ? `${all.length} of ${state.data.max}, the most a knowledgebase holds`
                : undefined
            }
            courses={rest}
            builds={builds}
            actions={actions}
            now={now}
          />
        ) : null}
      </div>
      <aside
        aria-label="About courses"
        className="flex w-full flex-col gap-5 border-slate-200 bg-slate-50/70 px-4 pt-5 pb-10 max-xl:border-t sm:px-6 xl:w-[22rem] xl:flex-none xl:overflow-y-auto xl:border-l xl:px-5 dark:border-slate-800 dark:bg-slate-950/40"
      >
        {builds ? (
          <AtAGlance courses={all} now={now} filter={filter} onFilter={setFilter} />
        ) : (
          <YourLearning courses={all} now={now} />
        )}
        {!guideHidden ? (
          <div className="max-xl:hidden">
            <Guide builds={builds} />
          </div>
        ) : null}
        {!guideHidden ? (
          <div className="sm:hidden">
            <GuideStrip builds={builds} />
          </div>
        ) : null}
      </aside>
    </div>
  );
}
