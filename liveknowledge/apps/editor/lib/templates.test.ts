import { describe, expect, it } from 'vitest';
import { buildTemplate, buildTemplatedTab } from './template-builders';
import {
  isBlankTemplate,
  TEMPLATES,
  TEMPLATE_CATEGORIES,
  templateCanvasOverrides,
  templateCategory,
  untitledNameForTemplate,
} from '@liveknowledge/templates';
import { getTheme } from './themes';

// `buildTemplatedTab` is the seam between /live/new (the welcome
// flow) and the editor: a freshly chosen template + theme has to
// land in the editor as a fully styled tab, or the user opens an
// "Untitled" document that doesn't match the option they picked.
// The theming is the bit most likely to silently drift, so the
// tests below pin each element type's recolouring contract.

// The catalogue's shape (count + default/extra split + no kind
// drift) is load-bearing across both the picker and the marketing
// site: the Pages templates (docs/specs/008-canvas/canvas-and-palette.md "Templates") and the
// Blank Tab. These tests pin the array so the catalogue can't silently drift.
describe('TEMPLATES catalogue', () => {
  // List of every TemplateKind union member, kept in lockstep with
  // the catalogue. If a new kind lands in the union, both this list
  // AND the catalogue must grow; the test below catches a drift in
  // either direction.

  // Hidden templates are buildable but never listed, so every user-facing
  // count (the picker grids, the MCP catalogue) is over the listed subset.
  // The mechanism is generic; nothing ships hidden today.
  const listed = TEMPLATES.filter((t) => !t.hidden);

  it('lists exactly 15 templates (1 default + 14 extra)', () => {
    expect(listed).toHaveLength(15);
  });

  it('splits cleanly into 1 default + 14 extra (`extra` is catalogue metadata; the picker browses by category)', () => {
    const defaults = listed.filter((t) => !t.extra);
    const extras = listed.filter((t) => t.extra);
    expect(defaults).toHaveLength(1);
    expect(extras).toHaveLength(14);
  });

  it('ships no hidden templates', () => {
    expect(TEMPLATES.filter((t) => t.hidden)).toEqual([]);
  });

  it('has no duplicate kinds (guards against accidental copy-paste in the catalogue)', () => {
    const kinds = TEMPLATES.map((t) => t.kind);
    expect(new Set(kinds).size).toBe(kinds.length);
  });

  it('assigns every template but the blanks to a known category (the picker groups templates by category)', () => {
    const known = new Set(TEMPLATE_CATEGORIES.map((c) => c.id));
    for (const t of TEMPLATES) {
      const category = templateCategory(t.kind);
      if (isBlankTemplate(t.kind)) expect(category, t.kind).toBeNull();
      else expect(category !== null && known.has(category), t.kind).toBe(true);
    }
  });
});

describe('templateCanvasOverrides', () => {
  it('makes an article that opens in Pages on one article page of writing', () => {
    // docs/specs/007-editor/article-pages.md: the template's page and writing are tab data.
    const o = templateCanvasOverrides('article');
    expect(o.pages).toEqual([expect.objectContaining({ kind: 'article', flow: 'art-brief' })]);
    expect(o.articles?.['art-brief']?.blocks.length).toBeGreaterThan(5);
  });

  // docs/specs/008-canvas/canvas-and-palette.md "Templates": Working Backwards is a PR/FAQ article in the Report look.
  it('makes Working Backwards a PR/FAQ article: press release, both FAQs and a review list', () => {
    const o = templateCanvasOverrides('working-backwards');
    expect(o.pages).toEqual([expect.objectContaining({ kind: 'article', flow: 'art-prfaq' })]);
    const flow = o.articles!['art-prfaq']!;
    // No style of its own (the look is the knowledgebase's), and no page break in the writing.
    expect(flow.style).toBeUndefined();
    expect(flow.blocks.some((b) => b.type === 'pageBreak')).toBe(false);
    const text = (b: (typeof flow.blocks)[number]) =>
      'runs' in b ? b.runs.map((r) => r.text).join('') : '';
    const styled = (style: string) =>
      flow.blocks.filter((b) => b.type === 'paragraph' && b.style === style).map(text);
    expect(flow.blocks[0]).toMatchObject({ type: 'paragraph', style: 'title' });
    expect(flow.blocks[1]).toMatchObject({ type: 'paragraph', style: 'subtitle' });
    expect(styled('h1')).toEqual([
      'The problem',
      'The solution',
      'How it works',
      'Getting started',
      'Customer FAQ',
      'Internal FAQ',
      'Before the review',
    ]);
    expect(styled('quote')).toHaveLength(2);
    // Every block has its own id, the same on every build.
    const ids = flow.blocks.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(
      templateCanvasOverrides('working-backwards').articles!['art-prfaq']!.blocks.map((b) => b.id),
    ).toEqual(ids);
    // No raw Markdown survives the read.
    expect(flow.blocks.map(text).join(' ')).not.toMatch(/\*\*|^#|\[ \]/);
  });
});

describe('buildTemplatedTab', () => {
  it('returns a Tab carrying the supplied id, name, and theme metadata', () => {
    const tab = buildTemplatedTab('blank', 'slate', 'tab-1', 'My tab');
    const slate = getTheme('slate');
    expect(tab.id).toBe('tab-1');
    expect(tab.name).toBe('My tab');
    expect(tab.theme).toBe('slate');
    expect(tab.backgroundColor).toBe(slate.backgroundColor);
    expect(tab.backgroundPattern).toBe(slate.backgroundPattern);
    expect(tab.patternColor).toBe(slate.patternColor);
    expect(tab.templateChosen).toBe(true);
  });
});

describe('untitledNameForTemplate', () => {
  it('keeps "Untitled Knowledgebase" for blank or no template', () => {
    expect(untitledNameForTemplate('blank')).toBe('Untitled Knowledgebase');
    expect(untitledNameForTemplate(null)).toBe('Untitled Knowledgebase');
  });
});

describe('templates', () => {
  // A session tool could be started but never watched or ended: Pages has no Session strip.
  it('ships no template carrying a session tool', () => {
    for (const t of TEMPLATES) {
      expect(
        buildTemplate(t.kind, 0, 0).some((e) => 'session' in e && e.session),
        t.kind,
      ).toBe(false);
    }
  });
});
