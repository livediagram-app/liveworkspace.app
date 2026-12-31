import { readFile } from '@livepeople/people';
import { describe, expect, it } from 'vitest';
import { matching } from '@/components/new/usePeople';
import { personFile, timelineText } from './export';
import { findRecords } from './find';
import { action, catchup, entry, person } from './test-person';

const p = person([
  catchup({
    headline: 'Planning ahead',
    themes: ['Growth'],
    parts: [{ id: 'x', heading: 'Course', text: 'Public speaking', shared: false }],
    actions: [action('Book it', '2026-07-01')],
  }),
  { ...entry('2026-05-01', 'Led the launch'), themes: ['Leadership'] } as never,
  { kind: 'comment', date: '2026-04-01', text: 'Sharp question' },
]);

describe('finding a record', () => {
  it('looks through every word of it, all the words asked for', () => {
    expect(findRecords(p, 'SPEAKING growth').map((r) => r.name)).toEqual(['Planning ahead']);
    expect(findRecords(p, 'book').map((r) => r.id)).toEqual(['r1']);
    expect(findRecords(p, 'speaking launch')).toEqual([]);
    expect(findRecords(p, '  ')).toEqual([]);
    expect(findRecords(p, 'april')[0]?.kind).toBe('comment');
  });
});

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

describe('picking someone from a team', () => {
  const people = ['Ada Lind', 'Omar Reyes'].map((name) => ({
    key: name,
    name,
    email: `${name.split(' ')[0]!.toLowerCase()}@example.com`,
    team: 'Storefront',
  }));
  it('matches a name or an address', () => {
    expect(matching(people, 'lin ad').map((w) => w.name)).toEqual(['Ada Lind']);
    expect(matching(people, 'omar@').map((w) => w.name)).toEqual(['Omar Reyes']);
    expect(matching(people, '')).toHaveLength(2);
  });
});
