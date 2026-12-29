import { describe, expect, it } from 'vitest';
import { isValidTab, parseStrokePoints } from '@livesites/design';
import {
  buildTemplateTab,
  buildTemplateTabs,
  resolveTemplate,
  templateTabName,
  validTemplateKinds,
} from './template-tab';
import { TEMPLATES } from './templates';
import { templateCatalogue } from './template-catalogue';

// What the MCP writes from a template must be a tab the api accepts, any strokes packed
// (docs/specs/006-design/stroke-points.md), opening in Pages.
describe('buildTemplateTab', () => {
  it('builds every template as a valid tab opening in Pages, with packed strokes', () => {
    for (const { kind } of TEMPLATES) {
      const tab = buildTemplateTab(`tab-${kind}`, kind, kind);
      expect(isValidTab(tab), kind).toBe(true);
      expect(tab.opensIn, kind).toBe('pages');
      expect(tab.templateChosen, kind).toBe(true);
      for (const el of tab.elements) {
        if (el.type !== 'freehand') continue;
        expect(parseStrokePoints(el.packedPoints).ok, kind).toBe(true);
      }
    }
  });

  // Blank Tab opens on the one unchosen page every new Pages tab starts on.
  it('opens every other template on pages of its own', () => {
    for (const { kind } of TEMPLATES) {
      if (kind === 'blank') continue;
      expect(buildTemplateTab('t', kind, kind).pages?.length, kind).toBeGreaterThan(0);
    }
  });
});

describe('resolveTemplate', () => {
  it('resolves a catalogue kind and refuses an unknown one', () => {
    expect(resolveTemplate('wireframe-blog')).toBe('wireframe-blog');
    expect(resolveTemplate('slide-deck')).toBeNull();
    // A retired kind resolves to its replacement.
    expect(resolveTemplate('browser-wireframe')).toBe('wireframe-website');
    expect(resolveTemplate('nope')).toBeNull();
  });

  it('lists every kind an agent may build for the refusal, as the catalogue does', () => {
    expect(validTemplateKinds().split(', ')).toEqual(
      templateCatalogue().templates.map((t) => t.kind),
    );
  });
});

describe('buildTemplateTabs', () => {
  it('makes exactly buildTemplateTab’s one tab for every template', () => {
    const newId = () => 'never';
    // Element ids are fresh each build: compare everything else.
    const shape = (tab: ReturnType<typeof buildTemplateTab>) => ({
      ...tab,
      elements: tab.elements.map(({ id: _id, ...rest }) => rest.type),
    });
    // Not an article's: its writing's block ids are fresh each build too.
    for (const kind of [
      'blank',
      'blank-wireframe-browser',
      'wireframe-portfolio',
      'wireframe-website',
    ] as const) {
      const tabs = buildTemplateTabs({ id: 's', name: 'Mine' }, kind, newId);
      expect(tabs.map(shape), kind).toEqual([shape(buildTemplateTab('s', 'Mine', kind))]);
    }
  });
});

describe('templateTabName', () => {
  it('takes the name given, else Tab 1', () => {
    expect(templateTabName('Pitch', 'wireframe-portfolio')).toBe('Pitch');
    expect(templateTabName(undefined, 'wireframe-portfolio')).toBe('Tab 1');
    expect(templateTabName('  ', 'wireframe-website')).toBe('Tab 1');
  });
});
