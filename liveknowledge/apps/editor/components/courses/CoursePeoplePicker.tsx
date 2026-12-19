'use client';

// Chosen People's picker (docs/specs/030-knowledgebase/courses.md "Making a course", "Assigning"; Work Tracker 1872):
// a search box, then the team's people as a checklist, me first, filtered by name as I type, with how many are chosen
// and Clear under it. New Course and Learners both use it, so who a course is for is picked the same way at the start
// and changed the same way later. Anyone already chosen who is not among the people the editor knows (someone who
// left the team) stays listed, named from the course's candidates, so unticking them is possible.
import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { COURSE_PEOPLE_MAX, type CourseCandidate } from '@liveknowledge/api-schema';
import { NoMatches, TextInput } from '@liveknowledge/ui';
import { useEditorChrome } from '@/app/document/[id]/EditorContext';
import { useKnowledgePeople, type KnowledgePerson } from '@/components/knowledge/usePageKnowledge';
import { initialsOf } from '@/lib/identity';
import { PeopleIcon, SmallTickIcon } from './course-icons';

/** Who to list: the people the editor knows (me first, the rest by name), then the course's other candidates, then
 *  anyone chosen that neither names. */
export function peopleToList(
  known: readonly KnowledgePerson[],
  candidates: readonly CourseCandidate[],
  chosen: readonly string[],
  me: string | undefined,
): KnowledgePerson[] {
  const seen = new Set<string>();
  const out: KnowledgePerson[] = [];
  const add = (p: KnowledgePerson) => {
    if (seen.has(p.id)) return;
    seen.add(p.id);
    out.push(p);
  };
  const mine = known.find((p) => p.id === me);
  if (mine) add(mine);
  const rest = [...known, ...candidates].filter((p) => p.id !== me);
  rest.sort((a, b) => a.name.localeCompare(b.name));
  for (const p of rest) add(p);
  for (const id of chosen) add({ id, name: 'Someone' });
  return out;
}

/** The people whose name holds every word typed, in any order, ignoring case. */
export function matching(people: readonly KnowledgePerson[], query: string): KnowledgePerson[] {
  const words = query.toLocaleLowerCase().split(' ').filter(Boolean);
  if (words.length === 0) return [...people];
  return people.filter((p) => {
    const name = p.name.toLocaleLowerCase();
    return words.every((w) => name.includes(w));
  });
}

export function CoursePeoplePicker({
  chosen,
  onChange,
  candidates = [],
  label = 'People in this team',
}: {
  chosen: string[];
  onChange: Dispatch<SetStateAction<string[]>>;
  /** The course's own list of whom it may name (a builder's `candidates`), for names the editor doesn't know. */
  candidates?: readonly CourseCandidate[];
  label?: string;
}) {
  const { people: known } = useKnowledgePeople();
  const me = useEditorChrome((s) => s.accountUserId ?? undefined);
  const people = useMemo(
    () => peopleToList(known, candidates, chosen, me),
    [known, candidates, chosen, me],
  );
  const [query, setQuery] = useState('');
  const shown = matching(people, query);
  const full = chosen.length >= COURSE_PEOPLE_MAX;
  // Each change reads the latest list, so quick ticks never lose one.
  const toggle = (id: string) =>
    onChange((now) =>
      now.includes(id)
        ? now.filter((x) => x !== id)
        : now.length >= COURSE_PEOPLE_MAX
          ? now
          : [...now, id],
    );

  return (
    <div data-course-people="" className="flex min-w-0 flex-col gap-2">
      {people.length === 0 ? (
        <p className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-[13px] text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
          <PeopleIcon />
          Nobody to choose yet. Share the knowledgebase with a team first.
        </p>
      ) : (
        <>
          <TextInput
            type="search"
            value={query}
            aria-label="Find a person"
            placeholder="Find a person"
            onChange={(e) => setQuery(e.target.value)}
          />
          <div
            role="group"
            aria-label={label}
            className="max-h-56 min-h-24 overflow-y-auto rounded-xl border border-slate-200 p-1 dark:border-slate-700"
          >
            {shown.length === 0 ? (
              <NoMatches
                things="people"
                query={query}
                icon={<PeopleIcon />}
                onClear={() => setQuery('')}
                className="h-full py-4"
              />
            ) : (
              shown.map((p) => {
                const on = chosen.includes(p.id);
                const blocked = !on && full;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-disabled={blocked || undefined}
                    data-course-person={p.id}
                    onClick={() => (blocked ? undefined : toggle(p.id))}
                    className={`flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2 text-left text-[14px] motion-safe:transition-colors motion-safe:duration-micro focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 phone:min-h-11 ${
                      blocked
                        ? 'cursor-not-allowed text-slate-500 dark:text-slate-400'
                        : on
                          ? 'bg-brand-50 text-slate-900 dark:bg-brand-500/15 dark:text-slate-50'
                          : 'text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`flex size-4 shrink-0 items-center justify-center rounded border ${
                        on
                          ? 'border-brand-700 bg-brand-700 text-white dark:border-brand-600 dark:bg-brand-600'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {on ? <SmallTickIcon /> : null}
                    </span>
                    <span
                      aria-hidden
                      className="flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10.5px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                    >
                      <span className="text-optical-centre">{initialsOf(p.name)}</span>
                    </span>
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    {p.id === me && p.name !== 'You' ? (
                      <span className="shrink-0 text-[12px] text-slate-500 dark:text-slate-400">
                        You
                      </span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </>
      )}
      <div className="flex min-h-7 items-center justify-between gap-3">
        <span
          aria-live="polite"
          className="text-[12.5px] text-slate-500 tabular-nums dark:text-slate-400"
        >
          {chosen.length === 0
            ? 'Tick at least one person.'
            : `${chosen.length} chosen${full ? ', the most a course can have' : ''}`}
        </span>
        {chosen.length > 0 ? (
          <button
            type="button"
            onClick={() => onChange([])}
            className="cursor-pointer rounded-md px-1.5 py-0.5 text-[12.5px] font-medium text-brand-700 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-600 phone:min-h-11 dark:text-brand-300 dark:hover:bg-brand-500/10"
          >
            Clear
          </button>
        ) : null}
      </div>
    </div>
  );
}
