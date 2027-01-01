// What a new person can start with (docs/specs/006-person/starters.md): how often to catch up, and what to bring up first.
// Never a record: a start with anyone's record in it would be made up.
import {
  newDetails,
  writeFile,
  type PersonDetails,
  type PersonFile,
  type Rhythm,
} from '@livemanage/people';

export type Starter = {
  id: string;
  name: string;
  description: string;
  relation: string;
  rhythm: Rhythm;
  reminders: readonly string[];
};

export const BLANK_STARTER = 'blank-person';

export const STARTERS: readonly Starter[] = [
  {
    id: BLANK_STARTER,
    name: 'Blank Person',
    description: 'A name and an empty timeline.',
    relation: '',
    rhythm: 'fortnightly',
    reminders: [],
  },
  {
    id: 'direct-report',
    name: 'Direct Report',
    description: 'Every two weeks, with three things to open with.',
    relation: 'Reports to you',
    rhythm: 'fortnightly',
    reminders: [
      'What has gone well since last time?',
      'What is getting in the way?',
      'What would they like to get better at?',
    ],
  },
  {
    id: 'new-starter',
    name: 'New Starter',
    description: 'Every week, with what matters in the first month.',
    relation: 'Reports to you',
    rhythm: 'weekly',
    reminders: [
      'Do they have everything they need to work?',
      'Who should they meet next?',
      'What was different from what they expected?',
      'Agree what a good first three months looks like',
    ],
  },
  {
    id: 'mentee',
    name: 'Mentee',
    description: 'Once a month, starting from what they want out of it.',
    relation: 'You mentor them',
    rhythm: 'monthly',
    reminders: ['What do they want from this?', 'Which skill comes first?'],
  },
];

export const starterOf = (id: string | null | undefined): Starter | null =>
  STARTERS.find((starter) => starter.id === id) ?? null;

/** Someone new on `starter`, as a file. What the person typed wins over what the starter suggests. */
export function startedFrom(
  starter: Starter,
  name: string,
  given: Partial<PersonDetails> = {},
): PersonFile {
  const { relation, rhythm } = starter;
  return {
    name,
    details: { ...newDetails(), relation, rhythm, ...given },
    records: [],
    reviews: [],
    reminders: starter.reminders.map((text, i) => ({
      id: `start-${i + 1}`,
      text,
      doneOn: null,
      after: null,
    })),
    files: [],
  };
}

/** The same as text, or null for a starter there isn't. */
export function starterFile(id: string, name: string): string | null {
  const starter = starterOf(id);
  return starter && writeFile(startedFrom(starter, name));
}
export * from './journeys';
