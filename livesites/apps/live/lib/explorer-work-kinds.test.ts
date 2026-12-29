// @vitest-environment jsdom
// Home's hero pictures livesites's kinds (docs/specs/013-workspace/explorer-home.md). livesites has no start-first picker
// (docs/specs/007-editor/new-design-route.md "Start first"): a tile's `/new?category=` link makes the site at once,
// and its tab's Start a Site is the start, so no tile lands on livedesign's page picker.
import {
  WORK_KINDS,
  defaultStartHref,
  workKindMakeQuery,
  workKindQuery,
} from '@liveworkspace/explorer';
import { describe, expect, it } from 'vitest';
import type { TemplateKind } from '@livesites/templates';
import { newDesignKind, newDesignStartsBlank } from './new-design-params';

// The template each kind stands for: a blank website first, then a site template for each of what people most often
// build (livesites/docs/specs/016-platform/platform-registration.md "Explorer").
const STANDS_FOR: Readonly<Record<string, TemplateKind>> = {
  website: 'blank-wireframe-browser',
  'landing-page': 'wireframe-website',
  portfolio: 'wireframe-portfolio',
  blog: 'wireframe-blog',
};

describe("livesites's kinds on Home's hero", () => {
  it('are Website, Landing Page, Portfolio and Blog, in that order', () => {
    expect(WORK_KINDS.livesites.map((k) => k.label)).toEqual([
      'Website',
      'Landing Page',
      'Portfolio',
      'Blog',
    ]);
    expect(WORK_KINDS.livesites.map((k) => k.id)).toEqual(Object.keys(STANDS_FOR));
  });

  it.each(WORK_KINDS.livesites.map((k) => [k.label, k] as const))(
    '%s goes to /new, which makes a site whose start is Start a Site',
    (_label, kind) => {
      expect(kind.mode).toBeUndefined();
      const href = defaultStartHref('livesites')('livesites', workKindQuery(kind))!;
      const url = new URL(href, 'https://www.livesites.app');
      expect(url.pathname).toBe('/new');
      // No template and no blank: the new tab opens on Start a Site (new-design-content.ts).
      expect(newDesignKind(url.search)).toBeNull();
      expect(newDesignStartsBlank(url.search)).toBe(false);
    },
  );
});

// The welcome's Start step links straight to the item a kind makes (liveworkspace/docs/specs/003-accounts/onboarding.md
// "Start"): this app's own /new must read that link as the template it names, one its catalogue has, and make it at once.
describe('the kind the welcome opens, made at once', () => {
  const kinds = WORK_KINDS.livesites.filter((k) => k.makes);
  it('has one', () => expect(kinds.length).toBeGreaterThan(0));
  it.each(kinds.map((k) => [k.label, k] as const))(
    '%s makes its template through /new',
    (_label, kind) => {
      const href = defaultStartHref('livesites')('livesites', workKindMakeQuery(kind)!)!;
      const url = new URL(href, 'https://www.example.app');
      expect(url.pathname).toBe('/new');
      const made = kind.makes!;
      expect(newDesignKind(url.search)).toBe('template' in made ? made.template : null);
      // What it makes is the template the kind stands for.
      expect('template' in made ? made.template : null).toBe(STANDS_FOR[kind.id]);
    },
  );
});
