// @vitest-environment jsdom
// Home's hero pictures livesite's kinds (docs/specs/013-workspace/explorer-home.md): each tile opens the start on the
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
import type { TemplateKind } from '@livesite/templates';
import { startFirstCard } from '@liveworkspace/workbench/components/start/start-first';
import { newDesignKind, newDesignStartFirst } from './new-design-params';

// The template each kind stands for: a blank website first, then a site template for each of what people most often
// build (livesite/docs/specs/016-platform/platform-registration.md "Explorer").
const STANDS_FOR: Readonly<Record<string, TemplateKind>> = {
  website: 'blank-wireframe-browser',
  'landing-page': 'wireframe-website',
  portfolio: 'wireframe-portfolio',
  blog: 'wireframe-blog',
};

describe("livesite's kinds on Home's hero", () => {
  it('are Website, Landing Page, Portfolio and Blog, in that order', () => {
    expect(WORK_KINDS.livesite.map((k) => k.label)).toEqual([
      'Website',
      'Landing Page',
      'Portfolio',
      'Blog',
    ]);
    expect(WORK_KINDS.livesite.map((k) => k.id)).toEqual(Object.keys(STANDS_FOR));
  });

  it.each(WORK_KINDS.livesite.map((k) => [k.label, k, STANDS_FOR[k.id]!] as const))(
    '%s opens the start on the category holding its template, through /new',
    (_label, kind, template) => {
      expect(kind.mode).toBeUndefined();
      const href = defaultStartHref('livesite')('livesite', workKindQuery(kind))!;
      const url = new URL(href, 'https://www.livesite.app');
      expect(url.pathname).toBe('/new');
      expect(newDesignStartFirst(url.search)).toBe(kind.category);
      const group = TEMPLATE_STARTS.pages.groups.find((g) => g.id === kind.category);
      expect(group?.kinds).toContain(template);
      // A kind that names a card lands on it there, pointed out (Work Tracker 1831), and it is the kind's own template.
      if (kind.card !== undefined) {
        expect(kind.card).toBe(template);
        expect(startFirstCard(url.search)).toBe(template);
      }
    },
  );

  it('makes at once where the link says what: a template or a blank', () => {
    expect(
      newDesignStartFirst('?template=blank-wireframe-browser&category=blank-pages'),
    ).toBeNull();
    expect(newDesignStartFirst('?start=blank&category=blank-pages')).toBeNull();
    expect(newDesignStartFirst('')).toBeNull();
  });
});

// The welcome's Start step links straight to the item a kind makes (liveworkspace/docs/specs/003-accounts/onboarding.md
// "Start"): this app's own /new must read that link as the template it names, one its catalogue has, and make it at once.
describe('the kind the welcome opens, made at once', () => {
  const kinds = WORK_KINDS.livesite.filter((k) => k.makes);
  it('has one', () => expect(kinds.length).toBeGreaterThan(0));
  it.each(kinds.map((k) => [k.label, k] as const))(
    '%s makes its template through /new',
    (_label, kind) => {
      const href = defaultStartHref('livesite')('livesite', workKindMakeQuery(kind)!)!;
      const url = new URL(href, 'https://www.example.app');
      expect(url.pathname).toBe('/new');
      const made = kind.makes!;
      expect(newDesignKind(url.search)).toBe('template' in made ? made.template : null);
      // What it makes is the template the kind stands for.
      expect('template' in made ? made.template : null).toBe(STANDS_FOR[kind.id]);
      expect(newDesignStartFirst(url.search)).toBeNull();
    },
  );
});
