import { describe, expect, it } from 'vitest';
import { DAY_MONTH, TIME } from '@liveworkspace/ui/date-format';
import type { GithubKeepView, GithubTabChange } from '@livediagram/api-schema';
import {
  badgeWords,
  byWhen,
  changeLines,
  linkWords,
  noticeWords,
  problemWords,
  suggestedTitle,
  whenWords,
} from './github-words';

// The words of a diagram kept in GitHub (docs/specs/027-repositories/github-diagrams.md "In the editor").

const NOW = new Date(2026, 5, 10, 15, 0).getTime();
const change = (over: Partial<GithubTabChange>): GithubTabChange => ({
  tab: 'Overview',
  kind: 'changed',
  added: [],
  removed: [],
  changed: [],
  total: 0,
  ...over,
});
const view = (over: Partial<GithubKeepView>) => over as GithubKeepView;

describe('when', () => {
  it('says today, or the day', () => {
    const today = new Date(2026, 5, 10, 9, 12).getTime();
    const before = new Date(2026, 5, 3, 9, 12).getTime();
    expect(whenWords(today, NOW)).toBe(`today at ${TIME.format(today)}`);
    expect(whenWords(before, NOW)).toBe(`${DAY_MONTH.format(before)} at ${TIME.format(before)}`);
  });
  it('names who and when as far as is known', () => {
    expect(byWhen(null, null)).toBe('');
    expect(byWhen('Sam', null)).toBe(' by Sam');
  });
});

describe('the badge', () => {
  it.each([
    [{ state: 'locked', view: null }, 'Locked', 'neutral'],
    [{ state: 'editing', view: null }, 'Being Edited', 'sky'],
    [
      { state: 'editing', view: view({ holder: { name: 'Ana', since: 1, you: true } }) },
      'Unlocked',
      'brand',
    ],
    [
      { state: 'editing', view: view({ holder: { name: 'Sam Okafor', since: 1, you: false } }) },
      'Sam Is Editing',
      'sky',
    ],
    [{ state: 'review', view: null }, 'In Review', 'amber'],
    [{ state: 'clash', view: null }, 'Clash', 'rose'],
    [{ state: 'file_problem', view: null }, 'File Problem', 'rose'],
  ] as const)('%o says %s', (entry, label, tone) => {
    expect(badgeWords(entry)).toMatchObject({ label, tone });
  });
});

describe('what changed', () => {
  it('is a line per element, naming its tab, and a line per tab', () => {
    const { lines, more } = changeLines([
      change({ added: ['Queue'], changed: ['API'], total: 2 }),
      change({ tab: 'Old', kind: 'removed' }),
      change({ tab: 'Costs' }),
    ]);
    expect(more).toBe(0);
    expect(lines).toEqual([
      { mark: 'added', name: 'Queue', verb: 'added', tab: 'Overview' },
      { mark: 'changed', name: 'API', verb: 'changed', tab: 'Overview' },
      { mark: 'removed', name: 'Old', verb: 'tab removed', tab: null },
      { mark: 'changed', name: 'Costs', verb: 'tab changed', tab: null },
    ]);
  });
  it('counts what it leaves out, those the api left out too', () => {
    const { lines, more } = changeLines([
      change({ added: ['a', 'b', 'c', 'd', 'e', 'f'], total: 40 }),
    ]);
    expect(lines).toHaveLength(5);
    expect(more).toBe(35);
  });
});

describe('the title to start from', () => {
  it.each([
    [[change({ added: ['Queue'], total: 1 })], 'Add Queue to Overview'],
    [[change({ removed: ['Queue'], total: 1 })], 'Remove Queue from Overview'],
    [[change({ changed: ['Queue'], total: 1 })], 'Change Queue on Overview'],
    [[change({ tab: 'Costs', kind: 'added' })], 'Add the Costs tab'],
    [[change({ tab: 'Costs', kind: 'removed' })], 'Remove the Costs tab'],
    [[change({ added: ['a', 'b'], total: 2 })], 'Update Overview'],
    [
      [change({ tab: 'Costs', kind: 'added' }), change({ tab: 'Old', kind: 'removed' })],
      'Update Shop',
    ],
    [[], 'Update Shop'],
  ])('%j', (changes, title) => {
    expect(suggestedTitle(changes, 'Shop')).toBe(title);
  });
});

describe('a file problem', () => {
  const problem = (over: object) =>
    problemWords({ kind: 'not_json', line: null, by: null, at: null, ...over } as never);
  it('names the line that does not parse', () => {
    expect(problem({ line: 214 })).toMatchObject({
      heading: "Line 214 isn't valid JSON.",
      link: 'View Line 214 on GitHub',
    });
  });
  it('says what to do about one that is gone, doubled or too large', () => {
    expect(problem({ kind: 'deleted' }).title).toBe('The File Is Gone');
    expect(problem({ kind: 'duplicate' }).heading).toContain('Two files');
    expect(problem({ kind: 'too_large' }).heading).toContain('too large');
    expect(problem({ kind: 'file_too_large' }).heading).toContain('too large');
    expect(problem({ kind: 'other_diagram' }).heading).toContain('another diagram');
    expect(problem({ kind: 'not_a_diagram' }).heading).toContain("isn't a livediagram file");
  });
});

describe('toasts and the page', () => {
  it('offers History only where the edits went there', () => {
    const say = (kind: string, editor = true) =>
      noticeWords({ id: '1', at: 1, kind, pull: 7 } as never, 'Shop', editor);
    expect(say('merged')).toMatchObject({
      message: '#7 merged. "Shop" matches main.',
      history: false,
    });
    expect(say('closed').history).toBe(true);
    expect(say('idle').history).toBe(true);
    expect(say('main_changed').history).toBe(false);
    // Someone who may not edit it made no edits, and is offered no History.
    for (const kind of ['closed', 'idle'])
      expect(say(kind, false)).toMatchObject({
        message: expect.not.stringContaining('History'),
        history: false,
      });
  });
  it('says why a repository locks nothing', () => {
    expect(linkWords('in_charge', 1)).toBe('In charge of 1 diagram');
    expect(linkWords('in_charge', 0)).toBe('In charge of no diagrams yet');
    expect(linkWords('not_in_charge', 0)).toContain('nothing locks');
    expect(linkWords('unreadable', 0, 'line 3')).toContain('line 3');
    for (const s of ['waiting', 'no_link_file', 'other_host', 'too_many_files'] as const)
      expect(linkWords(s, 0)).not.toBe('');
  });
});
