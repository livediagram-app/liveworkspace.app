import { describe, expect, it } from 'vitest';
import { newDetails, readFile, writeFile } from '@livepeople/people';
import { heldCatchup, OWNER, testPerson, testStore } from './testing';

const REVIEW = {
  title: 'H2',
  start: '2026-07-01',
  end: '2026-12-31',
  rating: 4,
  strengths: '',
  improve: '',
  goals: '',
  summary: '',
  pinned: ['r1'],
};

function full() {
  const store = testPerson();
  store.addRecord(heldCatchup(), 2000);
  store.addReview('v1', REVIEW, 2000);
  store.addReview('v2', { ...REVIEW, title: 'Next' }, 3000);
  store.saveReview({ id: 'v1', status: 'completed', scale: ['No', 'Yes'], content: REVIEW }, 3000);
  store.keep(
    'reminders',
    { id: 'm2', text: 'First', doneOn: null, after: null } as { id: string },
    2000,
  );
  store.keep(
    'reminders',
    { id: 'm1', text: 'Second', doneOn: null, after: null } as { id: string },
    2001,
  );
  store.keep(
    'files',
    { id: 'f1', app: 'livedocuments', itemId: 'd1', name: 'Plan', addedOn: '2026-12-01' } as {
      id: string;
    },
    2000,
  );
  return store;
}

describe('a file', () => {
  it('comes back from its own export the same, assigned to nobody', () => {
    const from = full();
    const file = readFile(writeFile(from.file()))!;
    const to = testStore();
    to.start(
      { id: 'p2', name: file.name, ownerId: OWNER, teamId: null, details: file.details },
      9000,
    );
    to.fill(file, 9000);
    const expected = from.file();
    for (const row of expected.records)
      if (row.record.kind === 'catchup') for (const a of row.record.actions) a.assignee = null;
    expect(to.file()).toEqual(expected);
    expect(to.records()[0]).toMatchObject({ addedById: '', addedBy: { name: 'Olive Owner' } });
  });
  it('says nothing of whose account added a record in what it exports', () => {
    expect(JSON.stringify(full().file())).not.toContain(OWNER);
  });
  it('keeps a reminder in its place when it changes', () => {
    const store = full();
    store.keep(
      'reminders',
      { id: 'm2', text: 'Changed', doneOn: null, after: null } as { id: string },
      9000,
    );
    expect(store.reminders().map((r) => r.text)).toEqual(['Changed', 'Second']);
  });
  it('takes a new name from the index without counting it as a save', () => {
    const store = full();
    const { savedAt } = store.head()!;
    store.takeName('Priya Patel');
    expect(store.head()).toMatchObject({ name: 'Priya Patel', savedAt });
  });
  it('reads details stored before a field existed with that field’s first value', () => {
    const store = testStore();
    store.start(
      { id: 'p', name: 'x', ownerId: OWNER, teamId: null, details: { title: 'Designer' } as never },
      1,
    );
    expect(store.head()!.details).toEqual({ ...newDetails(), title: 'Designer' });
  });
  it('remembers a value between wakes', () => {
    const store = full();
    expect(store.kept('nudged')).toBeNull();
    store.keepValue('nudged', '2026-12-01');
    expect(store.kept('nudged')).toBe('2026-12-01');
  });
});
