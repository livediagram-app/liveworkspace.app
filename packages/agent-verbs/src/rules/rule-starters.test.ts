import { describe, expect, it } from 'vitest';
import { createApiRefusal } from '../api-refusal';
import { fakeApi, DOC_A, TEST_PRODUCT } from '../testing/product';
import { RULES, STARTERS, listOf, listed } from '../testing/rules';
import { createRuleRun } from './rule-run';
import { listedStarters, starterBody } from './rule-starters';

// An item's ready-made rules for agents (liveworkspace/docs/specs/018-automations/automations.md "Agents": Templates).
const BASE = `/sketches/${DOC_A}/automations`;
const READY = { ...RULES, starters: STARTERS };
const run = createRuleRun(READY, createApiRefusal(TEST_PRODUCT));

function api() {
  const sent: Record<string, unknown>[] = [];
  const client = fakeApi({
    [BASE]: async (request: Request) => {
      if (request.method === 'GET') return Response.json(listOf());
      const body = (await request.json()) as Record<string, unknown>;
      sent.push(body);
      return Response.json(
        { rule: listed({ id: `n${sent.length}`, name: String(body['name']) }) },
        { status: 201 },
      );
    },
  });
  return { client, sent };
}

describe('the ready-made rules', () => {
  it('are answered only when asked for, and only by a product that has some', async () => {
    const { client } = api();
    const plain = await run.readRuleListing(client, DOC_A, {});
    expect(plain).toMatchObject({ ok: true });
    expect((plain as { listing: object }).listing).not.toHaveProperty('templates');
    const asked = await run.readRuleListing(client, DOC_A, { templates: true });
    expect(asked).toMatchObject({ listing: { templates: listedStarters(STARTERS) } });
    const none = await createRuleRun(RULES, createApiRefusal(TEST_PRODUCT)).readRuleListing(
      client,
      DOC_A,
      { templates: true },
    );
    expect((none as { listing: object }).listing).not.toHaveProperty('templates');
  });

  it('start with each answer in its place, people by name, under a name that is free', async () => {
    const { client, sent } = api();
    const result = await run.applyRuleChanges(client, DOC_A, [
      { op: 'start', template: 'keep' },
      { op: 'start', template: ' Keep a Copy ' },
      {
        op: 'start',
        template: 'nudge',
        answers: { who: { person: 'Ana Costa' }, tab: ['Retro'] },
      },
    ]);
    expect(result.refusal).toBeUndefined();
    expect(result.applied[0]).toBe('+ rule n1 "Keep a Copy" (on)');
    expect(sent.map((b) => b['name'])).toEqual(['Keep a Copy', 'Keep a Copy 2', 'Nudge Someone']);
    expect(sent[2]).toMatchObject({
      conditions: [{ kind: 'tab', tabs: ['t2'] }],
      steps: [{ hours: 24 }, { to: { person: 'u1' } }],
    });
  });

  it('are refused before any call: one it doesn’t know, one left unanswered, an answer nothing takes', async () => {
    const { client, sent } = api();
    const refused = async (change: { template: string; answers?: Record<string, unknown> }) =>
      (await run.applyRuleChanges(client, DOC_A, [{ op: 'start', ...change }])).refusal;
    expect(await refused({ template: 'nope' })).toMatchObject({
      code: 'template_unknown',
      message: expect.stringContaining('templates: true'),
    });
    expect(await refused({ template: 'nudge' })).toMatchObject({
      code: 'template_answers',
      message: '"Nudge Someone" was not started: answer who (Who?): to.',
    });
    expect(await refused({ template: 'keep', answers: { x: 1 } })).toMatchObject({
      code: 'template_answers',
    });
    expect(sent).toEqual([]);
    // And in a product with none to start.
    const none = createRuleRun(RULES, createApiRefusal(TEST_PRODUCT));
    expect(
      (await none.applyRuleChanges(client, DOC_A, [{ op: 'start', template: 'keep' }])).refusal,
    ).toMatchObject({ code: 'template_unknown' });
  });

  it('start in an item whose tabs and people aren’t known', () => {
    const made = starterBody({ template: 'keep' }, STARTERS, { rules: [] }, 'UTC');
    expect(made).toMatchObject({ ok: true, value: { name: 'Keep a Copy', timeZone: 'UTC' } });
  });
});
