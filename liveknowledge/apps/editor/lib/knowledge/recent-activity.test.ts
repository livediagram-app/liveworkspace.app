import { describe, expect, it } from 'vitest';
import type { ActivityEntry } from '@liveknowledge/api-schema';
import {
  activityLine,
  mergeActivity,
  recentFilterKeeps,
  recentGroups,
  recentWho,
  shortWhen,
} from './recent-activity';
import { automaticPresenceColour } from '@liveworkspace/settings/presence';
import { makersOf } from '@/components/knowledge/PageMakersStack';

// docs/specs/030-knowledgebase/sidebar-views.md "Recent".
const at = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m, d, h, min).getTime();
const NOW = at(2026, 11, 9, 15); // Wednesday 9 December, 15:00
const entry = (id: string, when: number, over: Partial<ActivityEntry> = {}): ActivityEntry => ({
  id,
  tab: 't',
  title: 'Page',
  kind: 'saved',
  count: 1,
  at: when,
  actor: { name: 'Sam', agent: false },
  mine: false,
  trashed: false,
  ...over,
});

describe('Recent', () => {
  it('says what happened', () => {
    expect(activityLine({ kind: 'saved', count: 1 })).toBe('Edited');
    expect(activityLine({ kind: 'saved', count: 4 })).toBe('Edited 4 times');
    expect(activityLine({ kind: 'suggested', count: 2 })).toBe('Suggested 2 edits');
    expect(activityLine({ kind: 'deleted', count: 1 })).toBe('Moved to the Trash');
  });

  it('says when in a few characters', () => {
    expect(shortWhen(NOW - 20_000, NOW)).toBe('now');
    expect(shortWhen(NOW - 10 * 60_000, NOW)).toBe('10m');
    expect(shortWhen(NOW - 3 * 3_600_000, NOW)).toBe('3h');
    expect(shortWhen(at(2026, 11, 7), NOW)).toBe('Mon');
    expect(shortWhen(at(2026, 10, 4), NOW)).toBe('4 Nov');
  });

  it('groups by day, newest first', () => {
    const groups = recentGroups(
      [
        entry('1', NOW - 60_000),
        entry('2', at(2026, 11, 8, 23)),
        entry('3', at(2026, 11, 6)),
        entry('4', at(2026, 10, 20)),
      ],
      NOW,
    );
    expect(groups.map((g) => [g.day, g.entries.length])).toEqual([
      ['Today', 1],
      ['Yesterday', 1],
      ['This Week', 1],
      ['Earlier', 1],
    ]);
  });

  it('filters by who, and a newer read replaces a folded row and adds to the top', () => {
    const agent = entry('a', NOW, { actor: { name: 'Coding Agent', agent: true } });
    const mine = entry('m', NOW, { mine: true });
    expect(recentFilterKeeps('agents', agent)).toBe(true);
    expect(recentFilterKeeps('people', agent)).toBe(false);
    expect(recentFilterKeeps('me', mine)).toBe(true);
    const held = [entry('2', NOW - 5000), entry('1', NOW - 9000)];
    const merged = mergeActivity([entry('3', NOW), entry('2', NOW - 1000, { count: 2 })], held);
    expect(merged.map((e) => [e.id, e.count])).toEqual([
      ['3', 1],
      ['2', 2],
      ['1', 1],
    ]);
  });
});

describe('who a row names (Work Tracker 1900)', () => {
  it('draws a person on their own colour, else the one Automatic picks, and the caller as "You"', () => {
    expect(
      recentWho({ actor: { name: 'Ada Lovelace', agent: false, color: '#84cc16' }, mine: false }),
    ).toEqual({
      label: 'Ada Lovelace',
      name: 'Ada Lovelace',
      ai: false,
      color: '#84cc16',
    });
    const own = recentWho({ actor: { name: 'Ada Lovelace', agent: false }, mine: true });
    expect(own).toMatchObject({ label: 'You', name: 'Ada Lovelace', ai: false });
    expect(own.color).toBe(automaticPresenceColour('Ada Lovelace').value);
    // A colour that is not a colour is never drawn.
    expect(
      recentWho({ actor: { name: 'Ada', agent: false, color: 'red;}' }, mine: false }).color,
    ).toBe(automaticPresenceColour('Ada').value);
  });

  it('names an agent for its owner, on the owner’s colour, as the page header does', () => {
    const who = recentWho({
      actor: { name: 'Claude', agent: true, owner: 'Ada', color: '#84cc16' },
      mine: false,
    });
    expect(who).toEqual({
      label: 'Claude for Ada',
      name: 'Claude for Ada',
      ai: true,
      color: '#84cc16',
    });
    expect(
      makersOf([{ by: 'u', at: 1, kind: 'ai', agent: 'Claude' }], () => 'Ada', { u: '#84cc16' })[0],
    ).toMatchObject({ name: who.name, color: who.color });
    // The owner's colour from their name when they chose none.
    expect(
      recentWho({ actor: { name: 'Claude', agent: true, owner: 'Ada' }, mine: false }).color,
    ).toBe(automaticPresenceColour('Ada').value);
  });

  it('keeps an agent whose owner nobody can name on the brand tint, under its own name', () => {
    expect(
      recentWho({ actor: { name: 'Claude', agent: true, color: '#84cc16' }, mine: true }),
    ).toEqual({
      label: 'Claude',
      name: 'Claude',
      ai: true,
    });
    expect(recentWho({ actor: { name: '', agent: true }, mine: false }).name).toBe('An Agent');
  });
});
