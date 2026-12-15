// The type editor's samples (ItemTypeDisplay's card faces, the Layout tab's card, item-types.md "Editing a type"): a
// card of the type with something believable in every field, its custom fields' values by kind (and a Text field's by
// its name), and its open comments, so each placed field shows on the preview. Never saved to a card.
import {
  COMMENTS_FIELD,
  commentsFieldsOf,
  fromLocalInput,
  STATUS_SINCE_FIELD,
  type CustomFieldDef,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import { fieldCountKey, type CardThread } from '@liveplanner/project';
import { createThreadStore, type ThreadStore } from '@/hooks/plan/thread-store';
import type { CardThreads } from '@/hooks/plan/useCardThreads';
import type { CardThreadsContextValue } from './threads/CardThreadsContext';
import { dayKey } from './day-label';

const SAMPLE_PERSON = { id: 'sample-person', name: 'Sam Rivera', color: '#0d9488' };
const SAMPLE_REVIEWER = { id: 'sample-reviewer', name: 'Ana Silva', color: '#7c3aed' };

// A card with something in every field, so each placed field shows.
export function sampleCard(type: ItemTypeDef): Item {
  return {
    id: 'sample-card',
    type: type.id,
    key: 12,
    rank: 'a',
    fields: {
      title: sampleTitle(type.label),
      assignee: SAMPLE_PERSON,
      priority: 'high',
      due: dayKey(3),
      start: dayKey(-2),
      // Four days in its column, so a placed Age reads "4d": the type's second state, part way along its track.
      status: type.statuses?.[1] ?? type.statuses?.[0] ?? 'In Progress',
      [STATUS_SINCE_FIELD]: Date.now() - 4 * 86_400_000,
      labels: ['Design'],
      estimate: 3,
      checklist: [
        { id: 'a', text: 'Agree the scope', done: true },
        { id: 'b', text: 'Draft the first version', done: true },
        { id: 'c', text: 'Review with the team', done: false },
        { id: 'd', text: 'Test on a phone', done: false },
        { id: 'e', text: 'Ship it', done: false },
      ],
      description: sampleDescription(type.label),
      votes: { 'sample-person': 3 },
      comments: { comments: [{}, {}] },
      // Three pictures, so the Attachments chip reads 3; the cover draws as its placeholder (CardCover's `sample`).
      attachments: ['hero-banner', 'sales-chart', 'mobile-mock-up'].map((n) => ({
        id: `sample-${n}`,
        name: `${n}.png`,
        size: 1024,
        type: 'image/png',
      })),
      // A sample value for each of the type's custom fields, so a placed one shows.
      ...Object.fromEntries((type.custom ?? []).flatMap((c) => sampleCustom(c))),
    },
    rev: 1,
    // Made two days ago and edited today, so placed stamps read as a real card's.
    createdAt: Date.now() - 2 * 86_400_000,
    updatedAt: Date.now(),
    createdBy: SAMPLE_PERSON,
    updatedBy: SAMPLE_PERSON,
  };
}

// The sample's open comments: two in each of the type's Comments fields, so each placed one's chip shows.
export function sampleThreadStore(type: ItemTypeDef, itemId: string): ThreadStore {
  const fields = commentsFieldsOf(type);
  const store = createThreadStore();
  store.setCounts(
    new Map([
      [itemId, 2 * fields.length],
      ...fields
        .filter((f) => f !== COMMENTS_FIELD)
        .map((f) => [fieldCountKey(itemId, f), 2] as const),
    ]),
  );
  return store;
}

// A custom field's sample value, by its kind (none for a Link to Card: the chip then reads its name).
function sampleCustom(c: CustomFieldDef): [string, unknown][] {
  switch (c.kind) {
    case 'number':
      return [[c.id, 5]];
    case 'date':
      return [[c.id, dayKey(7)]];
    // A week away at 17:00 in the viewer's zone; a range of that day to two days later, 09:00 to 17:00 with times.
    case 'datetime':
      return [[c.id, fromLocalInput(`${dayKey(7)}T17:00`) ?? dayKey(7)]];
    case 'daterange':
      return [
        [
          c.id,
          c.withTime
            ? [fromLocalInput(`${dayKey(7)}T09:00`), fromLocalInput(`${dayKey(9)}T17:00`)]
            : [dayKey(7), dayKey(9)],
        ],
      ];
    case 'phone':
      return [[c.id, '+44 20 7946 0958']];
    case 'checkbox':
      return [[c.id, true]];
    case 'link':
      return [[c.id, 'https://example.com']];
    case 'pullrequest':
      return [[c.id, 'https://github.com/acme/web/pull/42']];
    case 'currency':
      return [[c.id, 12500]];
    case 'percent':
      return [[c.id, 40]];
    // 2h 30m; a Time Spent field as one entry of it (docs/specs/026-plan/item-types.md "Duration").
    case 'duration':
      return [
        [
          c.id,
          c.timeSpent
            ? {
                people: { sample: { name: 'Sam', color: '#7c3aed' } },
                entries: [{ id: 'sample-entry', by: 'sample', minutes: 150, at: 0 }],
                running: [],
              }
            : 150,
        ],
      ];
    case 'email':
      return [[c.id, 'sam@example.com']];
    case 'choice':
      return c.options?.[0] ? [[c.id, c.options[0]]] : [];
    // A built-in kind's sample is its built-in field's; an Image has none to fetch, so it reads its name, and a
    // Comments field's chip counts the sample's threads (sampleThreadStore).
    case 'person':
      return [[c.id, SAMPLE_REVIEWER]];
    case 'labels':
      return [[c.id, ['Urgent']]];
    case 'colour':
      return [[c.id, '#0d9488']];
    case 'checklist':
      return [
        [
          c.id,
          [
            { id: 'a', text: 'Check the numbers', done: true },
            { id: 'b', text: 'Send for sign-off', done: false },
          ],
        ],
      ];
    // A Votes field reads its ▲ count, as the built-in Votes' sample does.
    case 'votes':
      return [[c.id, { 'sample-person': 2 }]];
    case 'card':
    case 'image':
    case 'comments':
      return [];
    default:
      return [[c.id, sampleText(c.label)]];
  }
}

// A believable title for a card of the type, by its name; any other reads as everyday work.
const SAMPLES: readonly [RegExp, string, string][] = [
  [
    /bug|defect|issue|incident/i,
    'Checkout button does nothing on Safari 18',
    'Customers on Safari 18 can’t finish paying. Reproduce it, find the cause and ship a fix before Friday’s release.',
  ],
  [
    /feature|story|epic|initiative/i,
    'Let people pay with Apple Pay at checkout',
    'Add Apple Pay beside card payments so people on a phone can pay in one tap. Start with the web checkout.',
  ],
  [
    /idea|suggestion|feedback/i,
    'Weekly digest email for quiet projects',
    'A Monday email that sums up what changed in projects nobody opened last week, so they don’t go stale.',
  ],
  [
    /request|ticket|support/i,
    'Can’t download last month’s invoice',
    'The download link on the Billing page opens a blank tab. The customer needs the PDF for their accounts by Friday.',
  ],
  [
    /task|action|todo|to-do|chore/i,
    'Update the onboarding checklist',
    'Bring the new starter checklist in line with the new laptop setup and add the security training.',
  ],
  [
    /design|content|post|article|campaign/i,
    'Spring launch hero banner',
    'The homepage banner for the spring launch: one bold image, the headline and a single call to action.',
  ],
  [
    /event|meeting|booking|trip/i,
    'Team offsite in Lisbon',
    'Two days in Lisbon in April for the whole team: travel, the venue, and an agenda that leaves time to talk.',
  ],
  [
    /role|candidate|hire|hiring/i,
    'Senior product designer',
    'A designer to lead the mobile app. Strong portfolio, five years or more, and happy working with engineers daily.',
  ],
  [
    /deal|client|lead|account|sale/i,
    'Northwind renewal for 2027',
    'Northwind’s contract ends in March. They want more seats and a lower rate; agree terms before the budget meeting.',
  ],
  [
    /goal|objective|okr|project/i,
    'Halve the time to first value',
    'New teams take six days to set up their first board. Get it under three by the end of the quarter.',
  ],
  [
    /risk/i,
    'Payment provider changes its API in March',
    'The old payments API switches off on 31 March. Move every call over and test refunds before then.',
  ],
  [
    /note/i,
    'Notes from the pricing review',
    'We keep the free plan, raise Pro by £2 for new teams only, and look again after the summer.',
  ],
];

const FALLBACK_SAMPLE = [
  'Plan the spring release',
  'Agree what goes into the spring release, who owns each part and the date we tell customers.',
] as const;

const sampleFor = (typeLabel: string) => SAMPLES.find(([re]) => re.test(typeLabel));

export function sampleTitle(typeLabel: string): string {
  return sampleFor(typeLabel)?.[1] ?? FALLBACK_SAMPLE[0];
}

// The sample's description, chosen by the type's name as its title is.
export function sampleDescription(typeLabel: string): string {
  return sampleFor(typeLabel)?.[2] ?? FALLBACK_SAMPLE[1];
}

// A believable value for a Text field, by its name; any other reads as a short note.
const TEXTS: readonly [RegExp, string][] = [
  [/browser/i, 'Safari 18'],
  [/device|platform|\bos\b/i, 'iPhone 15, iOS 18'],
  [/version|build|release/i, '2.4.1'],
  [/environment|\benv\b/i, 'Production'],
  [/customer|client|company|account|organi[sz]ation/i, 'Northwind Ltd'],
  [/location|city|place|venue|address/i, 'London'],
  [/team|squad|department/i, 'Payments'],
  [/owner|contact|person|name|author|reporter/i, 'Sam Rivera'],
  [/code|ref|\bid\b|number/i, 'INV-2048'],
  [/step|repro/i, 'Open checkout, add a card, press Pay'],
];

export function sampleText(label: string): string {
  return TEXTS.find(([re]) => re.test(label))?.[1] ?? 'Agreed in Monday’s review';
}

// The Layout tab's sample conversation (CardLayoutSample): two short threads in the type's first Comments field, as
// the card's own threads would read, behind a context whose writes are all refused, so nothing in it is ever saved.
export function sampleThreadsContext(type: ItemTypeDef, itemId: string): CardThreadsContextValue {
  const field = commentsFieldsOf(type)[0];
  const now = Date.now();
  const card = { projectId: 'sample', itemId, key: 12 };
  const comment = (id: string, who: typeof SAMPLE_PERSON, text: string, ago: number) => ({
    id,
    text,
    createdAt: now - ago,
    authorName: who.name,
    authorColor: who.color,
  });
  const thread = (
    id: string,
    title: string,
    comments: ReturnType<typeof comment>[],
  ): CardThread => ({
    id,
    title,
    resolved: false,
    comments,
    createdAt: comments[0]!.createdAt,
    createdBy: { name: comments[0]!.authorName, color: comments[0]!.authorColor },
    updatedAt: comments.at(-1)!.createdAt,
    home: 'sample',
    cards: [card],
    ...(field && field !== COMMENTS_FIELD ? { field } : {}),
    rev: 1,
  });
  const list = field
    ? [
        thread('sample-thread-b', 'Release timing', [
          comment('c3', SAMPLE_REVIEWER, 'Can this make Friday’s release?', 3 * 3_600_000),
          comment('c4', SAMPLE_PERSON, 'Yes, the fix is in review now.', 2 * 3_600_000),
        ]),
        thread('sample-thread-a', 'Where it happens', [
          comment('c1', SAMPLE_PERSON, 'I can see it on my phone too.', 26 * 3_600_000),
          comment('c2', SAMPLE_REVIEWER, 'Thanks, that narrows it down.', 25 * 3_600_000),
        ]),
      ]
    : [];
  const threads: CardThreads = {
    status: 'ready',
    threads: new Map(list.map((t) => [t.id, t])),
    threadsOf: (id) => (id === itemId ? list : []),
    store: sampleThreadStore(type, itemId),
    act: () => Promise.resolve(false),
    receive: () => {},
    refetch: () => {},
    projectId: null,
    scope: null,
    focused: null,
    focus: () => {},
  };
  return {
    threads,
    projectId: 'sample',
    projectName: 'Sample',
    selfId: '',
    self: null,
    selfKey: '',
    // So the composer shows as it does on a card; every write is refused above.
    canComment: true,
    isEditor: false,
    ownerId: '',
    openCard: () => {},
    announce: () => {},
  };
}
