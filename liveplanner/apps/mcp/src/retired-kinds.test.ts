// The diagram kinds Plan has no (docs/specs/009-elements/README.md): no tool offers, describes or takes one. A
// stored one is dropped on load (@liveplanner/project's retired kinds), so an agent never meets one either.
import { describe, expect, it, vi } from 'vitest';
import { RETIRED_KINDS as PROJECT_RETIRED_KINDS } from '@liveplanner/project';
vi.mock('./image-result', () => ({
  imageResult: (value: Record<string, unknown>) => ({
    content: [{ type: 'text', text: JSON.stringify(value) }],
    structuredContent: value,
  }),
}));
import { connectTestClient } from './mcp-test-client';

const RETIRED = [...PROJECT_RETIRED_KINDS];
// Plan's own words that share a retired kind's name: a card, its checklist and rating fields, a form's page, a rule's
// step, a thread's decision, a cycle-time chart, a word boundary. Never as a shape.
const PLAN_WORDS = new Set([
  'card',
  'checklist',
  'rating',
  'page',
  'step',
  'decision',
  'cycle',
  'boundary',
]);

describe('the retired diagram kinds in the tool list', () => {
  it('names none of them, and none of their fields, on any tool', async () => {
    const client = await connectTestClient(async () => Response.json({}));
    const { tools } = await client.listTools();
    expect(tools.length).toBeGreaterThan(20);
    // The check reads a shape where the format names one: a Plan kind is found the same way.
    const asShape = (kind: string) => new RegExp(`shape[\\\\" :=]+${kind}\\b`, 'i');
    expect(tools.some((t) => asShape('plan-board').test(JSON.stringify(t)))).toBe(true);
    for (const tool of tools) {
      const text = JSON.stringify(tool);
      for (const kind of RETIRED) {
        expect(text, `${tool.name} names ${kind} as a shape`).not.toMatch(asShape(kind));
        if (!PLAN_WORDS.has(kind))
          expect(text, `${tool.name} names ${kind}`).not.toMatch(new RegExp(`\\b${kind}\\b`, 'i'));
      }
      for (const field of ['flowchartId', 'mindParentId', 'entityFields', 'tagColours'])
        expect(text, `${tool.name} names ${field}`).not.toContain(field);
    }
  });
});
