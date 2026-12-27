'use client';

// A team's or an organisation's Courses tab (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Courses
// tab", owner's pick 2026-12-15: option 4, "List and Course"): the courses as a short grouped list, and the open one
// beside it with room to explain itself (its cover, what it covers, its knowledgebase, pages, due date and who it is
// for, the reader's pages as steps and one large button). Admins see the space's progress (a ring and four figures,
// with Results); an organisation's add each team as a row. On a narrow pane the list and the course are two screens.
// The course itself is the knowledgebase's: every button opens it there.

import { Tooltip } from '@liveworkspace/ui';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { SpaceCourse, SpaceCourses } from '@liveworkspace/index-client';
import { FOCUS_RING, MUTED } from '../../ui/classes';
import { FindField } from '../../ui/FindField';
import { ChevronLeftIcon, ChevronRightIcon } from '../../ui/icons';
import { keyOf, RowLine, share, Tile } from './course-bits';
import { CoursePane } from './CoursePane';
import { CoursesSkeleton, Unread } from './CoursesStates';
import type { SpaceCoursesState } from './useSpaceCourses';

// ---------- The tab ----------

// The pane's @3xl (48rem): narrower, the list and the course are two screens.
const NARROW_PX = 768;

export function SpaceCoursesTab({
  state,
  organisation,
}: {
  state: SpaceCoursesState;
  /** An organisation's tab: its courses' progress team by team, no rows of the reader's own. */
  organisation: boolean;
}) {
  const { data, error, retry } = state;
  if (!data) return error ? <Unread onRetry={retry} /> : <CoursesSkeleton />;
  return <Loaded data={data} organisation={organisation} />;
}

