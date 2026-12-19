// A course's tint: one of six, picked from its id, so the same course wears the same colour wherever it shows (its
// card on a knowledgebase's Courses overview, its row and cover on a team's or organisation's Courses tab).
// liveknowledge docs/specs/030-knowledgebase/courses.md "The overview"; liveworkspace one-explorer.md "A space's
// Courses tab". Tailwind reads these classes here: both apps scan packages/ui/src.

export type CourseTint = {
  /** A cover's wash, soft: the overview's card. */
  wash: string;
  /** A cover's wash, fuller: the Courses tab's open course. */
  cover: string;
  /** The cover's dots and rings. */
  mid: string;
  /** Text and marks in the tint's strongest shade. */
  ink: string;
  /** A small tile behind the course's icon. */
  tile: string;
};

export const COURSE_TINTS: readonly CourseTint[] = [
  {
    wash: 'bg-lime-50 dark:bg-lime-400/[0.08]',
    cover: 'bg-lime-100 dark:bg-lime-500/15',
    mid: 'text-lime-300 dark:text-lime-400/45',
    ink: 'text-lime-700 dark:text-lime-300',
    tile: 'bg-lime-50 text-lime-700 dark:bg-lime-500/15 dark:text-lime-300',
  },
  {
    wash: 'bg-sky-50 dark:bg-sky-400/[0.08]',
    cover: 'bg-sky-100 dark:bg-sky-500/15',
    mid: 'text-sky-300 dark:text-sky-400/45',
    ink: 'text-sky-700 dark:text-sky-300',
    tile: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  },
  {
    wash: 'bg-amber-50 dark:bg-amber-400/[0.08]',
    cover: 'bg-amber-100 dark:bg-amber-500/15',
    mid: 'text-amber-300 dark:text-amber-400/45',
    ink: 'text-amber-700 dark:text-amber-300',
    tile: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  },
  {
    wash: 'bg-teal-50 dark:bg-teal-400/[0.08]',
    cover: 'bg-teal-100 dark:bg-teal-500/15',
    mid: 'text-teal-300 dark:text-teal-400/45',
    ink: 'text-teal-700 dark:text-teal-300',
    tile: 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
  },
  {
    wash: 'bg-rose-50 dark:bg-rose-400/[0.08]',
    cover: 'bg-rose-100 dark:bg-rose-500/15',
    mid: 'text-rose-300 dark:text-rose-400/45',
    ink: 'text-rose-700 dark:text-rose-300',
    tile: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  },
  {
    wash: 'bg-violet-50 dark:bg-violet-400/[0.08]',
    cover: 'bg-violet-100 dark:bg-violet-500/15',
    mid: 'text-violet-300 dark:text-violet-400/45',
    ink: 'text-violet-700 dark:text-violet-300',
    tile: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  },
];

/** The course's tint, from its id: the same on every page that shows it. */
export function courseTintOf(courseId: string): CourseTint {
  let h = 0;
  for (let i = 0; i < courseId.length; i++) h = (h * 31 + courseId.charCodeAt(i)) >>> 0;
  return COURSE_TINTS[h % COURSE_TINTS.length]!;
}
