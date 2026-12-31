import { describe, expect, it } from 'vitest';
import { COMPARED_TOOLS, comparedTools } from './directory';
import { COMPETITOR_LOOK } from './looks';

describe('COMPARED_TOOLS', () => {
  const tools = Object.values(COMPARED_TOOLS).flat();

  it('names each tool once in an app, with a look of its own', () => {
    // A tool may be compared with two apps on different ground (Notion: liveplanner's boards, liveknowledge's wiki,
    // under slugs of their own), but never twice by one app, and the same tool always under one name.
    for (const [app, row] of Object.entries(COMPARED_TOOLS))
      expect(new Set(row.map((t) => t.slug)).size, app).toBe(row.length);
    const slugs = new Set(tools.map((t) => t.slug));
    for (const slug of slugs)
      expect(new Set(tools.filter((t) => t.slug === slug).map((t) => t.name)).size, slug).toBe(1);
    for (const t of tools) expect(COMPETITOR_LOOK[t.slug], t.slug).toBeDefined();
    expect(slugs.size).toBe(Object.keys(COMPETITOR_LOOK).length);
  });

  it('gives every tool a short job for its tile', () => {
    for (const t of tools) expect(t.job.length, t.slug).toBeLessThanOrEqual(24);
  });

  it('finds an app by its name, and none for an app with no comparisons', () => {
    expect(comparedTools('livedesign')?.map((t) => t.slug)).toEqual(['figma']);
    expect(comparedTools('livesites')?.map((t) => t.slug)).toEqual([
      'webflow',
      'framer',
      'squarespace',
      'wix',
    ]);
    expect(comparedTools('livepeople')?.map((t) => t.slug)).toEqual([
      'google-sheets',
      'google-docs',
      'fellow',
      'lattice',
      '15five',
    ]);
    expect(comparedTools('liveworkspace')).toBeNull();
  });
});
