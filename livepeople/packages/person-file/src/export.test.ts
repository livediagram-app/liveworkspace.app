import { newDetails, readFile } from '@livepeople/people';
import type { PersonDTO } from '@livepeople/api-schema';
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
