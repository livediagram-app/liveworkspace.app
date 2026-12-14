// @vitest-environment jsdom
// Home's hero pictures livediagram's kinds (docs/specs/013-workspace/explorer-home.md): each tile opens its mode's
// start on the category that holds its template, before anything is made (`/new?category=`, Work Tracker 1617), so
// every mode and category it names must be one the start shows, and one `/new` reads as start first.
import {
  WORK_KINDS,
  defaultStartHref,
  workKindMakeQuery,
  workKindQuery,
} from '@liveworkspace/explorer';
import { TEMPLATE_STARTS } from '@/components/start/start-template-items';
import { describe, expect, it } from 'vitest';
import { startFirstCard } from '@liveworkspace/workbench/components/start/start-first';
import { newDocumentKind } from './new-document-params';

// The template each tile pictures and lands on, found in its category.
const PICTURED = ['flowchart', 'mindmap', 'whiteboard', 'blank-session'];

describe("livediagram's kinds on Home's hero", () => {
  it.each(WORK_KINDS.livediagram.map((k, i) => [k.label, k, PICTURED[i]!] as const))(
    '%s opens its mode’s start on the category holding it, through /new',
    (_label, kind, pictured) => {
      const href = defaultStartHref('livediagram')('livediagram', workKindQuery(kind))!;
      const url = new URL(href, 'https://www.livediagram.app');
      expect(url.pathname).toBe('/new');
      const plan = newDocumentKind(url.search);
      expect(plan.startFirst).toBe(kind.category);
      expect(plan.mode).toBe(kind.mode ?? 'diagram');
      const group = TEMPLATE_STARTS[plan.mode].groups.find((g) => g.id === kind.category);
      expect(group?.kinds).toContain(pictured);
      // The tile lands on its own card there, pointed out (Work Tracker 1831): two kinds on one category never land alike.
      expect(kind.card).toBe(pictured);
      expect(startFirstCard(url.search)).toBe(pictured);
    },
  );

  it('makes at once where the link says what: a template or a blank', () => {
    expect(newDocumentKind('?template=flowchart&category=processes').startFirst).toBeNull();
    expect(newDocumentKind('?start=blank&category=processes').startFirst).toBeNull();
    expect(newDocumentKind('').startFirst).toBeNull();
  });
});

// The welcome's Start step links straight to the item a kind makes (liveworkspace/docs/specs/003-accounts/onboarding.md
// "Start"): this app's own /new must read that link as the template it names, one its catalogue has, and make it at once.
describe('the kind the welcome opens, made at once', () => {
  const kinds = WORK_KINDS.livediagram.filter((k) => k.makes);
  it('has one', () => expect(kinds.length).toBeGreaterThan(0));
  it.each(kinds.map((k) => [k.label, k] as const))(
    '%s makes its template through /new',
    (_label, kind) => {
      const href = defaultStartHref('livediagram')('livediagram', workKindMakeQuery(kind)!)!;
      const url = new URL(href, 'https://www.example.app');
      expect(url.pathname).toBe('/new');
      const made = kind.makes!;
      expect(newDocumentKind(url.search).kind).toBe('template' in made ? made.template : null);
      expect(newDocumentKind(url.search).startFirst).toBeNull();
    },
  );
});
