import { describe, expect, it } from 'vitest';
import { readFile } from '@livepeople/people';
import welcome from '../welcome.json';
import { BLANK_STARTER, startedFrom, starterFile, starterOf, STARTERS } from './index';

describe('starters', () => {
  it.each(STARTERS)('$name makes a file that reads back, with no record in it', (starter) => {
    const file = readFile(starterFile(starter.id, 'Sam Lee')!);
    expect(file).toMatchObject({
      name: 'Sam Lee',
      records: [],
      reviews: [],
      details: { rhythm: starter.rhythm, relation: starter.relation },
    });
    expect(file!.reminders.map((r) => r.text)).toEqual(starter.reminders);
  });
  it('lets what was typed win', () => {
    const { details } = startedFrom(starterOf('mentee')!, 'Sam', { rhythm: 'weekly' });
    expect(details).toMatchObject({ rhythm: 'weekly', relation: 'You mentor them' });
  });
  it('knows none by another name', () => {
    expect(starterFile('kanban', 'Sam')).toBeNull();
    expect(starterOf(null)).toBeNull();
  });
});

it('the Explorer’s welcome offers these and no others', () => {
  const offered = [...welcome.blanks, ...welcome.popular];
  expect(offered.map((s) => [s.id, s.name, s.description, s.href])).toEqual(
    STARTERS.map((s) => [s.id, s.name, s.description, `/new?template=${s.id}`]),
  );
  expect(welcome.blanks[0]!.id).toBe(BLANK_STARTER);
  expect(welcome.fan.every((id) => starterOf(id))).toBe(true);
});
