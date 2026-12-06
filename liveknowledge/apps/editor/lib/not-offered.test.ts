// What liveknowledge does not offer (docs/specs/002-project-scope/not-in-liveknowledge.md): nothing here makes, lays
// out or presents a slide or an infographic, imports or exports PowerPoint, or sets up presenting.
import { describe, expect, it } from 'vitest';
import { TEMPLATES, isTemplateKind, templatePageKind } from '@liveknowledge/templates';
import { newKnowledgebasePageContent } from '@liveknowledge/document';
import { PAGES_FORMATS } from '@/components/dialogs/export-formats';
import { knowledgebaseStart } from '@/components/start/start-structure-items';
import { SETTINGS_CATEGORIES } from '@/components/dialogs/settings/settings-catalogue';
import { dropImportHint } from './drop-import-hint';
import { importFormatsFor } from './import-formats';

describe('what liveknowledge does not offer', () => {
  it('lists only templates of writing, and starts a knowledgebase from no slide, infographic or canvas', () => {
    for (const t of TEMPLATES) expect(templatePageKind(t.kind), t.kind).toBe('article');
    for (const kind of ['slide-deck', 'blank-slide-deck', 'blank-infographic', 'event-poster'])
      expect(isTemplateKind(kind), kind).toBe(false);
    const started = knowledgebaseStart({ describe: true }).groups.flatMap((g) => g.ids);
    expect(started.length).toBeGreaterThan(0);
    for (const id of started) expect(id).not.toMatch(/slide|infographic|canvas/);
  });

  it('imports and exports no PowerPoint', () => {
    const page = { elements: [], ...newKnowledgebasePageContent() };
    expect(importFormatsFor(page)).toEqual(['json', 'markdown', 'word']);
    expect(importFormatsFor({ elements: [] })).toEqual(['json', 'markdown', 'word']);
    expect(PAGES_FORMATS).not.toContain('pptx');
    expect(dropImportHint({ name: 'deck.pptx' })).toBeNull();
  });

  it('has no settings for presenting or for a list of paper pages', () => {
    expect(SETTINGS_CATEGORIES.map((c) => c.id)).not.toContain('presenting');
    const keys = SETTINGS_CATEGORIES.flatMap((c) => c.rows.map((r) => r.key));
    expect(keys).not.toContain('contentsPlacement');
    expect(keys.filter((k) => k.startsWith('presentation-'))).toEqual([]);
  });
});
