// @vitest-environment jsdom
// Home's hero pictures liveknowledge's knowledgebases (docs/specs/013-workspace/explorer-home.md): each tile opens the
// start on the group that holds its structure, before anything is made (`/new?category=`, Work Tracker 1617), so every
// group it names must be one the start shows, and one `/new` reads as start first.
import { WORK_KINDS, defaultStartHref, workKindQuery } from '@liveworkspace/explorer';
import { SETUP_STRUCTURES, STRUCTURE_GROUPS } from '@liveknowledge/knowledge';
import { describe, expect, it } from 'vitest';
import { newDocumentStartFirst } from './new-document-params';

describe("liveknowledge's kinds on Home's hero", () => {
  it.each(WORK_KINDS.liveknowledge.map((k) => [k.label, k] as const))(
    '%s opens the start on the group holding its structure, through /new',
    (_label, kind) => {
      expect(kind.mode).toBeUndefined();
      expect(STRUCTURE_GROUPS.map((g) => g.id)).toContain(kind.category);
      expect(SETUP_STRUCTURES.find((s) => s.id === kind.id)?.group).toBe(kind.category);
      const href = defaultStartHref('liveknowledge')('liveknowledge', workKindQuery(kind))!;
      const url = new URL(href, 'https://www.liveknowledge.app');
      expect(url.pathname).toBe('/new');
      expect(newDocumentStartFirst(url.search)).toBe(kind.category);
    },
  );

  it('makes at once where the link says what: a template, a structure or a blank', () => {
    expect(newDocumentStartFirst('?structure=runbooks&category=engineering')).toBeNull();
    expect(newDocumentStartFirst('?blank=1&category=engineering')).toBeNull();
    expect(newDocumentStartFirst('?start=blank&category=engineering')).toBeNull();
    expect(newDocumentStartFirst('')).toBeNull();
  });
});
