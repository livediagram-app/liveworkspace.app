// @vitest-environment jsdom
// Home's hero pictures what a plan holds (docs/specs/013-workspace/explorer-home.md "The hero"): each tile opens Start
// Planning on its category, before anything is made (`/new?category=`, Work Tracker 1617): the Board tile on Boards.
// Every category it names must be one Start Planning shows, and one `/new` reads as start first.
import { WORK_KINDS, defaultStartHref, workKindQuery } from '@liveworkspace/explorer';
import { START_CATEGORIES } from '@/components/plan/start/start-planning-items';
import { describe, expect, it } from 'vitest';
import { newProjectStartFirst } from './new-project-params';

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
