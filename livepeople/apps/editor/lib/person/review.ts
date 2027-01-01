// What a review pulls in from its period, and the review as a file to keep.
import type { PersonDTO, RecordDTO, ReviewDTO } from '@livepeople/api-schema';
import { actionsIn, recordsIn, scaleOf, type Period } from '@livepeople/people';
import { dayWithYear } from './dates';
import { newest } from './reading';

type PulledIn = {
  catchups: number;
  performance: number;
  meetings: number;
  comments: number;
  actions: { done: number; all: number };
  /** Newest first, drafts left out: what the evidence list shows. */
  evidence: RecordDTO[];
};

export function pulledIn(person: PersonDTO, period: Period): PulledIn {
  const within = new Set(
    recordsIn(
      person.records.map((r) => r.record),
      period,
    ),
  );
  const evidence = newest(
    person.records.filter(
      ({ record }) => within.has(record) && !(record.kind === 'catchup' && record.draft),
    ),
  );
  const count = (kind: string) => evidence.filter((r) => r.record.kind === kind).length;
  const actions = evidence.flatMap(({ record }) => actionsIn(record));
  return {
    catchups: count('catchup'),
    performance: count('performance'),
    meetings: count('meeting'),
    comments: count('comment'),
    actions: { done: actions.filter((a) => a.doneOn !== null).length, all: actions.length },
    evidence,
  };
}

export const periodWords = ({ start, end }: Period): string =>
  `${start.slice(0, 4) === end.slice(0, 4) ? dayWithYear(start).replace(/ \d{4}$/, '') : dayWithYear(start)} to ${dayWithYear(end)}`;

export const newestReview = (reviews: readonly ReviewDTO[]): ReviewDTO | null =>
  reviews.find((r) => r.status !== 'completed') ?? byEnd(reviews)[0] ?? null;

export const byEnd = (reviews: readonly ReviewDTO[]): ReviewDTO[] =>
  reviews.toSorted((a, b) => b.content.end.localeCompare(a.content.end, 'en-US'));

/** The completed, rated review before this one. */
export const reviewBefore = (
  reviews: readonly ReviewDTO[],
  { id, content }: ReviewDTO,
): ReviewDTO | null =>
  byEnd(reviews).find(
    (r) =>
      r.id !== id &&
      r.status === 'completed' &&
      r.content.rating !== null &&
      r.content.end < content.end,
  ) ?? null;

/** What a review is written in, in its order: each with its name and what to write there. */
export const REVIEW_PARTS = [
  ['strengths', 'Strengths', 'What went well, and what they are known for'],
  ['improve', 'Areas to Improve', 'What would help most to change'],
  ['goals', 'Goals for Next Period', 'What to work towards next'],
  ['summary', 'Summary', 'The period in a few sentences'],
] as const;

/** The review in Markdown: what was written, the rating and the pinned performance. No catchup's notes or mood. */
export function reviewText(person: PersonDTO, review: ReviewDTO): string {
  const { content } = review;
  const scale = scaleOf(review, person.details.scale);
  const pinned = person.records.flatMap(({ id, record }) => {
    if (!content.pinned.includes(id) || record.kind !== 'performance') return [];
    return [`- ${dayWithYear(record.date)}: ${record.title} (${record.good ? 'good' : 'bad'})`];
  });
  return [
    `# ${content.title || 'Review'}: ${person.name}`,
    periodWords(content),
    ...(content.rating
      ? [`**Rating:** ${content.rating} of ${scale.length}, ${scale[content.rating - 1] ?? ''}`]
      : []),
    ...REVIEW_PARTS.flatMap(([key, heading]) =>
      content[key].trim() ? [`## ${heading}`, content[key].trim()] : [],
    ),
    ...(pinned.length ? ['## Pinned Performance', pinned.join('\n')] : []),
  ]
    .join('\n\n')
    .concat('\n');
}
