// @vitest-environment jsdom
// Home's hero pictures livehuddle's Spaces (docs/specs/013-workspace/explorer-home.md "What it makes"): each tile opens
// Start a Space on the category that holds its Space, before anything is made (`/new?category=`, Work Tracker 1617), so
// every category it names must be one the start shows, and one `/new` reads as start first.
import {
  WORK_KINDS,
  defaultStartHref,
  workKindMakeQuery,
  workKindQuery,
} from '@liveworkspace/explorer';
import { TEMPLATE_STARTS } from '@/components/start/start-template-items';
import { describe, expect, it } from 'vitest';
import { startFirstCard } from '@liveworkspace/workbench/components/start/start-first';
import { linkedTemplateKind, newSpaceStartFirst } from './new-document-params';

describe("livehuddle's kinds on Home's hero", () => {
  const kinds = WORK_KINDS.livehuddle;
  const groups = TEMPLATE_STARTS.workshop.groups;

  it.each(kinds.map((k) => [k.label, k] as const))(
    '%s opens Start a Space on a category it shows, through /new',
    (_label, kind) => {
      expect(kind.mode).toBeUndefined();
      expect(groups.map((g) => g.id)).toContain(kind.category);
      const href = defaultStartHref('livehuddle')('livehuddle', workKindQuery(kind))!;
      const url = new URL(href, 'https://www.livehuddle.app');
      expect(url.pathname).toBe('/new');
      expect(newSpaceStartFirst(url.search)).toBe(kind.category);
      // It lands on its own Space there, pointed out (Work Tracker 1831): three share Office.
      expect(startFirstCard(url.search)).toBe(kind.id);
    },
  );

  it('holds each Space in its tile’s category', () => {
    const holds = (category: string, space: string) =>
      groups.find((g) => g.id === category)?.kinds.includes(space as never);
    expect(kinds.map((k) => holds(k.category, k.id))).toEqual([true, true, true, true]);
  });

  it('makes at once where the link says what: a template or a blank', () => {
    expect(newSpaceStartFirst('?template=team-pod&category=office')).toBeNull();
    expect(newSpaceStartFirst('?start=blank&category=office')).toBeNull();
    expect(newSpaceStartFirst('')).toBeNull();
  });
});

// The welcome's Start step links straight to the item a kind makes (liveworkspace/docs/specs/003-accounts/onboarding.md
// "Start"): this app's own /new must read that link as the template it names, one its catalogue has, and make it at once.
describe('the kind the welcome opens, made at once', () => {
  const kinds = WORK_KINDS.livehuddle.filter((k) => k.makes);
  it('has one', () => expect(kinds.length).toBeGreaterThan(0));
  it.each(kinds.map((k) => [k.label, k] as const))(
    '%s makes its template through /new',
    (_label, kind) => {
      const href = defaultStartHref('livehuddle')('livehuddle', workKindMakeQuery(kind)!)!;
      const url = new URL(href, 'https://www.example.app');
      expect(url.pathname).toBe('/new');
      const made = kind.makes!;
      expect(linkedTemplateKind(url.search)).toBe('template' in made ? made.template : null);
      expect(newSpaceStartFirst(url.search)).toBeNull();
    },
  );
});
