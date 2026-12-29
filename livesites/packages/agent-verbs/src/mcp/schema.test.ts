import { siteStartOf } from '@livesites/templates/site';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { NAME_MAX_LENGTH } from '@livesites/design';
import {
  createSiteShape,
  createSiteTab,
  elementSchemaDoc,
  findSitesShape,
  readSiteShape,
  deleteSiteShape,
  renameSiteShape,
  SERVER_INSTRUCTIONS,
  styleSiteShape,
  updateSiteShape,
} from './schema';
import { resolveTemplate } from '@livesites/templates';
import { changeComponentsShape } from './components-schema';
import { findSitesOutput } from './output-schema';

describe('elementSchemaDoc', () => {
  it('lists element types, the pinned-arrow convention, and the no-colour rule', () => {
    const doc = elementSchemaDoc();
    expect(doc).toContain('shape');
    expect(doc).toContain('arrow');
    expect(doc).toContain('pinned');
    expect(doc).toContain('"e"'.replace(/"/g, '')); // anchor 'e' from packages/design
    expect(doc).toContain('Do NOT set colours');
  });

  // docs/specs/008-canvas/canvas-and-palette.md "Text styles": the palette's own table, read out for an agent.
  it("names the palette's text styles in the sizes and weights the editor places them", () => {
    const doc = elementSchemaDoc();
    const styles = [
      'Title 40 bold',
      'Heading 32 bold',
      'Paragraph 16',
      'Quote 20 italic',
      'Caption 12',
    ];
    for (const style of styles) expect(doc).toContain(style);
  });

  // docs/specs/015-api/mcp-server.md "Screen links".
  it('names screen links, back links and their transitions', () => {
    const doc = elementSchemaDoc();
    expect(doc).toContain('{ "kind": "page", "pageId", "transition"? }');
    expect(doc).toContain('{ "kind": "back", "transition"? }');
    expect(doc).toContain('instant, slide, dissolve');
  });
});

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
      tabs: [{ name: 'Overview', elements: [{ id: 'a', type: 'shape' }] }],
    });
    expect(one.tabs).toHaveLength(1);
    // The `tab` alias (stale-cache compatibility) parses too.
    expect(s.parse({ name: 'x', tab: { name: 'a', elements: [] } }).tab).toBeTruthy();
  });

  it('create: takes a known theme id and refuses an unknown one', () => {
    const c = z.object(createSiteShape);
    expect(c.parse({ name: 'x', tabs: [{ elements: [] }], theme: 'brand' }).theme).toBe('brand');
    expect(() => c.parse({ name: 'x', tabs: [{ elements: [] }], theme: 'Ocean' })).toThrow(
      /Unknown theme/,
    );
    expect(() => c.parse({ name: 'x', tabs: [{ elements: [], theme: 'nope' }] })).toThrow();
    expect(createSiteTab.parse({ theme: 'brand' }).theme).toBe('brand');
  });

  it('create: a tab may pass template instead of elements', () => {
    const c = z.object(createSiteShape);
    const viaTemplate = c.parse({ name: 'x', tabs: [{ name: 'Board', template: 'logo-design' }] });
    expect(viaTemplate.tabs?.[0]?.template).toBe('logo-design');
    expect(viaTemplate.tabs?.[0]?.elements).toBeUndefined();
    // Kind validity is a runtime check against the shared catalogue
    // (resolveTemplate in tools.ts), not a schema enum, so an arbitrary
    // string still parses here.
    expect(c.parse({ name: 'x', tabs: [{ template: 'nope' }] }).tabs?.[0]?.template).toBe('nope');
  });

  // A site has one tab (docs/specs/015-api/mcp-server.md §4.3a): create_site takes one, and no tool renames or
  // deletes a tab on its own.
  it('create takes one tab; rename and delete take no tab', () => {
    const c = z.object(createSiteShape);
    expect(() => c.parse({ name: 'x', tabs: [{ elements: [] }, { elements: [] }] })).toThrow();
    expect(Object.keys(renameSiteShape)).toEqual(['siteId', 'name']);
    expect(Object.keys(deleteSiteShape)).toEqual(['siteId']);
  });

  it('update: mode enum + optional ops', () => {
    const s = z.object(updateSiteShape);
    expect(() => s.parse({ siteId: 'd', mode: 'nope' })).toThrow();
    const ok = s.parse({
      siteId: 'd',
      mode: 'ops',
      ops: [{ op: 'remove', elementId: 'x' }],
    });
    expect(ok.mode).toBe('ops');
  });

  it('create/update accept an optional layout enum', () => {
    const c = z.object(createSiteShape);
    expect(
      c.parse({ name: 'x', tabs: [{ name: 't', elements: [] }], layout: 'preserve' }).layout,
    ).toBe('preserve');
    expect(() =>
      c.parse({ name: 'x', tabs: [{ name: 't', elements: [] }], layout: 'nope' }),
    ).toThrow();
    const u = z.object(updateSiteShape);
    expect(u.parse({ siteId: 'd', mode: 'replace', elements: [], layout: 'auto' }).layout).toBe(
      'auto',
    );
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
      tabs: [{ name: long, elements: [] }],
      tab: { name: long, elements: [] },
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

// The benchmark's F1: the instructions once gave "retro" as an example, and models passed it as a template kind.
describe('SERVER_INSTRUCTIONS template examples', () => {
  // A template makes a site (docs/specs/030-site/section-library.md "The fork's template kinds"): each "<kind> makes
  // <site>" it names is a kind create_site takes, mapped to that site.
  it('names only kinds create_site takes, each with the site it makes', () => {
    const pairs = [
      ...SERVER_INSTRUCTIONS.matchAll(/(wireframe-[a-z-]+) (?:makes )?([a-z]+)[,;)]/g),
    ];
    expect(pairs.length).toBeGreaterThan(2);
    for (const [, kind, site] of pairs) {
      expect(resolveTemplate(kind!), kind).not.toBeNull();
      const start = siteStartOf(kind);
      expect(start && 'template' in start ? start.template.id : null, kind).toBe(site);
    }
  });
});

describe('change_components', () => {
  it('takes make, patch or detach, each bounded', () => {
    const s = z.object(changeComponentsShape);
    expect(s.parse({ siteId: 'd', make: { elementIds: ['a'] } }).make?.elementIds).toEqual(['a']);
    expect(() => s.parse({ siteId: 'd', make: { elementIds: [] } })).toThrow();
    expect(s.parse({ siteId: 'd', patch: { componentId: 'c', remove: ['x'] } }).patch).toEqual({
      componentId: 'c',
      remove: ['x'],
    });
    expect(() => s.parse({ siteId: 'd', detach: { instance: '' } })).toThrow();
  });

  it('read_site takes the components view, and the element format names instances', () => {
    expect(z.object(readSiteShape).parse({ siteId: 'd', view: 'components' }).view).toBe(
      'components',
    );
    expect(elementSchemaDoc()).toContain('shape "instance"');
    expect(updateSiteShape.edits.description).toContain('detach <instance>');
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

// docs/specs/024-agents/agent-changesets.md "The MCP server": the base's fingerprints come from the tool's own read at
// call time, so a person's change since read_site is overwritten on the fields the ops set. The description the
// model reads must say so, never promise a conflict that is not raised.
describe('update_site rev', () => {
  it('says what a stale rev does, without promising a conflict', () => {
    const text = updateSiteShape.rev.description ?? '';
    expect(text).not.toMatch(/conflict/i);
    expect(text).toMatch(/kept on every field the ops do not set/);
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
