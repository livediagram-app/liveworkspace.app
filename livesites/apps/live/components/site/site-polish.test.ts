// @vitest-environment jsdom
// The editor's polish pass (docs/specs/004-interface-design/site-editor.md): typing into the Design panel as one undo
// step, On Phone for a whole section, the dark preview and the toast a swap that hides content shows.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Tab } from '@livesites/design';
import { blankSite, buildSection, swapLayout } from '@livesites/templates/site';
import { DARK_CLASS, insertSection, type Site } from '@livesites/design/site';
import { makeLiveSiteEdit, resetLiveSiteEditForTests } from './useLiveSiteEdit';
import { mainRowOf } from './SiteDesignPanel';
import { framesDark, renderEditorPage } from './site-render-cache';
import { swapToastText } from './useSectionActions';

/** A history as the editor keeps one: the present, the undo steps, and the mark a live edit takes back. */
function fakeHistory(site: Site) {
  const h = {
    present: [{ id: 't1', site } as unknown as Tab],
    past: [] as Tab[][],
    marked: null as Tab[][] | null,
  };
  return {
    h,
    tabId: 't1',
    tickTabs: (fn: (tabs: Tab[]) => Tab[]) => {
      h.present = fn(h.present);
    },
    markCheckpoint: () => {
      h.past.push(h.present);
      h.marked = h.past;
    },
    cancelToCheckpoint: () => {
      h.present = h.past.pop()!;
    },
  };
}

const named = (name: string) => (s: Site) => ({ ...s, settings: { ...s.settings, name } });
const nameOf = (tabs: Tab[]) => (tabs[0] as unknown as { site: Site }).site.settings.name;

describe('typing into the Design panel', () => {
  beforeEach(() => resetLiveSiteEditForTests());

  it('changes the canvas with every keystroke and is one undo step', () => {
    const history = fakeHistory(blankSite('Before'));
    const live = makeLiveSiteEdit(history);
    for (const v of ['A', 'Ab', 'Abc']) live.change('name', named(v));
    expect(nameOf(history.h.present)).toBe('Abc');
    expect(history.h.past).toHaveLength(1);
    live.end('name', false);
    expect(nameOf(history.h.past[0]!)).not.toBe('Abc');
  });

  it('takes the step back when the field ends where it began, and on Escape', () => {
    const history = fakeHistory(blankSite('Before'));
    const live = makeLiveSiteEdit(history);
    const before = nameOf(history.h.present);
    live.change('name', named('X'));
    live.change('name', named(before));
    live.end('name', true);
    expect(history.h.past).toHaveLength(0);
    live.change('name', named('Y'));
    live.cancel('name');
    expect(nameOf(history.h.present)).toBe(before);
    expect(history.h.past).toHaveLength(0);
  });

  it('starts a new step when another field begins', () => {
    const history = fakeHistory(blankSite('Before'));
    const live = makeLiveSiteEdit(history);
    live.change('name', named('One'));
    live.change('title', named('Two'));
    expect(history.h.past).toHaveLength(2);
    // The first field's end is now no one's: it takes nothing back.
    live.end('name', true);
    expect(history.h.past).toHaveLength(2);
  });

  it('does nothing outside an editor', () => {
    const live = makeLiveSiteEdit({ tabId: null });
    expect(() => live.change('name', named('X'))).not.toThrow();
  });
});

describe('On Phone for a whole section', () => {
  it("finds the section's main row or grid", () => {
    const grid = buildSection('features.grid');
    expect(mainRowOf(grid.root)?.name).toBe('Items');
    const quote = buildSection('testimonials.single');
    const row = mainRowOf(quote.root);
    if (row) expect(row.props.direction).not.toBe('column');
  });
});

describe('the dark preview', () => {
  const site = blankSite('Test');
  const withMode = (darkMode: 'off' | 'system' | 'always'): Site => ({
    ...site,
    theme: { ...site.theme, darkMode },
  });

  it('draws the frames dark for Always, and for Off or Follow System when the switch says Dark', () => {
    expect(framesDark(withMode('off').theme, 'light')).toBe(false);
    expect(framesDark(withMode('off').theme, 'dark')).toBe(true);
    expect(framesDark(withMode('system').theme, 'light')).toBe(false);
    expect(framesDark(withMode('system').theme, 'dark')).toBe(true);
    expect(framesDark(withMode('always').theme, 'light')).toBe(true);
  });

  it('puts the dark class on the root and the editor rule in the shared CSS', () => {
    const s = withMode('system');
    const pageId = s.pages[0]!.id;
    expect(renderEditorPage(s, pageId, undefined, 'dark').open).toContain(DARK_CLASS);
    expect(renderEditorPage(s, pageId, undefined, 'light').open).not.toContain(DARK_CLASS);
    expect(renderEditorPage(s, pageId, undefined, 'light').shared).toContain(
      `.ls-site.${DARK_CLASS}`,
    );
    // With Off the frames can still preview the palette visitors would get (theme-studio.md "Preview").
    expect(renderEditorPage(withMode('off'), pageId, undefined, 'dark').open).toContain(DARK_CLASS);
    expect(renderEditorPage(withMode('off'), pageId, undefined, 'dark').shared).toContain(
      `.ls-site.${DARK_CLASS}`,
    );
  });
});

describe('the swap toast', () => {
  it('says what a layout with fewer places keeps hidden', () => {
    const site = insertSection(blankSite('Test'), 'x', buildSection('testimonials.cards'));
    const cards = site.sections.find((s) => s.variant === 'testimonials.cards')!;
    const single = swapLayout(cards, 'testimonials.single')!;
    expect(swapToastText(single)).toMatch(
      /^.+ keeps \d+ quotes? hidden\. Swap again to show them\.$/,
    );
    expect(swapToastText(cards)).toBeNull();
  });
});
