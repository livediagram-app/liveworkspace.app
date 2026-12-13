import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { LAYOUT_CATEGORIES, layoutCatalogueFor } from '@livedocuments/templates';
import { changePagesShape, listLayoutsOutput, listLayoutsShape } from './pages-schema';

// docs/specs/024-agents/pages-for-agents.md "Layouts" (Work Tracker 1767): the change_pages schema names the layout
// categories, each with its job, and no layout; list_layouts gives one category's layouts with when to use each.
describe('the pages schema’s layouts', () => {
  const described = JSON.stringify(z.toJSONSchema(z.object(changePagesShape)));

  it('names every category with its job, and points at list_layouts', () => {
    for (const c of LAYOUT_CATEGORIES) expect(described, c.id).toContain(`- ${c.id}: ${c.job}`);
    expect(described).toContain('list_layouts {kind, category}');
  });

  it('carries no layout’s when-to-use line, so a new layout never grows the tool list', () => {
    for (const kind of ['slide', 'infographic'] as const) {
      for (const l of layoutCatalogueFor(kind).layouts) {
        expect(described, l.id).not.toContain(JSON.stringify(l.whenToUse).slice(1, -1));
      }
    }
  });

  it('asks list_layouts for a kind and one of the eleven categories', () => {
    const input = z.object(listLayoutsShape);
    expect(input.safeParse({ kind: 'slide', category: 'intro' }).success).toBe(true);
    expect(input.safeParse({ kind: 'article', category: 'intro' }).success).toBe(false);
    expect(input.safeParse({ kind: 'slide', category: 'Intro' }).success).toBe(false);
    expect(Object.keys(listLayoutsOutput)).toEqual(['kind', 'category', 'label', 'job', 'layouts']);
  });
});
