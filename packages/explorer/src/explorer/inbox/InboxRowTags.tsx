// A row's tags beside its time (InboxRows): an action's or card's due day, and a course's due date and progress.
// Kept apart from the row so InboxRows stays one readable file; InboxRows re-exports them.
import type { InboxCourse } from '@liveworkspace/index-client';
import { actionDueWords } from '@liveworkspace/index-client/action-due';
import { DAY_MONTH } from '@liveworkspace/ui/date-format';
import { useNow } from '../../time';

/** An action's or card's due day, as its editor says it ("Due today", "Due Thu 3 Dec"), in the reader's zone: red
 *  once past, and the word "Due" carries it, so it never rests on colour alone. Nothing until the clock is read. */
export function DueTag({ due }: { due: string }) {
  const now = useNow();
  const words = now ? actionDueWords(due, now) : null;
  if (!words) return null;
  const past = words.tone === 'past';
  return (
    <>
      <span
        data-inbox-due={words.tone}
        className={`shrink-0 font-medium ${
          past ? 'text-red-700 dark:text-red-300' : 'text-slate-600 dark:text-slate-300'
        }`}
      >
        {words.text}
      </span>
      <span aria-hidden className="shrink-0 text-slate-300 dark:text-slate-600">
        ·
      </span>
    </>
  );
}

/** A course's due date and the reader's progress, as its row says them: "Due 18 Dec" (or "Overdue", once its day
 *  has passed) and "2 of 5 pages" once they have started. */
export function courseWords(
  c: Pick<InboxCourse, 'dueAt' | 'done' | 'steps'>,
  now: number,
): string[] {
  const words: string[] = [];
  if (c.dueAt !== undefined) {
    words.push(now > 0 && c.dueAt < now ? 'Overdue' : `Due ${DAY_MONTH.format(c.dueAt)}`);
  }
  if (c.done > 0) words.push(`${c.done} of ${c.steps} ${c.steps === 1 ? 'page' : 'pages'}`);
  return words;
}

/** A course row's tags (`courseWords`): an overdue course's in red, and the word carries it, so it never rests on
 *  colour alone. */
export function CourseTags({ course }: { course: InboxCourse }) {
  const now = useNow();
  const words = courseWords(course, now);
  if (words.length === 0) return null;
  return (
    <>
      {words.map((w) => (
        <span key={w} className="contents">
          <span
            data-inbox-course-tag={w === 'Overdue' ? 'overdue' : ''}
            className={`shrink-0 font-medium ${
              w === 'Overdue'
                ? 'text-red-700 dark:text-red-300'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {w}
          </span>
          <span aria-hidden className="shrink-0 text-slate-300 dark:text-slate-600">
            ·
          </span>
        </span>
      ))}
    </>
  );
}
