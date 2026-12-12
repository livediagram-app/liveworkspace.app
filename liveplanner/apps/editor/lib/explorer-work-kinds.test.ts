// @vitest-environment jsdom
// Home's hero pictures what a plan holds (docs/specs/013-workspace/explorer-home.md "The hero"): each tile opens Start
// Planning on its category, before anything is made (`/new?category=`, Work Tracker 1617): the Board tile on Boards.
// Every category it names must be one Start Planning shows, and one `/new` reads as start first.
import {
  WORK_KINDS,
  defaultStartHref,
  workKindMakeQuery,
  workKindQuery,
} from '@liveworkspace/explorer';
import { START_CATEGORIES } from '@/components/plan/start/start-planning-items';
import { describe, expect, it } from 'vitest';
import { newProjectKind, newProjectStartFirst } from './new-project-params';

describe("liveplanner's kinds on Home's hero", () => {
  it('opens Boards, Spreadsheets, Dashboards and Forms', () => {
    expect(WORK_KINDS.liveplanner.map((k) => [k.label, k.category])).toEqual([
      ['Board', 'boards'],
      ['Sheet', 'sheets'],
      ['Dashboard', 'dashboards'],
      ['Form', 'forms'],
    ]);
  });

  it.each(WORK_KINDS.liveplanner.map((k) => [k.label, k] as const))(
    '%s opens Start Planning on a category it shows, through /new',
    (_label, kind) => {
      expect(kind.mode).toBeUndefined();
      expect(START_CATEGORIES.map((c) => c.id)).toContain(kind.category);
      const href = defaultStartHref('liveplanner')('liveplanner', workKindQuery(kind))!;
      const url = new URL(href, 'https://www.liveplanner.app');
      expect(url.pathname).toBe('/new');
      expect(newProjectStartFirst(url.search)).toBe(kind.category);
    },
  );

  it('makes at once where the link names a template', () => {
    expect(newProjectStartFirst('?template=kanban&category=boards')).toBeNull();
    expect(newProjectStartFirst('')).toBeNull();
  });
});

// The welcome's Start step links straight to the item a kind makes (liveworkspace/docs/specs/003-accounts/onboarding.md
// "Start"): this app's own /new must read that link as the template it names, one its catalogue has, and make it at once.
describe('the kind the welcome opens, made at once', () => {
  const kinds = WORK_KINDS.liveplanner.filter((k) => k.makes);
  it('has one', () => expect(kinds.length).toBeGreaterThan(0));
  it.each(kinds.map((k) => [k.label, k] as const))(
    '%s makes its template through /new',
    (_label, kind) => {
      const href = defaultStartHref('liveplanner')('liveplanner', workKindMakeQuery(kind)!)!;
      const url = new URL(href, 'https://www.example.app');
      expect(url.pathname).toBe('/new');
      const made = kind.makes!;
      expect(newProjectKind(url.search)).toBe('template' in made ? made.template : null);
      expect(newProjectStartFirst(url.search)).toBeNull();
    },
  );
});
