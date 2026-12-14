// @vitest-environment jsdom
// Home's hero pictures livedocuments' kinds (docs/specs/013-workspace/explorer-home.md): each tile opens the start on
// the category that holds its template, before anything is made (`/new?category=`, Work Tracker 1617), so every
// category it names must be one the start shows, and one `/new` reads as start first.
import {
  WORK_KINDS,
  defaultStartHref,
  workKindMakeQuery,
  workKindQuery,
} from '@liveworkspace/explorer';
import { TEMPLATE_START } from '@/components/start/start-template-items';
import { describe, expect, it } from 'vitest';
import { startFirstCard } from '@liveworkspace/workbench/components/start/start-first';
import { newDocumentKind, newDocumentStartFirst } from './new-document-params';

// The template each tile pictures and lands on, found in its category.
const PICTURED = ['blank-article', 'blank-slide-deck', 'blank-infographic', 'event-poster'];

describe("livedocuments' kinds on Home's hero", () => {
  it.each(WORK_KINDS.livedocuments.map((k, i) => [k.label, k, PICTURED[i]!] as const))(
    '%s opens the start on the category holding it, through /new',
    (_label, kind, pictured) => {
      expect(kind.mode).toBeUndefined();
      const href = defaultStartHref('livedocuments')('livedocuments', workKindQuery(kind))!;
      const url = new URL(href, 'https://www.livedocuments.app');
      expect(url.pathname).toBe('/new');
      expect(newDocumentStartFirst(url.search)).toBe(kind.category);
      const group = TEMPLATE_START.groups.find((g) => g.id === kind.category);
      expect(group?.kinds).toContain(pictured);
      // The tile lands on its own card there, pointed out (Work Tracker 1831): two kinds on one category never land alike.
      expect(kind.card).toBe(pictured);
      expect(startFirstCard(url.search)).toBe(pictured);
    },
  );

  it('makes at once where the link says what: a template or a blank', () => {
    expect(newDocumentStartFirst('?template=event-poster&category=events')).toBeNull();
    expect(newDocumentStartFirst('?blank=1&category=events')).toBeNull();
    expect(newDocumentStartFirst('?start=blank&category=events')).toBeNull();
    expect(newDocumentStartFirst('')).toBeNull();
  });
});

// The welcome's Start step links straight to the item a kind makes (liveworkspace/docs/specs/003-accounts/onboarding.md
// "Start"): this app's own /new must read that link as the template it names, one its catalogue has, and make it at once.
describe('the kind the welcome opens, made at once', () => {
  const kinds = WORK_KINDS.livedocuments.filter((k) => k.makes);
  it('has one', () => expect(kinds.length).toBeGreaterThan(0));
  it.each(kinds.map((k) => [k.label, k] as const))(
    '%s makes its template through /new',
    (_label, kind) => {
      const href = defaultStartHref('livedocuments')('livedocuments', workKindMakeQuery(kind)!)!;
      const url = new URL(href, 'https://www.example.app');
      expect(url.pathname).toBe('/new');
      const made = kind.makes!;
      expect(newDocumentKind(url.search)).toBe('template' in made ? made.template : null);
      expect(newDocumentStartFirst(url.search)).toBeNull();
    },
  );
});
