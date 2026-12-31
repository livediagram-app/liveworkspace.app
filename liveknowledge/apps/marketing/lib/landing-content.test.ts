import { describe, expect, it } from 'vitest';
import { getLandingSection, LANDING_SECTION_IDS, LANDING_SECTIONS } from './landing-content';

// docs/specs/019-marketing/marketing-site.md "Feature sections".
describe('the landing sections', () => {
  it('tell the story in order: pages, trust, courses, Ask, agents, import, the workspace', () => {
    expect(LANDING_SECTION_IDS).toEqual([
      'pages',
      'trust',
      'courses',
      'ask',
      'agents',
      'import',
      'workspace',
    ]);
    expect(LANDING_SECTIONS.map((s) => s.title)).toEqual([
      'Pages That Stay Organised',
      'Trust Built Into Every Page',
      'Know Your Policies Landed',
      'Ask, With Sources',
      'The Knowledgebase Your Agents Read',
      'Bring Everything With You',
      'Part of liveworkspace',
    ]);
  });

  it('give every section its own art, two or three sentences and three points', () => {
    for (const s of LANDING_SECTIONS) {
      expect(s.art, s.id).toBeTruthy();
      const sentences = s.description.split(/(?<=[.?!])\s+/).filter(Boolean);
      expect(sentences.length, s.id).toBeGreaterThanOrEqual(2);
      expect(sentences.length, s.id).toBeLessThanOrEqual(3);
      expect(s.points, s.id).toHaveLength(3);
      expect(new Set(s.points).size).toBe(3);
    }
  });

  it('never use an em dash', () => {
    for (const s of LANDING_SECTIONS) {
      for (const text of [s.label, s.title, s.description, ...s.points]) {
        expect(text, s.id).not.toMatch(/—/);
      }
    }
  });

  it('say what Ask runs on wherever Ask is sold', () => {
    expect(getLandingSection('ask')!.description).toMatch(
      /built-in AI, included, or a Claude or OpenAI key you add/,
    );
    expect(getLandingSection('ask')!.description).toMatch(/does not guess/);
  });

  // Work Tracker 1873: the Courses beat (Landing L1) was specified with Courses but never built, and nothing noticed.
  // The order test above pins its id; this pins what it must say and where it leads.
  it('keep the Courses beat, naming the MCP server and the CLI, with its page’s cards on the Courses help', () => {
    const courses = getLandingSection('courses')!;
    expect(courses.label).toBe('Courses');
    const words = [courses.description, ...courses.points].join(' ');
    expect(words).toMatch(/MCP server/);
    expect(words).toMatch(/\bCLI\b|command line/);
    expect(words).toMatch(/only people answer/);
    const help = new Set(courses.items.map((i) => i.href));
    for (const slug of [
      'building-a-course',
      'taking-a-course',
      'course-question-styles',
      'assigning-a-course',
      'courses-for-agents',
    ])
      expect(help).toContain(`/help/knowledgebase/${slug}/`);
  });

  it('find a section by id, else undefined', () => {
    expect(getLandingSection('trust')?.label).toBe('Verification');
    expect(getLandingSection('slides')).toBeUndefined();
  });
});

// docs/specs/019-marketing/marketing-site.md "Feature pages".
describe('the feature pages', () => {
  it('give each section six to nine illustrated cards, each with a help link', () => {
    for (const s of LANDING_SECTIONS) {
      expect(s.items.length, s.id).toBeGreaterThanOrEqual(6);
      expect(s.items.length, s.id).toBeLessThanOrEqual(9);
      for (const item of s.items) {
        expect(item.art, item.title).toBeTruthy();
        expect(item.href, item.title).toMatch(/^\/help\/[a-z-]+\/[a-z0-9-]+\/$/);
      }
    }
  });

  it('give each page a meta description a search result shows whole', () => {
    for (const s of LANDING_SECTIONS) {
      expect(s.metaDescription.length, s.id).toBeGreaterThanOrEqual(50);
      expect(s.metaDescription.length, s.id).toBeLessThanOrEqual(160);
    }
  });

  it('keep every card title unique on its page, so its anchor is', () => {
    for (const s of LANDING_SECTIONS) {
      const titles = s.items.map((i) => i.title);
      expect(new Set(titles).size, s.id).toBe(titles.length);
    }
  });

  it('sell the features shipped since launch, each on its own card', () => {
    const titles = LANDING_SECTIONS.flatMap((s) => s.items.map((i) => i.title));
    for (const t of [
      'Labels Across the Tree',
      'Watch a Page',
      'Required Reading',
      'Ask Across Your Apps',
      'AI Editing',
      'Publish to the Web',
      'Automations',
    ]) {
      expect(titles).toContain(t);
    }
  });

  it('never say an agent cannot change a verified page, since AI Editing can allow it', () => {
    const text = LANDING_SECTIONS.flatMap((s) => [
      s.description,
      ...s.items.map((i) => i.description),
    ]);
    for (const t of text) expect(t).not.toMatch(/never on a Verified/);
  });

  it('carry the cards the hero’s Notion and Confluence marks link to', () => {
    const titles = getLandingSection('import')!.items.map((i) => i.title);
    expect(titles).toContain('From Notion');
    expect(titles).toContain('From Confluence');
  });
});
