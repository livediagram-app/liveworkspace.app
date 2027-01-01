// A made-up person, for a view with nothing in it yet. Drawn only: never saved, exported or sent.
import type { PersonDTO } from '@livepeople/api-schema';
import {
  addDays,
  DEFAULT_SCALE,
  newDetails,
  type Catchup,
  type PersonRecord,
  type Sentiment,
} from '@livepeople/people';

type Told = {
  ago: number;
  felt: Sentiment;
  headline: string;
  themes: string[];
  note: string;
  todo?: { text: string; done: boolean };
};

const CATCHUPS: readonly Told[] = [
  {
    ago: 8,
    felt: 'great',
    headline: 'Proud of how the launch went',
    themes: ['Recognition', 'Growth'],
    note: 'Wants to lead the next one from the start.',
    todo: { text: 'Find a project to lead', done: false },
  },
  {
    ago: 22,
    felt: 'good',
    headline: 'Settled into the new team',
    themes: ['Team', 'Growth'],
    note: 'Pairing twice a week is helping.',
    todo: { text: 'Share the course budget', done: true },
  },
  {
    ago: 50,
    felt: 'okay',
    headline: 'Busy, with too many meetings',
    themes: ['Workload'],
    note: 'Two focus mornings a week would help.',
    todo: { text: 'Move the Tuesday planning call', done: true },
  },
  {
    ago: 92,
    felt: 'tough',
    headline: 'Stretched across two projects',
    themes: ['Workload', 'Team'],
    note: 'Unsure which project comes first.',
  },
  {
    ago: 134,
    felt: 'good',
    headline: 'Enjoying the customer calls',
    themes: ['Growth'],
    note: 'Would like to run one alone.',
  },
  {
    ago: 190,
    felt: 'good',
    headline: 'A steady month',
    themes: ['Team'],
    note: 'Nothing in the way.',
  },
  {
    ago: 250,
    felt: 'okay',
    headline: 'First catchup',
    themes: ['Goals'],
    note: 'Talked through what a good year looks like.',
  },
];

const catchup = ({ ago, felt, headline, themes, note, todo }: Told, today: string): Catchup => ({
  kind: 'catchup',
  date: addDays(today, -ago),
  time: null,
  minutes: 30,
  draft: false,
  sentiment: felt,
  headline,
  themes,
  parts: [{ id: `sample-note-${ago}`, heading: 'How Things Are', text: note, shared: false }],
  actions: todo
    ? [
        {
          id: `sample-action-${ago}`,
          text: todo.text,
          due: todo.done ? null : addDays(today, 6),
          doneOn: todo.done ? addDays(today, 4 - ago) : null,
          assignee: null,
        },
      ]
    : [],
});

export function samplePerson(today: string): PersonDTO {
  const step = (id: string, title: string, text = '', doneOn: string | null = null) => ({
    id,
    title,
    text,
    doneOn,
    action: null,
  });
  const records: PersonRecord[] = [
    ...CATCHUPS.map((told) => catchup(told, today)),
    {
      kind: 'performance',
      date: addDays(today, -12),
      title: 'Led the launch end to end',
      good: true,
      text: 'Kept everyone informed and shipped on the day.',
      themes: ['Growth'],
      catchup: null,
    },
    {
      kind: 'performance',
      date: addDays(today, -96),
      title: 'Missed a handover',
      good: false,
      text: 'Agreed to write the next one down.',
      themes: [],
      catchup: null,
    },
    {
      kind: 'meeting',
      date: addDays(today, -36),
      title: 'Planning the next quarter',
      text: 'Agreed three goals.',
    },
    {
      kind: 'comment',
      date: addDays(today, -4),
      text: 'Stayed late to help a new starter settle in.',
    },
    {
      kind: 'journey',
      date: addDays(today, -40),
      title: 'Preparing for Promotion',
      phases: [
        {
          id: 'sample-phase-1',
          title: 'See the Gap',
          steps: [
            step('sample-step-1', 'Read the next level together', '', addDays(today, -38)),
            step('sample-step-2', 'Agree two or three gaps', '', addDays(today, -30)),
          ],
        },
        {
          id: 'sample-phase-2',
          title: 'Build the Evidence',
          steps: [
            step('sample-step-3', 'Find work that fills each gap', '', addDays(today, -21)),
            { ...step('sample-step-4', 'Lead the next launch'), action: 'sample-step-action' },
            step('sample-step-5', 'Ask others what they see', 'People who work with them closely.'),
          ],
        },
        {
          id: 'sample-phase-3',
          title: 'Make the Case',
          steps: [
            step('sample-step-6', 'Write it up with examples', 'Let them read it.'),
            step('sample-step-7', 'Talk to whoever decides', 'Early, so there are no surprises.'),
          ],
        },
      ],
      actions: [
        {
          id: 'sample-step-action',
          text: 'Lead the next launch',
          due: addDays(today, 12),
          doneOn: null,
          assignee: null,
        },
      ],
    },
  ];
  return {
    version: 1,
    id: 'sample',
    name: 'Alex Morgan',
    ownerId: '',
    teamId: null,
    createdAt: 0,
    savedAt: 0,
    details: { ...newDetails(), title: 'Designer', team: 'Product' },
    records: records.map((record, i) => ({
      version: 1,
      id: `sample-${i}`,
      addedAt: i,
      addedBy: { name: 'You', agent: null },
      mine: true,
      record,
    })),
    reviews: [
      {
        version: 1,
        id: 'sample-review',
        status: 'completed',
        scale: DEFAULT_SCALE,
        content: {
          title: 'Half Year',
          start: addDays(today, -182),
          end: today,
          rating: 4,
          strengths: 'Takes a launch from plan to done, and brings people along.',
          improve: 'Writing handovers down before moving on.',
          goals: 'Lead a project from its first day.',
          summary: 'A strong half year, with a busy middle that eased once priorities were clear.',
          pinned: ['sample-7'],
        },
      },
    ],
    reminders: [],
    files: [],
    level: 'view',
  };
}
