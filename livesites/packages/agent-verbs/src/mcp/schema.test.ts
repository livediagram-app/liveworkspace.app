import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { NAME_MAX_LENGTH } from '@livesites/design';
import {
  createSiteShape,
  createSiteTab,
  findSitesShape,
  readSiteShape,
  deleteSiteShape,
  renameSiteShape,
  styleSiteShape,
} from './schema';
import { MCP_TOOL_VERBS } from '../verbs/mcp-tools';
import { SERVER_INSTRUCTIONS } from './server-instructions';
import { findSitesOutput } from './output-schema';

describe('tool input shapes', () => {
  it('find: optional query, bounded limit', () => {
    const s = z.object(findSitesShape);
    expect(s.parse({}).query).toBeUndefined();
    expect(() => s.parse({ limit: 100 })).toThrow();
  });

  it('create: accepts a tabs[] of the one tab or a single tab alias', () => {
    const s = z.object(createSiteShape);
    expect(() => s.parse({ name: 'x', tabs: [] })).toThrow(); // min 1 when tabs is given
    const one = s.parse({
      name: 'x',
      tabs: [{ name: 'Overview', template: 'bakery' }],
    });
    expect(one.tabs).toHaveLength(1);
    // The `tab` alias (stale-cache compatibility) parses too.
    expect(s.parse({ name: 'x', tab: { name: 'a' } }).tab).toBeTruthy();
  });

  it('create: takes a known theme id and refuses an unknown one', () => {
    const c = z.object(createSiteShape);
    expect(c.parse({ name: 'x', tabs: [{}], theme: 'brand' }).theme).toBe('brand');
    expect(() => c.parse({ name: 'x', tabs: [{}], theme: 'Ocean' })).toThrow(/Unknown theme/);
    expect(() => c.parse({ name: 'x', tabs: [{ theme: 'nope' }] })).toThrow();
    expect(createSiteTab.parse({ theme: 'brand' }).theme).toBe('brand');
  });

  it('create: a tab may name a template, and takes no elements or layout', () => {
    const c = z.object(createSiteShape);
    const viaTemplate = c.parse({ name: 'x', tabs: [{ name: 'Board', template: 'logo-design' }] });
    expect(viaTemplate.tabs?.[0]?.template).toBe('logo-design');
    expect(Object.keys(createSiteTab.shape)).toEqual(['name', 'template', 'theme']);
    expect(Object.keys(createSiteShape)).not.toContain('layout');
    // Kind validity is a runtime check against the shared catalogue
    // (siteStartOf in tools.ts), not a schema enum, so an arbitrary
    // string still parses here.
    expect(c.parse({ name: 'x', tabs: [{ template: 'nope' }] }).tabs?.[0]?.template).toBe('nope');
  });

  // A site has one tab (docs/specs/015-api/mcp-server.md §4.3a): create_site takes one, and no tool renames or
  // deletes a tab on its own.
  it('create takes one tab; rename and delete take no tab', () => {
    const c = z.object(createSiteShape);
    expect(() => c.parse({ name: 'x', tabs: [{}, {}] })).toThrow();
    expect(Object.keys(renameSiteShape)).toEqual(['siteId', 'name']);
    expect(Object.keys(deleteSiteShape)).toEqual(['siteId']);
  });
});

// The name cap (docs/specs/006-site/name-length.md): the tools shorten a
// name with the shared truncateName, so what they report back is what the api
// stores, and the advertised JSON Schema states the cap.
describe('name fields', () => {
  const long = 'Quarterly platform migration plan for the payments team and friends';
  const capped = 'Quarterly platform migration plan for the payments team…';

  it('create shortens the site name and every tab name', () => {
    const parsed = z.object(createSiteShape).parse({
      name: long,
      tabs: [{ name: long }],
      tab: { name: long },
    });
    expect(parsed.name).toBe(capped);
    expect(parsed.tabs?.[0]?.name).toBe(capped);
    // The single-tab alias is checked by the tool against the same tab shape, which caps it alike.
    expect(createSiteTab.parse(parsed.tab).name).toBe(capped);
  });

  it('rename shortens the name', () => {
    expect(z.object(renameSiteShape).parse({ siteId: 'd', name: long }).name).toBe(capped);
  });

  it('leaves a fitting name as it is, whitespace collapsed', () => {
    expect(z.object(renameSiteShape).parse({ siteId: 'd', name: ' Q3\n plan ' }).name).toBe(
      'Q3 plan',
    );
  });

  it('rename still refuses an empty name', () => {
    expect(() => z.object(renameSiteShape).parse({ siteId: 'd', name: '' })).toThrow();
  });

  it('advertises the cap in the input JSON Schema', () => {
    for (const shape of [createSiteShape, renameSiteShape]) {
      const name = z.toJSONSchema(z.object(shape), { io: 'input' }).properties?.name;
      expect(typeof name === 'object' && name.type).toBe('string');
      expect(typeof name === 'object' && name.description).toContain(
        `at most ${NAME_MAX_LENGTH} characters`,
      );
    }
  });
});

describe('read_site', () => {
  it('takes the site and comments views, and no view of drawn elements', () => {
    const s = z.object(readSiteShape);
    expect(s.parse({ siteId: 'd', view: 'site', ref: 'header' }).ref).toBe('header');
    expect(s.parse({ siteId: 'd', view: 'comments', all: true }).view).toBe('comments');
    for (const gone of ['outline', 'graph', 'layout', 'show', 'find', 'pages', 'components'])
      expect(s.safeParse({ siteId: 'd', view: gone }).success, gone).toBe(false);
  });
});

// A model that loads the instructions alone must never reach for a tool or a format that is gone.
describe('what the server says of itself', () => {
  const words = [SERVER_INSTRUCTIONS, ...MCP_TOOL_VERBS.map((v) => v.description)].join('\n');

  it('names only tools it has', () => {
    const tools = new Set<string>(MCP_TOOL_VERBS.map((v) => v.mcp.tool));
    const named = SERVER_INSTRUCTIONS.match(/\b[a-z]+_[a-z_]+\b/g)!;
    expect(named.length).toBeGreaterThan(5);
    expect(named.filter((name) => !tools.has(name))).toEqual([]);
  });

  it('never teaches drawing', () => {
    expect(words).not.toMatch(/update_site|change_pages|change_components|iconId|elementIds/);
  });
});

describe('style_site', () => {
  it('takes a known font and refuses an unknown one, naming the fonts there are', () => {
    const s = z.object(styleSiteShape);
    expect(s.parse({ siteId: 'd', font: 'inter' }).font).toBe('inter');
    expect(s.parse({ siteId: 'd' }).font).toBeUndefined();
    const bad = s.safeParse({ siteId: 'd', font: 'comic' });
    expect(bad.success).toBe(false);
    expect(JSON.stringify(bad.error?.issues)).toContain('Unknown font. One of:');
  });
});

// find_sites answers one page of at most `limit`, so its count is the page's, never every match.
describe('find_sites count', () => {
  it('says it counts the page, not every match', () => {
    const text = findSitesOutput.count.description ?? '';
    expect(text).not.toBe('How many sites matched.');
    expect(text).toMatch(/at most the limit/);
  });
});
