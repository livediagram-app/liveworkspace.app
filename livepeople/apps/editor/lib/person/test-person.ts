// A made-up person for the tests beside this.
import type { PersonDTO, RecordDTO, ReviewDTO } from '@livepeople/api-schema';
import { newDetails, type Catchup, type ReviewContent } from '@livepeople/people';

export const catchup = (change: Partial<Catchup> = {}): Catchup => ({
  kind: 'catchup',
  date: '2026-06-10',
  time: null,
  minutes: null,
  draft: false,
  sentiment: 'good',
  headline: '',
  parts: [],
  themes: [],
  actions: [],
  ...change,
});
export const entry = (date: string, title: string, good = true): RecordDTO['record'] => ({
  kind: 'performance',
  date,
  title,
  good,
  text: '',
  themes: [],
  catchup: null,
});
export const action = (text: string, due: string | null = null, doneOn: string | null = null) => ({
  id: text,
  text,
  due,
  doneOn,
  assignee: null,
});
export const review = (id: string, change: Partial<ReviewContent>, status = 'completed') =>
  ({
    id,
    version: 1,
    status,
    scale: null,
    content: {
      title: '',
      start: '2026-01-01',
      end: '2026-06-30',
      rating: 4,
      strengths: '',
      improve: '',
      goals: '',
      summary: '',
      pinned: [],
      ...change,
    },
  }) as ReviewDTO;

export function person(
  records: readonly RecordDTO['record'][] = [],
  change: Partial<PersonDTO> = {},
): PersonDTO {
  return {
    id: 'p1',
    name: 'Priya Nair',
    ownerId: 'user_1',
    teamId: null,
    createdAt: Date.UTC(2026, 0, 5),
    savedAt: 1,
    version: 1,
    details: newDetails(),
    records: records.map((record, i) => ({
      id: `r${i + 1}`,
      version: 1,
      addedAt: i,
      addedBy: { name: 'Sam', agent: null },
      mine: true,
      record,
    })),
    reviews: [],
    reminders: [],
    files: [],
    level: 'owner',
    ...change,
  };
}
