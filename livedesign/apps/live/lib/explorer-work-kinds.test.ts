// @vitest-environment jsdom
// Home's hero pictures livedesign's kinds (docs/specs/013-workspace/explorer-home.md): each tile opens the start on the
// category that holds its template, before anything is made (`/new?category=`, Work Tracker 1617), so every category
// it names must be one the start shows, and one `/new` reads as start first.
import {
  WORK_KINDS,
  defaultStartHref,
  workKindMakeQuery,
  workKindQuery,
} from '@liveworkspace/explorer';
import { TEMPLATE_STARTS } from '@/components/start/start-template-items';
import { describe, expect, it } from 'vitest';
import { startFirstCard } from '@liveworkspace/workbench/components/start/start-first';
import { newDesignKind, newDesignStartFirst } from './new-design-params';

// The template each tile pictures and lands on, found in its category.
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
      // The tile lands on its own card there, pointed out (Work Tracker 1831): two kinds on one category never land alike.
      expect(kind.card).toBe(pictured);
      expect(startFirstCard(url.search)).toBe(pictured);
    },
  );

  it('makes at once where the link says what: a template or a blank', () => {
    expect(newDesignStartFirst('?template=blank-logo&category=blank-pages')).toBeNull();
    expect(newDesignStartFirst('?start=blank&category=blank-pages')).toBeNull();
    expect(newDesignStartFirst('')).toBeNull();
  });
});

// The welcome's Start step links straight to the item a kind makes (liveworkspace/docs/specs/003-accounts/onboarding.md
// "Start"): this app's own /new must read that link as the template it names, one its catalogue has, and make it at once.
describe('the kind the welcome opens, made at once', () => {
  const kinds = WORK_KINDS.livedesign.filter((k) => k.makes);
  it('has one', () => expect(kinds.length).toBeGreaterThan(0));
  it.each(kinds.map((k) => [k.label, k] as const))(
    '%s makes its template through /new',
    (_label, kind) => {
      const href = defaultStartHref('livedesign')('livedesign', workKindMakeQuery(kind)!)!;
      const url = new URL(href, 'https://www.example.app');
      expect(url.pathname).toBe('/new');
      const made = kind.makes!;
      expect(newDesignKind(url.search)).toBe('template' in made ? made.template : null);
      expect(newDesignStartFirst(url.search)).toBeNull();
    },
  );
});
