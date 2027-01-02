// What a file card says of an item (one-explorer.md "The file card: a dog-ear sheet"): its marks, its kind, and the line
// under its name, in each of its states.
import { describe, expect, it } from 'vitest';
import { makeItem } from '../test/fakeClient';
import {
  changedSinceOpened,
  deletesIn,
  fileLine,
  fileMarks,
  hereWords,
  kindWordOf,
  onlyYou,
} from './file-marks';

const DAY = 86_400_000;
const NOW = 1_000 * DAY;
const keys = (item: Parameters<typeof fileMarks>[0], pinned = false) =>
  fileMarks(item, pinned).map((m) => m.key);

describe('fileMarks', () => {
  it('marks where it lives, Made by AI, Pinned, View only and Archived, in that order', () => {
    expect(
      keys(
        makeItem(1, {
          teamId: 't',
          sharedVia: 'code',
          source: 'ai',
          access: 'view',
          archivedAt: 5,
        }),
        true,
      ),
    ).toEqual(['team', 'shared', 'ai', 'pinned', 'view', 'archived']);
  });

  it('gives a private item no mark, and says "only you" on hover instead', () => {
    const own = makeItem(1);
    expect(keys(own)).toEqual([]);
    expect(onlyYou(own)).toBe(true);
    expect(onlyYou({ ...own, hasLinks: true })).toBe(false);
    expect(onlyYou(makeItem(2, { teamId: 't' }))).toBe(false);
  });

  it('lets Public win over Shared, and names a link either way', () => {
    expect(keys({ ...makeItem(1, { summary: { public: true } }), hasLinks: true })).toEqual([
      'public',
    ]);
    const [reached] = fileMarks(makeItem(2, { sharedVia: 'c' }), false);
    expect(reached!.label).toBe('Shared: you reach it through a link');
    const [owned] = fileMarks({ ...makeItem(3), hasLinks: true }, false);
    expect(owned!.label).toBe('Shared: anyone with its link can open it');
  });

  it('marks nothing on a deleted item', () => {
    expect(keys(makeItem(1, { teamId: 't', source: 'ai', trashedAt: 5 }), true)).toEqual([]);
  });
});

describe('kindWordOf', () => {
  it("names the app's kind, and a document by its leading page kind", () => {
    expect(kindWordOf(makeItem(1))).toBe('Plan');
    expect(kindWordOf(makeItem(2, { app: 'livediagram' }))).toBe('Canvas');
    const doc = (pageKind?: string) =>
      kindWordOf(makeItem(3, { app: 'livedocuments', summary: pageKind ? { pageKind } : {} }));
    expect(doc('slide')).toBe('Slide deck');
    expect(doc('article')).toBe('Article');
    expect(doc('infographic')).toBe('Infographic');
    expect(doc('flashcard')).toBe('Flashcards');
    expect(doc()).toBe('Document');
    expect(doc('poster')).toBe('Document');
    // Only a document's page kind counts.
    expect(kindWordOf(makeItem(4, { summary: { pageKind: 'slide' } }))).toBe('Plan');
  });
});

describe('deletesIn', () => {
  it('counts down to its own purge date', () => {
    const item = (days: number) => ({ trashedAt: NOW - DAY, purgeAt: NOW + days * DAY });
    expect(deletesIn(item(12), NOW)).toBe('Deletes in 12 days');
    expect(deletesIn(item(1), NOW)).toBe('Deletes in 1 day');
    expect(deletesIn(item(0.1), NOW)).toBe('Deletes today');
    // Its date has come: the words the Dashboard's count goes by (Work Tracker 2090).
    expect(deletesIn(item(0), NOW)).toBe('Removed at the next clean-up');
    expect(deletesIn(item(-3), NOW)).toBe('Removed at the next clean-up');
  });
});

