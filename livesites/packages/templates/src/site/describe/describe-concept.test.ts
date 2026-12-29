// A Concept Graphic from AI (docs/specs/030-site/site-ai.md "Describe a New One's section", "Build with AI's page"):
// the graphics are in both prompts, their rows are read as stored rows are and bounded by the graphic, and a built
// page never takes a graphic the reply wrote no rows for.
import { describe, expect, it } from 'vitest';
import { CONCEPT_GRAPHICS } from '@livesites/design/site';
import { SITE_TEMPLATES, buildSection, buildSiteFromTemplate } from '../index';
import { conceptForGraphic, conceptLibraryLine, conceptOfReply } from './describe-concept';
import { describePageSystem, pageSections, parseDescribedPage } from './describe-page';
import { describePrompt, parseDescribed } from './describe-section';
import { contentOf } from './describe-site';

const site = buildSiteFromTemplate(SITE_TEMPLATES[0]!);

describe('Concept Graphics from AI', () => {
  it('lists every graphic with its rows’ bounds in both prompts', () => {
    const line = conceptLibraryLine();
    for (const g of CONCEPT_GRAPHICS) expect(line).toContain(`${g.id} "${g.name}"`);
    expect(line).toContain('concept.pyramid "Pyramid" (2 to 6 rows)');
    expect(line).toContain('concept.funnel "Funnel" (2 to 6 rows, a note each)');
    expect(line).toContain('concept.hub "Hub and Spoke" (3 to 8 rows, a centre label)');
    expect(describePrompt('our process').system).toContain(line);
    expect(describePrompt('our process').system).toContain('"concept"?: { "rows"');
    expect(describePageSystem()).toContain(line);
    expect(describePageSystem()).toContain('"concept": {"rows"');
  });

  it('reads rows as stored rows are: capped, only those with a label', () => {
    expect(conceptOfReply(undefined)).toBeUndefined();
    expect(conceptOfReply({ rows: [{ label: '  ' }, 'x'] })).toBeUndefined();
    const read = conceptOfReply({
      label: ' The   hub ',
      rows: [{ label: 'x'.repeat(90), note: 'n'.repeat(50) }, { label: '' }, { label: 'Two' }],
    })!;
    expect(read.label).toBe('The hub');
    expect(read.rows).toHaveLength(2);
    expect(read.rows[0]!.label).toHaveLength(60);
    expect(read.rows[0]!.note).toHaveLength(40);
    expect(contentOf({ heading: 'H', concept: { rows: [{ label: 'A' }] } }).concept).toEqual({
      rows: [{ label: 'A' }],
    });
  });

  it('bounds rows by the graphic: its most kept, fewer than its fewest none', () => {
    const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ label: `R${i}` }));
    expect(conceptForGraphic('concept.pyramid', { rows: rows(8) })!.rows).toHaveLength(6);
    expect(conceptForGraphic('concept.cycle', { rows: rows(2) })).toBeUndefined();
    expect(conceptForGraphic('concept.cycle', undefined)).toBeUndefined();
  });

  it('builds a described Concept Graphic with its rows, guarded; too few draw the sample’s', () => {
    const reply = JSON.stringify({
      kind: 'concept',
      variant: 'concept.funnel',
      content: {
        heading: 'Where our enquiries go',
        concept: {
          rows: [
            { label: 'Visitors', note: '£500' },
            { label: 'Bookings', note: '40' },
          ],
        },
      },
    });
    const out = parseDescribed(reply, 'a funnel of our enquiries')!;
    expect(out.variant).toBe('concept.funnel');
    expect(out.content.concept!.rows[0]).toEqual({ label: 'Visitors', note: 'Your price' });
    expect(buildSection(out.variant, out.content).concept).toEqual(out.content.concept);
    const few = parseDescribed(
      JSON.stringify({
        variant: 'concept.cycle',
        content: { concept: { rows: [{ label: 'A' }] } },
      }),
    )!;
    expect(few.content.concept).toBeUndefined();
    expect(buildSection(few.variant, few.content).concept!.rows.length).toBeGreaterThan(1);
    // Rows on another kind are not kept.
    const hero = parseDescribed(
      JSON.stringify({ variant: 'hero.split', content: { concept: { rows: [{ label: 'A' }] } } }),
    )!;
    expect(hero.content.concept).toBeUndefined();
  });

  it('builds a page’s Concept Graphic from the reply’s rows, and leaves one without rows out', () => {
    const reply = JSON.stringify({
      sections: [
        {
          variant: 'concept.chevrons',
          content: {
            heading: 'How we work',
            concept: {
              rows: [
                { label: 'Call', note: 'Ring 07700 900123' },
                { label: 'Visit' },
                { label: 'Quote' },
              ],
            },
          },
        },
        { variant: 'concept.pyramid', content: { heading: 'Our values' } },
      ],
    });
    const read = parseDescribedPage(reply)!;
    expect(read.sections.map((s) => s.variant)).toEqual(['concept.chevrons', 'concept.pyramid']);
    const built = pageSections(read, site, 'Page to build: How we work');
    expect(built).toHaveLength(1);
    expect(built[0]!.content.concept!.rows.map((r) => r.label)).toEqual(['Call', 'Visit', 'Quote']);
    // A phone number the brief does not give is its placeholder.
    expect(built[0]!.content.concept!.rows[0]!.note).toBe('Ring Your phone number');
    expect(buildSection(built[0]!.variant, built[0]!.content, { sample: false }).concept).toEqual(
      built[0]!.content.concept,
    );
  });
});
