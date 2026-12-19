'use client';

// When courses can't be shown (courses.md "When something goes wrong"): one illustrated panel, never a bare line.
// A course that is gone (deleted, or never there) says so and leads back to the overview; anything else says it
// couldn't load and offers Try Again, with the way back beside it. The failure behind it is in telemetry where the api
// client reports it (Error·Api Http<status>.<Action>.<Code>; the api worker its own crash), and the panel itself is
// counted each time it shows (Error·Warning CourseProblem.<What>.<Kind>), so a refusal the client expects (a 403, a
// Draft) that leaves someone looking at it is counted too.
import { useEffect } from 'react';
import { Button, lucideGlyph } from '@liveknowledge/ui';
import { reportApiWarning } from '@/lib/api/error-report';
import { track } from '@/lib/telemetry';
import { lucideArrowLeft, lucideRotateCcw } from '@liveworkspace/icons/lucide';

const RetryIcon = lucideGlyph(lucideRotateCcw, 14);
const BackArrowIcon = lucideGlyph(lucideArrowLeft, 14);

export type CourseProblemKind = 'failed' | 'gone';

/** What a failure was: gone for a 404, else failed. */
export function problemOf(err: unknown): CourseProblemKind {
  return (err as { code?: string } | null)?.code === 'not_found' ? 'gone' : 'failed';
}

const TEXT = {
  courses: {
    failed: ['Courses Didn’t Load', 'Something went wrong on our side. Your courses are safe.'],
    gone: ['Courses Aren’t Here', 'This knowledgebase may have moved or been deleted.'],
  },
  course: {
    failed: [
      'This Course Didn’t Load',
      'Something went wrong on our side. Nothing you did is lost.',
    ],
    gone: ['This Course Is Gone', 'It may have been deleted, or the link is out of date.'],
  },
  results: {
    failed: ['Results Didn’t Load', 'Something went wrong on our side. Nobody’s answers are lost.'],
    gone: ['This Course Is Gone', 'It may have been deleted.'],
  },
} as const;

const WARNING = {
  courses: { failed: 'CourseProblem.Courses.Failed', gone: 'CourseProblem.Courses.Gone' },
  course: { failed: 'CourseProblem.Course.Failed', gone: 'CourseProblem.Course.Gone' },
  results: { failed: 'CourseProblem.Results.Failed', gone: 'CourseProblem.Results.Gone' },
} as const;

export function CourseProblem({
  what,
  kind,
  onRetry,
  onBack,
  compact = false,
}: {
  what: keyof typeof TEXT;
  kind: CourseProblemKind;
  onRetry?: () => void;
  onBack?: () => void;
  /** Inside a panel: smaller art, less room. */
  compact?: boolean;
}) {
  const [title, line] = TEXT[what][kind];
  useEffect(() => reportApiWarning(WARNING[what][kind]), [what, kind]);
  return (
    <section
      role="alert"
      className={`mx-auto flex max-w-md flex-col items-center text-center motion-safe:animate-[course-problem-in_240ms_ease-out] ${
        compact ? 'gap-2 px-4 py-8' : 'gap-3 px-6 py-16'
      }`}
    >
      <style>{`@keyframes course-problem-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`}</style>
      <ProblemArt kind={kind} small={compact} />
      <h2
        className={`mt-2 font-bold text-slate-900 dark:text-slate-50 ${compact ? 'text-[16px]' : 'text-[20px]'}`}
      >
        {title}
      </h2>
      <p className="text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">{line}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {kind === 'failed' && onRetry ? (
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              track('UI', 'Used', 'CourseProblemRetried');
              onRetry();
            }}
          >
            <RetryIcon />
            <span>Try Again</span>
          </Button>
        ) : null}
        {onBack ? (
          <Button variant={kind === 'gone' ? 'primary' : 'secondary'} size="sm" onClick={onBack}>
            <BackArrowIcon />
            <span>Back to Courses</span>
          </Button>
        ) : null}
      </div>
    </section>
  );
}

/** A course page on a soft tile: torn through for a failure, a dashed empty outline for one that's gone. */
function ProblemArt({ kind, small }: { kind: CourseProblemKind; small: boolean }) {
  const failed = kind === 'failed';
  return (
    <svg
      aria-hidden
      viewBox="0 0 160 112"
      className={small ? 'h-20 w-auto' : 'h-28 w-auto'}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect
        x="8"
        y="8"
        width="144"
        height="96"
        rx="22"
        className={
          failed ? 'fill-amber-50 dark:fill-amber-400/10' : 'fill-slate-100 dark:fill-slate-800/70'
        }
      />
      <g className="fill-slate-300/70 dark:fill-slate-600/60">
        {[0, 1, 2, 3, 4].map((i) => (
          <circle key={i} cx={24 + i * 9} cy={22} r={1.6} />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <circle key={`b${i}`} cx={112 + i * 9} cy={92} r={1.6} />
        ))}
      </g>
      {failed ? (
        <>
          {/* The page, torn in two along a jagged line. */}
          <path
            d="M56 26h22l-4 14 6 10-5 12 5 12-4 16H56a6 6 0 0 1-6-6V32a6 6 0 0 1 6-6Z"
            className="fill-white stroke-slate-300 dark:fill-slate-900 dark:stroke-slate-600"
            strokeWidth="1.5"
          />
          <path
            d="M86 30h18a6 6 0 0 1 6 6v52a6 6 0 0 1-6 6H86l4-16-5-12 5-12-6-10 4-14Z"
            transform="rotate(6 98 60)"
            className="fill-white stroke-slate-300 dark:fill-slate-900 dark:stroke-slate-600"
            strokeWidth="1.5"
          />
          <g className="stroke-slate-300 dark:stroke-slate-600" strokeWidth="3">
            <path d="M58 40h12M58 50h10M58 60h13M58 70h9" />
            <path d="M93 44h10M94 54h9M93 64h11" transform="rotate(6 98 60)" />
          </g>
          <circle cx="118" cy="32" r="11" className="fill-amber-500 dark:fill-amber-400" />
          <path d="M118 26v7" className="stroke-white dark:stroke-slate-900" strokeWidth="2.4" />
          <circle cx="118" cy="37.5" r="1.4" className="fill-white dark:fill-slate-900" />
        </>
      ) : (
        <>
          {/* Where the page was: a dashed outline, and a search that finds nothing. */}
          <rect
            x="58"
            y="24"
            width="44"
            height="62"
            rx="7"
            strokeDasharray="4 4"
            strokeWidth="1.6"
            className="stroke-slate-400 dark:stroke-slate-500"
          />
          <circle
            cx="108"
            cy="74"
            r="12"
            strokeWidth="3"
            className="fill-white stroke-brand-600 dark:fill-slate-900 dark:stroke-brand-400"
          />
          <path
            d="m117 83 9 9"
            strokeWidth="4"
            className="stroke-brand-600 dark:stroke-brand-400"
          />
          <path
            d="M104 70l8 8M112 70l-8 8"
            strokeWidth="2"
            className="stroke-slate-400 dark:stroke-slate-500"
          />
        </>
      )}
    </svg>
  );
}
