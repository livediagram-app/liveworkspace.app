// @vitest-environment jsdom
// Home's hero pictures livediagram's kinds (docs/specs/013-workspace/explorer-home.md): each tile opens its mode's
// start on the category that holds its template, before anything is made (`/new?category=`, Work Tracker 1617), so
// every mode and category it names must be one the start shows, and one `/new` reads as start first.
import { WORK_KINDS, defaultStartHref, workKindQuery } from '@liveworkspace/explorer';
import { TEMPLATE_STARTS } from '@/components/start/start-template-items';
import { describe, expect, it } from 'vitest';
import { newDocumentKind } from './new-document-params';

// The template each tile pictures, found in its category.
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
    },
  );

  it('makes at once where the link says what: a template or a blank', () => {
    expect(newDocumentKind('?template=flowchart&category=processes').startFirst).toBeNull();
    expect(newDocumentKind('?start=blank&category=processes').startFirst).toBeNull();
    expect(newDocumentKind('').startFirst).toBeNull();
  });
});
