import { describe, expect, it } from 'vitest';
import { newDetails } from './person';
import { FILE_TYPE, readFile, readSnapshot, writeFile, type PersonFile } from './file';

const stamp = { addedAt: 5, addedBy: { name: 'Ada', agent: 'Claude' } };
const file: PersonFile = {
  name: 'Priya',
  details: { ...newDetails(), title: 'Engineer' },
  records: [
    { id: 'r1', ...stamp, record: { kind: 'comment', date: '2026-12-01', text: 'x' } },
    {
      id: 'r2',
      ...stamp,
      record: {
        kind: 'catchup',
        date: '2026-12-02',
        time: null,
        minutes: null,
        draft: false,
        sentiment: 'good',
        headline: '',
        parts: [],
        themes: [],
        actions: [{ id: 'a', text: 'Do', due: null, doneOn: null, assignee: 'user_1' }],
      },
    },
  ],
  reviews: [
    {
      id: 'v1',
      status: 'completed',
      scale: ['No', 'Yes'],
      content: {
        title: 'Year',
        start: '2026-01-01',
        end: '2026-12-31',
        rating: 2,
        strengths: '',
        improve: '',
        goals: '',
        summary: '',
        pinned: ['r1'],
      },
    },
  ],
  reminders: [{ id: 'm', text: 'Ask', doneOn: null, after: null }],
  files: [{ id: 'f', app: 'livediagram', itemId: 'd1', addedOn: '2026-12-01' }],
};
const without = (key: string, value: unknown) =>
  readFile(JSON.stringify({ ...(JSON.parse(writeFile(file)) as object), [key]: value }));

describe('a person as a file', () => {
  it('comes back as it went, but for who its actions were assigned to', () => {
    const back = readFile(writeFile(file));
    expect(back?.name).toBe('Priya');
    expect(back?.details).toEqual(file.details);
    expect(back?.reviews).toEqual(file.reviews);
    expect(back?.reminders).toEqual(file.reminders);
    expect(back?.files).toEqual(file.files);
    expect(back?.records[0]).toEqual(file.records[0]);
    // An account named in a file someone made could be anyone's: nothing imported lands in an Inbox.
    expect(back?.records[1]?.record).toMatchObject({ actions: [{ id: 'a', assignee: null }] });
  });
  it('comes back from its own snapshot with who each action is for, and its card', () => {
    const own = structuredClone(file);
    const { record } = own.records[1]!;
    if (record.kind === 'catchup') record.actions[0]!.sentTo = 'plan1';
    expect(readSnapshot(writeFile(own))).toEqual(own);
  });
  it('is not too long for reminders already ticked', () => {
    const many = (open: number, done: number) =>
      Array.from({ length: open + done }, (_, i) => ({
        id: `m${i}`,
        text: 'Ask',
        doneOn: i < open ? null : '2026-12-01',
        after: null,
      }));
    expect(without('reminders', many(200, 300))?.reminders).toHaveLength(500);
    expect(without('reminders', many(201, 0))).toBeNull();
  });
  it('says what it is', () => {
    expect(JSON.parse(writeFile(file))).toMatchObject({ type: FILE_TYPE, version: 1 });
  });
  it('is refused whole when any of it is wrong', () => {
    expect(readFile('{')).toBeNull();
    expect(readFile('4')).toBeNull();
    expect(without('type', 'livesites.site')).toBeNull();
    expect(without('version', 2)).toBeNull();
    expect(without('name', '')).toBeNull();
    expect(without('details', 4)).toBeNull();
    for (const key of ['records', 'reviews', 'reminders', 'files']) {
      expect(without(key, 4)).toBeNull();
      expect(without(key, [4])).toBeNull();
      expect(without(key, [{ id: 'x' }])).toBeNull();
    }
    expect(
      without(
        'reminders',
        Array.from({ length: 201 }, () => file.reminders[0]),
      ),
    ).toBeNull();
    expect(without('reminders', [file.reminders[0], file.reminders[0]])).toBeNull();
    const review = file.reviews[0]!;
    expect(without('reviews', [{ ...review, status: 'x' }])).toBeNull();
    expect(without('reviews', [{ ...review, scale: ['One'] }])).toBeNull();
    expect(without('reviews', [{ ...review, scale: null }])).toBeNull();
    expect(without('reviews', [{ ...review, status: 'draft', scale: null }])).not.toBeNull();
    const connected = file.files[0]!;
    for (const bad of [{ app: 'x' }, { app: 'livepeople' }, { itemId: 'a/b' }, { addedOn: 'x' }])
      expect(without('files', [{ ...connected, ...bad }])).toBeNull();
  });
  it('gives a record with no stamp one that says nothing', () => {
    const bare = { id: 'r', record: { kind: 'comment', date: '2026-12-01', text: 'x' } };
    expect(without('records', [bare])?.records[0]).toEqual({
      ...bare,
      addedAt: 0,
      addedBy: { name: '', agent: null },
    });
  });
});
