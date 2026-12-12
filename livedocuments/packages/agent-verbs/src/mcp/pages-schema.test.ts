import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { layoutCatalogueFor } from '@livedocuments/templates';
import { changePagesShape } from './pages-schema';

// docs/specs/024-agents/pages-for-agents.md "Layouts" (Work Tracker 1728): the change_pages schema lists each layout
// id with when to use it, so an agent picks a layout for the job its words do.
describe('the pages schema’s layouts', () => {
  const described = JSON.stringify(z.toJSONSchema(z.object(changePagesShape)));

  it('lists every slide and infographic layout with when to use it', () => {
    for (const kind of ['slide', 'infographic'] as const) {
      for (const l of layoutCatalogueFor(kind).layouts) {
        expect(described, l.id).toContain(JSON.stringify(`- ${l.id}: ${l.whenToUse}`).slice(1, -1));
      }
    }
  });

  it('names the Intro slides by what they open', () => {
    expect(described).toContain('- slide-cover: The first slide of a talk');
    expect(described).toContain('- slide-section-opener: Opens each part of a longer deck');
  });
});