function Loaded({ data, organisation }: { data: SpaceCourses; organisation: boolean }) {
  // Due and overdue are judged against the time the courses were read.
  const [now] = useState(() => Date.now());
  const [find, setFind] = useState('');
  const [chosen, setPicked] = useState<string | null>(null);
  const shownCourses = useMemo(() => {
    const q = find.trim().toLowerCase();
    return q
      ? data.courses.filter(
          (c) => c.title.toLowerCase().includes(q) || c.item.title.toLowerCase().includes(q),
        )
      : data.courses;
  }, [data.courses, find]);
  const groups = useMemo((): [string, SpaceCourse[]][] => {
    if (organisation) return [['Asked of the Organisation', shownCourses]];
    const toDo = shownCourses.filter((c) => c.mine && c.mine.passedAt === undefined);
    const passed = shownCourses.filter((c) => c.mine && c.mine.passedAt !== undefined);
    const others = shownCourses.filter((c) => !c.mine);
    return [
      ['To Do', toDo],
      ['Passed', passed],
      ['Not Assigned to You', others],
    ];
  }, [shownCourses, organisation]);
  const order = groups.flatMap(([, g]) => g);
  // The course chosen; on a wide pane the first shows until one is. One that has closed since is no longer chosen, so a
  // narrow pane goes back to the list rather than showing another course in its place.
  const picked = order.some((c) => keyOf(c) === chosen) ? chosen : null;
  const open = order.find((c) => keyOf(c) === picked) ?? order[0] ?? null;
  const openKey = open ? keyOf(open) : null;
  const rows = useRef<Map<string, HTMLButtonElement>>(new Map());
  // Whether the pane is narrow (the list and the course two screens, as the container queries draw it), for what
  // assistive technology hears: no course is open there until one is picked.
  const root = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = root.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) =>
      setNarrow((entry?.contentRect.width ?? 0) < NARROW_PX),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const listId = useId();

  // Arrow keys walk the list, as a mail client's does; the course opens as the row is reached.
  const step = (from: string, by: number) => {
    const at = order.findIndex((c) => keyOf(c) === from);
    const next = order[Math.max(0, Math.min(order.length - 1, at + by))];
    if (!next) return;
    setPicked(keyOf(next));
    rows.current.get(keyOf(next))?.focus();
  };

  return (
    <div ref={root} className="flex items-start gap-5 @5xl:gap-6" data-space-courses="">
      <nav
        aria-label="Courses"
        className={`flex w-full shrink-0 flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] @3xl:w-[17.5rem] @5xl:w-[21rem] dark:border-slate-700 dark:bg-slate-800 ${
          picked ? '@max-[48rem]:hidden max-sm:hidden' : ''
        }`}
      >
        {data.courses.length > 4 ? (
          <div className="px-1 pb-1.5 pt-1">
            <FindField value={find} onChange={setFind} label="Find a course" />
          </div>
        ) : null}
        {order.length === 0 ? (
          <p className={`m-0 px-3 py-6 text-center text-[13px] ${MUTED}`}>
            No course matches “{find.trim()}”.
          </p>
        ) : null}
        {groups
          .filter(([, g]) => g.length > 0)
          .map(([label, g]) => (
            <section key={label} aria-labelledby={`${listId}-${label}`} className="flex flex-col">
              <h3
                id={`${listId}-${label}`}
                className="m-0 flex items-center gap-1.5 px-3 pb-1 pt-2.5 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-slate-500 dark:text-slate-400"
              >
                {label}
                <span className="font-medium normal-case tracking-normal tabular-nums">
                  {g.length}
                </span>
              </h3>
              <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                {g.map((c) => {
                  const k = keyOf(c);
                  const on = k === openKey;
                  const pct = c.counts ? share(c.counts) : null;
                  return (
                    <li key={k}>
                      <button
                        type="button"
                        ref={(el) => {
                          if (el) rows.current.set(k, el);
                          else rows.current.delete(k);
                        }}
                        aria-current={on && (picked || !narrow) ? 'true' : undefined}
                        onClick={() => setPicked(k)}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                            e.preventDefault();
                            step(k, e.key === 'ArrowDown' ? 1 : -1);
                          }
                        }}
                        className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-micro motion-reduce:transition-none ${FOCUS_RING} ${
                          on && picked
                            ? 'bg-brand-50 ring-1 ring-inset ring-brand-200 dark:bg-brand-500/10 dark:ring-brand-500/40'
                            : on
                              ? // The first course, shown beside the list on a wide pane; on a narrow one nothing is open yet.
                                'hover:bg-slate-50 @3xl:bg-brand-50 @3xl:ring-1 @3xl:ring-inset @3xl:ring-brand-200 dark:hover:bg-slate-700/50 @3xl:dark:bg-brand-500/10 @3xl:dark:ring-brand-500/40'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'
                        }`}
                      >
                        <Tile c={c} />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="truncate text-[14px] font-semibold text-slate-900 dark:text-slate-50">
                            {c.title}
                          </span>
                          <RowLine c={c} now={now} organisation={organisation} />
                        </span>
                        {pct !== null ? (
                          <Tooltip label={`${pct}% passed`}>
                            <span className="text-[12.5px] font-bold tabular-nums text-slate-800 dark:text-slate-100">
                              {pct}%
                            </span>
                          </Tooltip>
                        ) : null}
                        <ChevronRightIcon size={16} className={`@3xl:hidden ${MUTED}`} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
      </nav>
      {open ? (
        <div className={`min-w-0 flex-1 ${picked ? '' : '@max-[48rem]:hidden max-sm:hidden'}`}>
          <button
            type="button"
            onClick={() => {
              const back = picked;
              setPicked(null);
              requestAnimationFrame(() => back && rows.current.get(back)?.focus());
            }}
            className={`mb-3 inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-lg pr-2 text-sm font-semibold text-slate-700 @3xl:hidden dark:text-slate-200 ${FOCUS_RING}`}
          >
            <ChevronLeftIcon size={18} />
            All Courses
          </button>
          <CoursePane
            key={openKey}
            c={open}
            now={now}
            organisation={organisation}
            spaceName={data.name}
          />
        </div>
      ) : null}
    </div>
  );
}