describe('deletesIn, by the hours left', () => {
  const HOUR = DAY / 24;
  const left = (hours: number, stay = 7) => ({
    trashedAt: NOW + hours * HOUR - stay * DAY,
    purgeAt: NOW + hours * HOUR,
  });

  it.each([
    [1, 'Deletes today'],
    [23, 'Deletes today'],
    [24, 'Deletes in 1 day'],
    [25, 'Deletes in 1 day'],
    [47, 'Deletes in 1 day'],
    [48, 'Deletes in 2 days'],
    [49, 'Deletes in 2 days'],
    [71, 'Deletes in 2 days'],
  ])('%i hours left: %s', (hours, words) => {
    expect(deletesIn(left(hours), NOW)).toBe(words);
    // A card, and a row in Details View, say the same.
    expect(fileLine(makeItem(1, left(hours)), NOW, 'user_me').text).toBe(words);
  });

  it.each([7, 30])('one just deleted, kept %i days, names its whole stay', (stay) => {
    const at = (hoursAgo: number) => deletesIn(left(stay * 24 - hoursAgo, stay), NOW);
    expect(at(0)).toBe(`Deletes in ${stay} days`);
    expect(at(0.01)).toBe(`Deletes in under ${stay} days`);
    expect(at(11)).toBe(`Deletes in under ${stay} days`);
    expect(at(12)).toBe(`Deletes in ${stay - 1} days`);
    expect(at(24)).toBe(`Deletes in ${stay - 1} days`);
    expect(at(25)).toBe(`Deletes in ${stay - 2} days`);
  });

  it('counts one with no date of its own to 30 days', () => {
    expect(deletesIn({ trashedAt: NOW - 28.5 * DAY, purgeAt: null }, NOW)).toBe('Deletes in 1 day');
  });
});

describe('hereWords', () => {
  it('names up to two people by their first names, and counts the rest', () => {
    expect(hereWords(1, ['Priya Shah'])).toBe('Priya is here now');
    expect(hereWords(2, ['Priya Shah', 'Sam Roe'])).toBe('Priya and Sam are here');
    expect(hereWords(4, ['Priya', 'Sam', 'Ana'])).toBe('Priya, Sam and 2 more are here');
    expect(hereWords(1, [])).toBe('1 person is here now');
    expect(hereWords(3, [])).toBe('3 people are here');
  });
});

describe('changedSinceOpened', () => {
  const edited = (id: string | null, at: number, lastOpenedAt: number | null) =>
    makeItem(1, {
      updatedAt: at,
      lastOpenedAt,
      lastEdit: { editor: { id, name: 'Sam' }, at },
    });

  it("is someone else's edit after you last opened it", () => {
    expect(changedSinceOpened(edited('user_sam', 50, 10), 'user_me')).toBe(true);
    // A closed account's edit is still someone else's.
    expect(changedSinceOpened(edited(null, 50, 10), 'user_me')).toBe(true);
  });

  it('never counts your own edits, an item you never opened, or an edit before you looked', () => {
    expect(changedSinceOpened(edited('user_me', 50, 10), 'user_me')).toBe(false);
    expect(changedSinceOpened(edited('user_sam', 50, null), 'user_me')).toBe(false);
    expect(changedSinceOpened(edited('user_sam', 5, 10), 'user_me')).toBe(false);
    expect(changedSinceOpened(makeItem(1, { lastOpenedAt: 1 }), 'user_me')).toBe(false);
    expect(changedSinceOpened(edited('user_sam', 50, 10), null)).toBe(false);
  });
});

describe('fileLine', () => {
  it('says what it is and when, in sentence case', () => {
    const line = fileLine(
      makeItem(1, { app: 'livediagram', updatedAt: NOW - 10 * DAY }),
      NOW,
      'user_me',
    );
    expect(line).toEqual({
      text: 'Canvas · 10 days ago',
      strong: false,
      changed: false,
      live: false,
      faces: [],
    });
  });

  it('says who changed it since you looked, strongly, naming them from the people store when the app did not', () => {
    const item = makeItem(1, {
      updatedAt: NOW - 2 * 3_600_000,
      lastOpenedAt: NOW - DAY,
      lastEdit: { editor: { id: 'user_sam', name: null }, at: NOW - 2 * 3_600_000 },
    });
    expect(fileLine(item, NOW, 'user_me', 'Sam Roe')).toMatchObject({
      text: 'Sam edited 2 hours ago',
      strong: true,
      changed: true,
    });
    expect(fileLine(item, NOW, 'user_me').text).toBe('Someone edited 2 hours ago');
  });

  it('says who is here now over anything else, with their faces', () => {
    const item = makeItem(1, {
      lastOpenedAt: 1,
      call: { people: 2, names: ['Priya Shah', 'Sam Roe'], link: 'x' },
    });
    expect(fileLine(item, NOW, 'user_me')).toEqual({
      text: 'Priya and Sam are here',
      strong: true,
      changed: false,
      live: true,
      faces: ['Priya Shah', 'Sam Roe'],
    });
    // An empty call is no one here.
    const empty = makeItem(2, { call: { people: 0, names: [], link: 'x' } });
    expect(fileLine(empty, NOW, 'user_me').live).toBe(false);
  });

  it('counts down in the Trash', () => {
    const item = makeItem(1, { trashedAt: NOW - DAY, purgeAt: NOW + 12 * DAY });
    expect(fileLine(item, NOW, 'user_me').text).toBe('Deletes in 12 days');
  });
});
