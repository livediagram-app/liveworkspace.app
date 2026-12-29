// Every word the CLI's verbs, guides and skill give an agent calls the item a site (docs/specs/015-api/cli.md
// "Principles": "Its words are a site's"). The MCP's tools are held by apps/mcp/src/site-words.test.ts, the CLI's
// help by apps/cli/src/help/help.test.ts.
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { RESOURCES, VERBS } from './catalogue';
import { GUIDE_TOPICS } from './guides';
import { renderSkill } from './skill';
import { itemAsDesign } from './site-words';

const found = (texts: Record<string, string>) =>
  Object.entries(texts).flatMap(([where, text]) => itemAsDesign(text).map((w) => `${where}: ${w}`));

describe('the CLI says site', () => {
  it('in every verb: its summary, description, flags, examples and what it prints', () => {
    const texts: Record<string, string> = {};
    for (const verb of VERBS) {
      texts[`${verb.id} summary`] = verb.summary;
      texts[`${verb.id} description`] = verb.description;
      texts[`${verb.id} input`] = JSON.stringify(z.toJSONSchema(verb.input, { io: 'input' }));
      if (verb.cli) {
        texts[`${verb.id} examples`] = verb.cli.examples.join('\n');
        texts[`${verb.id} prints`] = verb.cli.prints;
      }
    }
    expect(found(texts)).toEqual([]);
  });

  it('in the resources, the guides and the skill', () => {
    const texts: Record<string, string> = { skill: renderSkill() };
    for (const r of RESOURCES) texts[`resource ${r.name}`] = r.summary;
    for (const [topic, text] of Object.entries(GUIDE_TOPICS))
      texts[`guide ${topic}`] = `${text.summary}
${text.text}`;
    expect(found(texts)).toEqual([]);
  });

  it('names the item resource site, keeping doc as its alias', async () => {
    const { RESOURCE_ALIASES } = await import('./catalogue');
    expect(RESOURCES[0]!.name).toBe('site');
    expect(RESOURCE_ALIASES).toMatchObject({ doc: 'site' });
    expect(RESOURCE_ALIASES).not.toHaveProperty('design');
    expect(VERBS.filter((v) => v.id.startsWith('design.'))).toEqual([]);
  });
});

describe('the guard', () => {
  it('catches design and document as the item', () => {
    expect(itemAsDesign('Rename a design or its tab')).toEqual(['Rename a design']);
    expect(itemAsDesign('List the designs in the Trash')).toEqual(['the designs']);
    expect(itemAsDesign("The design's tabs")).toEqual(['The design']);
    expect(itemAsDesign('find one: livesites design ls')).toEqual(['livesites design']);
    expect(itemAsDesign('Delete this document')).toEqual(['this document']);
  });

  it('leaves the contract alone', () => {
    expect(itemAsDesign('find_sites lists them; create_site makes one')).toEqual([]);
    expect(itemAsDesign('The site (siteId from find_sites)')).toEqual([]);
    expect(itemAsDesign('POST /api/sites/<id>/share at /site/shared?s=')).toEqual([]);
    expect(itemAsDesign('archived: Always "design".')).toEqual([]);
    expect(itemAsDesign('Design rules for pages that read well')).toEqual([]);
  });

  it('reads a code word whole, wherever its design part sits, and a quoted literal', () => {
    expect(itemAsDesign('see a-b.c/x_design-y and the designs')).toEqual(['the designs']);
    expect(itemAsDesign('pass siteFor or “designs” to the designs')).toEqual(['the designs']);
    expect(itemAsDesign('the design-y and the design.')).toEqual(['the design']);
  });

  it('stays linear on a long run of code characters', () => {
    const hyphens = `the ${'-'.repeat(50_000)} designs`;
    let words: string[] = [];
    expect(cpuMsOf(() => (words = itemAsDesign(hyphens)))).toBeLessThan(cpuBudgetMs(50));
    expect(words).toEqual(['designs']);
  });
});
