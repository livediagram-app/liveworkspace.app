import { describe, expect, it } from 'vitest';
import { newDetails, readFile, writeFile } from '@livemanage/people';
import { keptPerson, MemoryPerson } from './memory';
import { OWNER, requestSuite } from './testing';

const EMPTY = {
  name: 'Priya Shah',
  details: newDetails(),
  records: [],
  reviews: [],
  reminders: [],
  files: [],
};
const start = () => {
  const store = new MemoryPerson(keptPerson({ id: 'p1', ownerId: OWNER }, EMPTY, 1000));
  store.kept.head.teamId = 'team_1';
  return store;
};

requestSuite(start);

describe('someone kept in this browser', () => {
  it('opens a file as its keeper’s own, newest first', () => {
    const file = readFile(
      writeFile({
        ...EMPTY,
        records: [
          {
            id: 'a',
            addedAt: 1,
            addedBy: { name: 'Olive', agent: null },
            record: { kind: 'comment', date: '2026-01-01', text: 'Old' },
          },
          {
            id: 'b',
            addedAt: 2,
            addedBy: { name: 'Olive', agent: null },
            record: { kind: 'comment', date: '2026-02-01', text: 'New' },
          },
        ],
        reviews: [
          {
            id: 'v',
            status: 'draft',
            scale: null,
            content: {
              title: '',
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
      }),
    )!;
    const person = new MemoryPerson(keptPerson({ id: 'p1', ownerId: OWNER }, file, 9)).personFor(
      { id: OWNER },
      'owner',
    );
    expect(person.records.map((r) => [r.id, r.mine])).toEqual([
      ['b', true],
      ['a', true],
    ]);
    expect(person.reviews[0]).toMatchObject({ id: 'v', version: 1 });
    expect(person).toMatchObject({ name: 'Priya Shah', createdAt: 9, level: 'owner' });
  });
});
