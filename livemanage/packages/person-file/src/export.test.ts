import { newDetails, readFile } from '@livemanage/people';
import type { PersonDTO } from '@livemanage/api-schema';
import { describe, expect, it } from 'vitest';
import { personFile, timelineText } from './export';

const by = { addedBy: { name: 'Sam', agent: null }, mine: true, version: 1 };
const p: PersonDTO = {
  id: 'p1',
  name: 'Priya Nair',
  ownerId: 'user_1',
  teamId: null,
  createdAt: 1,
  savedAt: 1,
  version: 1,
  level: 'owner',
  details: newDetails(),
  records: [
    {
      ...by,
      id: 'r1',
      addedAt: 1,
      record: {
        kind: 'catchup',
        date: '2026-06-10',
        time: null,
        minutes: null,
        draft: false,
        sentiment: 'good',
        headline: 'Planning ahead',
        themes: ['Growth'],
        parts: [{ id: 'x', heading: 'Course', text: 'Public speaking', shared: false }],
        actions: [{ id: 'a', text: 'Book it', due: '2026-07-01', doneOn: null, assignee: null }],
      },
    },
    {
      ...by,
      id: 'r2',
      addedAt: 2,
      record: {
        kind: 'performance',
        date: '2026-05-01',
        title: 'Led the launch',
        good: true,
        text: '',
        themes: ['Leadership'],
        catchup: null,
      },
    },
    {
      ...by,
      id: 'r3',
      addedAt: 3,
      record: { kind: 'comment', date: '2026-04-01', text: 'Sharp question' },
    },
    {
      ...by,
      id: 'r4',
      addedAt: 4,
      record: {
        kind: 'meeting',
        date: '2026-03-01',
        title: 'Skip level',
        text: 'Went well',
        actions: [],
      },
    },
  ],
  reviews: [],
  reminders: [],
  files: [],
};

describe('a person as a file', () => {
  it('opens again as it was', () => {
    const back = readFile(personFile(p));
    expect(back?.name).toBe(p.name);
    expect(back?.records.map((r) => r.record)).toEqual(p.records.map((r) => r.record));
  });
  it('reads as a timeline that leaves nothing out', () => {
    const text = timelineText(p);
    for (const words of [
      'Public speaking',
      'Themes: Growth',
      '- [ ] Book it (due 1 Jul 2026)',
      'Good Performance',
      'Themes: Leadership',
      'Sharp question',
    ])
      expect(text).toContain(words);
  });
});

it('writes what is missing as nothing, and keeps a review without its version', () => {
  const plain: PersonDTO = {
    ...p,
    records: [
      {
        ...by,
        id: 'r5',
        addedAt: 5,
        record: {
          kind: 'catchup',
          date: '2026-06-10',
          time: null,
          minutes: null,
          draft: true,
          sentiment: null,
          headline: '',
          themes: [],
          parts: [{ id: 'x', heading: '', text: 'Only words', shared: false }],
          actions: [{ id: 'a', text: 'Done', due: null, doneOn: '2026-06-11', assignee: null }],
        },
      },
      {
        ...by,
        id: 'r6',
        addedAt: 6,
        record: {
          kind: 'performance',
          date: '2026-05-01',
          title: 'Late',
          good: false,
          text: '',
          themes: [],
          catchup: null,
        },
      },
    ],
    reviews: [
      {
        id: 'v1',
        version: 3,
        status: 'draft',
        scale: null,
        content: {
          title: 'First Half',
          start: '2026-01-01',
          end: '2026-06-30',
          rating: null,
          strengths: '',
          improve: '',
          goals: '',
          summary: '',
          pinned: [],
        },
      },
    ],
  };
  expect(timelineText(plain)).toBe(
    '# Priya Nair\n\n## 10 Jun 2026: Catchup (draft)\n\nOnly words\n\n- [x] Done\n\n## 1 May 2026: Bad Performance\n\nLate\n',
  );
  expect(readFile(personFile(plain))?.reviews[0]).toMatchObject({ id: 'v1', status: 'draft' });
});

it('writes a meeting, a journey, an action of its own and a comment', () => {
  const row = (id: string, record: PersonDTO['records'][number]['record']) => ({
    ...by,
    id,
    addedAt: 1,
    record,
  });
  const act = { id: 'a', text: 'Order it', due: null, doneOn: null, assignee: null };
  const step = (id: string, title: string, doneOn: string | null) => ({
    id,
    title,
    text: '',
    doneOn,
    action: null,
  });
  const text = timelineText({
    ...p,
    records: [
      row('m', {
        kind: 'meeting',
        date: '2026-04-04',
        title: 'Planning',
        text: 'The quarter',
        actions: [act],
      }),
      row('j', {
        kind: 'journey',
        date: '2026-04-03',
        title: 'New Starter',
        phases: [
          {
            id: 'p',
            title: 'Before',
            steps: [step('1', 'Laptop', '2026-04-03'), step('2', 'Buddy', null)],
          },
        ],
        actions: [],
      }),
      row('s', { kind: 'action', date: '2026-04-02', actions: [{ ...act, text: 'Say thanks' }] }),
      row('c', { kind: 'comment', date: '2026-04-01', text: 'Kind to Ella' }),
    ],
  });
  for (const part of [
    /: Meeting\n\nPlanning\n\nThe quarter\n\n[^#]*Order it/,
    /: Journey\n\nNew Starter\n\n### Before\n\n- \[x\] Laptop\n- \[ \] Buddy/,
    /: Action\n\n[^#]*Say thanks/,
    /: Comment\n\nKind to Ella/,
  ])
    expect(text).toMatch(part);
});
