// @vitest-environment jsdom
// Home's hero pictures livedesign's kinds (docs/specs/013-workspace/explorer-home.md): each tile opens the start on the
// category that holds its template, before anything is made (`/new?category=`, Work Tracker 1617), so every category
// it names must be one the start shows, and one `/new` reads as start first.
import { WORK_KINDS, defaultStartHref, workKindQuery } from '@liveworkspace/explorer';
import { TEMPLATE_STARTS } from '@/components/start/start-template-items';
import { describe, expect, it } from 'vitest';
import { newDesignStartFirst } from './new-design-params';

// The template each tile pictures, found in its category.
const PICTURED = ['blank-logo', 'blank-wireframe-phone', 'blank-wireframe-browser', 'photo-edit'];

describe("livedesign's kinds on Home's hero", () => {
  it.each(WORK_KINDS.livedesign.map((k, i) => [k.label, k, PICTURED[i]!] as const))(
    '%s opens the start on the category holding it, through /new',
    (_label, kind, pictured) => {
      expect(kind.mode).toBeUndefined();
      const href = defaultStartHref('livedesign')('livedesign', workKindQuery(kind))!;
      const url = new URL(href, 'https://www.livedesign.app');
      expect(url.pathname).toBe('/new');
      expect(newDesignStartFirst(url.search)).toBe(kind.category);
      const group = TEMPLATE_STARTS.pages.groups.find((g) => g.id === kind.category);
      expect(group?.kinds).toContain(pictured);
    },
  );

  it('makes at once where the link says what: a template or a blank', () => {
    expect(newDesignStartFirst('?template=blank-logo&category=blank-pages')).toBeNull();
    expect(newDesignStartFirst('?start=blank&category=blank-pages')).toBeNull();
    expect(newDesignStartFirst('')).toBeNull();
  });
});
