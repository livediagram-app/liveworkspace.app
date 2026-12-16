'use client';

import { reportApiError } from '@/lib/api/error-report';
import { useEffect, useMemo, useState } from 'react';
import {
  type BuilderQuestion,
  type CourseResponse,
  type CourseResultsResponse,
} from '@liveknowledge/api-schema';
import { Button, CompactEmptyState, IDENTITY_FILL, identityVars } from '@liveknowledge/ui';
import { initialsOf } from '@/lib/identity';
import type { AskSession } from '@/components/ask/useAskSession';
import { useToast } from '@/hooks/ui/useToast';
import {
  apiCourseResults,
  apiMark,
  courseFailureText,
  courseResultsCsvUrl,
} from '@/lib/api/courses';
import { apiHeaders } from '@/lib/api/core';
import { track } from '@/lib/telemetry';
import { ChevronIcon, ExportIcon, PeopleIcon, HelpIcon } from './course-icons';
import { ProgressBar, dayText } from './course-parts';
import { CourseProblem } from './CourseProblem';

export function Results({ session, data }: { session: AskSession; data: CourseResponse }) {
  const { who, documentId } = session;
  const toast = useToast();
  const courseId = data.course.id;
  const [results, setResults] = useState<CourseResultsResponse | 'failed' | null>(null);
  const [turn, setTurn] = useState(0);
  const [openRow, setOpenRow] = useState<string | null>(null);
  useEffect(() => {
    apiCourseResults(who, documentId, courseId)
      .then(setResults)
      .catch(() => setResults('failed'));
  }, [who, documentId, courseId, turn]);

  const exportCsv = async () => {
    try {
      const res = await fetch(courseResultsCsvUrl(documentId, courseId), {
        headers: await apiHeaders(who.ownerId, { share: who.shareCode }),
        credentials: 'include',
      });
      // Not through the api client (a file, not JSON), so its failure is reported here as the client would.
      if (!res.ok) {
        reportApiError(res.status, 'ExportCourseResults');
        throw new Error(String(res.status));
      }
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${data.course.title || 'course'}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      track('UI', 'Used', 'CourseExported');
    } catch {
      toast.error('The results couldn’t be exported. Try again.');
    }
  };

  const ready = results && results !== 'failed' ? results : null;
  const waiting = useMemo(() => {
    if (!ready) return [];
    const shortAnswers = new Map(
      ready.questions.filter((q) => q.body.style === 'short_answer').map((q) => [q.id, q]),
    );
    return ready.rows.flatMap((r) =>
      Object.entries(r.answers)
        .filter(([qid, a]) => a.mark === 'waiting' && shortAnswers.has(qid))
        .map(([qid, a]) => ({
          person: r.person,
          name: r.name,
          question: shortAnswers.get(qid)!,
          text: a.text ?? '',
        })),
    );
  }, [ready]);

  if (results === 'failed')
    return (
      <CourseProblem
        what="results"
        kind="failed"
        compact
        onRetry={() => {
          setResults(null);
          setTurn((n) => n + 1);
        }}
      />
    );
  if (!ready)
    return (
      <div className="flex flex-col gap-3" role="status" aria-busy aria-label="Loading results">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-14 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none dark:bg-slate-800/60"
          />
        ))}
      </div>
    );
  const { passed, of, started } = resultFigures(ready.rows);
  const asked = ready.rows.filter((r) => r.assigned);
  const apart = ready.rows.filter((r) => !r.assigned);
  const list = (rows: typeof ready.rows) => (
    <ul className="flex flex-col divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-700/70 dark:bg-slate-900">
      {rows.map((r) => (
        <li key={r.person}>
          <ResultRow
            row={r}
            questions={ready.questions}
            open={openRow === r.person}
            onToggle={() => setOpenRow((o) => (o === r.person ? null : r.person))}
          />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <dl className="flex gap-8">
          {(
            [
              ['Passed', `${passed}`, `of ${of}`],
              ['Started', `${started}`, ''],
              ['Pass mark', `${data.course.passMark}%`, ''],
            ] as const
          ).map(([label, n, of]) => (
            <div key={label}>
              <dt className="text-[12px] text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="text-[20px] font-semibold text-slate-900 tabular-nums dark:text-slate-50">
                {n}
                {of ? (
                  <span className="ml-1 text-[13px] font-normal text-slate-500 dark:text-slate-400">
                    {of}
                  </span>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
        <Button
          variant="secondary"
          size="xs"
          disabled={ready.rows.length === 0}
          onClick={() => void exportCsv()}
        >
          <ExportIcon />
          <span>Export CSV</span>
        </Button>
      </div>
      {waiting.length ? (
        <section
          aria-labelledby="results-to-mark"
          className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-400/30 dark:bg-amber-500/10"
        >
          <h3
            id="results-to-mark"
            className="text-[14px] font-semibold text-slate-900 dark:text-slate-50"
          >
            Short Answers to Mark{' '}
            <span className="font-normal text-slate-500 tabular-nums dark:text-slate-400">
              {waiting.length}
            </span>
          </h3>
          <ul className="mt-3 flex flex-col gap-2">
            {waiting.map((w) => (
              <li
                key={`${w.person}:${w.question.id}`}
                className="flex flex-col gap-3 rounded-xl bg-white p-3 sm:flex-row sm:items-start dark:bg-slate-900"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] text-slate-500 dark:text-slate-400">
                    {w.name}, on {w.question.prompt}
                  </p>
                  <p className="mt-1 text-[14px] leading-relaxed text-slate-900 dark:text-slate-50">
                    {w.text}
                  </p>
                  {w.question.body.style === 'short_answer' && w.question.body.model ? (
                    <p className="mt-1.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                      Model answer: {w.question.body.model}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 gap-2">
                  {(['wrong', 'right'] as const).map((mark) => (
                    <Button
                      key={mark}
                      variant={mark === 'right' ? 'primary' : 'secondary'}
                      size="xs"
                      onClick={() =>
                        void apiMark(who, documentId, courseId, {
                          person: w.person,
                          question: w.question.id,
                          mark,
                        })
                          .then(() => {
                            track('UI', 'Used', 'ShortAnswerMarked');
                            setTurn((t) => t + 1);
                          })
                          .catch((err) => toast.error(courseFailureText(err)))
                      }
                    >
                      {mark === 'right' ? 'Mark Right' : 'Mark Wrong'}
                    </Button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {ready.rows.length === 0 ? (
        <CompactEmptyState
          className="rounded-2xl border border-dashed border-slate-300 py-10 dark:border-slate-700"
          icon={<PeopleIcon />}
          title="No Learners Started"
          description={
            data.course.state === 'open'
              ? 'Each person shows here as they start, with their answers.'
              : 'Open it to learners, and each person shows here as they start.'
          }
        />
      ) : (
        <>
          {asked.length ? list(asked) : null}
          {apart.length ? (
            <section aria-labelledby="results-apart" className="flex flex-col gap-2">
              <div>
                <h3
                  id="results-apart"
                  className="text-[13px] font-semibold text-slate-900 dark:text-slate-50"
                >
                  Apart From the Audience
                </h3>
                <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                  Took it without being asked, or was taken off the list. Their answers are kept,
                  and not counted above.
                </p>
              </div>
              {list(apart)}
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}

/** One person: their progress at a glance, and each answer when opened. */
function ResultRow({
  row: r,
  questions,
  open,
  onToggle,
}: {
  row: CourseResultsResponse['rows'][number];
  questions: BuilderQuestion[];
  open: boolean;
  onToggle: () => void;
}) {
  const answered = questions.filter((q) => r.answers[q.id]);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="grid w-full grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_4rem_minmax(0,1fr)_1rem] items-center gap-4 px-4 py-3 text-left text-[13px] hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 dark:hover:bg-slate-800/50"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden
            style={r.color ? identityVars(r.color) : undefined}
            className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${r.color ? IDENTITY_FILL : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200'}`}
          >
            <span className="text-optical-centre">{initialsOf(r.name)}</span>
          </span>
          <span className="min-w-0">
            <span className="block truncate font-medium text-slate-900 dark:text-slate-50">
              {r.name}
            </span>
            {!r.assigned ? (
              <span className="block text-[11.5px] text-slate-500 dark:text-slate-400">
                Took it without being asked
              </span>
            ) : null}
          </span>
        </span>
        <span className="flex items-center gap-2">
          <ProgressBar done={r.done} total={r.total} passed={!!r.passed} />
          <span className="whitespace-nowrap text-slate-500 tabular-nums dark:text-slate-400">
            {r.done} of {r.total}
          </span>
        </span>
        <span className="text-slate-700 tabular-nums dark:text-slate-200">
          {r.score !== undefined ? `${r.score}%` : <span className="text-slate-400">None</span>}
        </span>
        <span>
          {r.passed ? (
            <span className="text-emerald-700 dark:text-emerald-300">
              Passed {dayText(r.passed)}
            </span>
          ) : r.started ? (
            <span className="text-slate-600 dark:text-slate-300">Started {dayText(r.started)}</span>
          ) : (
            <span className="text-slate-500 dark:text-slate-400">Not started</span>
          )}
        </span>
        <span
          aria-hidden
          className={`text-slate-400 motion-safe:transition-transform motion-safe:duration-150 ${open ? 'rotate-90' : ''}`}
        >
          <ChevronIcon />
        </span>
      </button>
      {open ? (
        <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/30">
          {answered.length === 0 ? (
            <CompactEmptyState size="small" icon={<HelpIcon />} title="No Answers" />
          ) : (
            <ol className="flex flex-col gap-2.5">
              {answered.map((q) => {
                const a = r.answers[q.id]!;
                return (
                  <li key={q.id} className="flex items-start gap-3 text-[13px]">
                    <MarkChip mark={a.mark} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-slate-800 dark:text-slate-100">{q.prompt}</span>
                      {a.text ? (
                        <span className="mt-0.5 block text-slate-600 dark:text-slate-300">
                          {a.text}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-[12px] text-slate-500 tabular-nums dark:text-slate-400">
                      {a.tries === 1 ? '1 try' : `${a.tries} tries`}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      ) : null}
    </>
  );
}

function MarkChip({ mark }: { mark: 'right' | 'wrong' | 'waiting' }) {
  const look = {
    right: ['Right', 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200'],
    wrong: ['Wrong', 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-200'],
    waiting: ['To mark', 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'],
  }[mark];
  return (
    <span
      className={`mt-px w-16 shrink-0 rounded-full px-2 py-0.5 text-center text-[11px] font-semibold ${look[1]}`}
    >
      <span className="text-optical-centre">{look[0]}</span>
    </span>
  );
}

/** Results' figures (courses.md "Progress and who sees it"): the audience alone. Anyone apart from it is listed, never
 *  counted, so Passed's "of" matches Learners' For. */
export function resultFigures(rows: CourseResultsResponse['rows']): {
  passed: number;
  of: number;
  started: number;
} {
  const asked = rows.filter((r) => r.assigned);
  return {
    passed: asked.filter((r) => r.passed).length,
    of: asked.length,
    started: asked.filter((r) => r.started).length,
  };
}
