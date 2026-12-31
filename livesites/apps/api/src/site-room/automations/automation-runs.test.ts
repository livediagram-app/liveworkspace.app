import { describeAutomationRuns } from '@liveworkspace/api-core/testing/automation-runs-suite';
import { siteOfStart, siteStartOf } from '@livesites/templates/site';
import { describe, expect, it, vi } from 'vitest';
import { SNAPSHOT_REVERTED_CLOSE } from '@livesites/api-schema';
import { readGeneration } from '@liveworkspace/snapshots/server';
import { ADD_TAB_UNAVAILABLE } from '@livesites/design/automations';
import type { Env } from '../../types';
import { box, DOC, roomWorld, type RoomWorld, world } from './test-automation-world';

// The owner's day of emails to typed-in addresses, as accounts would answer it: room for all of them.
vi.mock('@liveworkspace/index-app', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/index-app')>()),
  accountsAllowance: () => async (asked: { count: number }) => asked.count,
}));

const BASE = `/api/sites/${DOC}`;

async function started(extra: Partial<Env> = {}): Promise<RoomWorld> {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'debug').mockImplementation(() => undefined);
  const w = roomWorld(extra);
  await w.create([
    { id: 't1', name: 'Letter', elements: [box('a', 'Checkout')] },
    { id: 't2', name: 'Deck', elements: [box('n', 'Remember')] },
  ]);
  return w;
}

// Run Rule, answered as how it ended and what each line of its run says.
async function runNow(w: RoomWorld, ruleId: string) {
  const res = await w.send('POST', `${BASE}/automations/${ruleId}/run`, {});
  const { run } = await res.json<{ run: { result: string; steps: { text: string }[] } }>();
  return { result: run.result, said: run.steps.map((s) => s.text) };
}

describeAutomationRuns(world, {
  generation: (env, id) => readGeneration((env as { SITE_DB: D1Database }).SITE_DB, id),
  revertedClose: SNAPSHOT_REVERTED_CLOSE,
  addsTabs: null,
  versions: null,
  outlines: false,
});

// A site has one tab (docs/specs/013-workspace/automations.md "Steps of its own"), so livesites's kinds offer no Add a
// Tab from a Template. A rule saved before still holding one loads, skips it when it runs and is refused when saved.
describe('Add a Tab from a Template', () => {
  it('is not a step of a site: a new rule naming it is refused in its own words', async () => {
    const w = await started();
    await expect(
      w.rule({ steps: [{ kind: 'add_tab', template: 'bakery', name: 'Another' }] }),
    ).rejects.toThrow(ADD_TAB_UNAVAILABLE.reason);
    expect(w.rows('SELECT tab_id FROM site_tabs')).toHaveLength(2);
  });

  // The rule as the fork saved it: its body written straight to the table, as an old site's room holds it.
  async function savedBefore(w: RoomWorld) {
    const rule = await w.rule({ steps: [{ kind: 'take_snapshot', name: 'Kept' }] });
    const body = JSON.parse(
      String(w.rows('SELECT body FROM automation_rules WHERE id = ?', rule.id)[0]!['body']),
    ) as { steps: unknown[] };
    body.steps = [{ kind: 'add_tab', template: 'bakery', name: 'Another' }, ...body.steps];
    w.db
      .prepare('UPDATE automation_rules SET body = ? WHERE id = ?')
      .run(JSON.stringify(body), rule.id);
    return rule;
  }

  it('loads a rule saved before with the step, as stored', async () => {
    const w = await started();
    const rule = await savedBefore(w);
    const res = await w.send('GET', `${BASE}/automations`);
    expect(res.status).toBe(200);
    const { rules } = await res.json<{ rules: { id: string; steps: { kind: string }[] }[] }>();
    expect(rules.find((r) => r.id === rule.id)!.steps.map((s) => s.kind)).toEqual([
      'add_tab',
      'take_snapshot',
    ]);
  });

  it('never runs it: the step is skipped with why, the rest runs, and the run is Skipped', async () => {
    const w = await started();
    const rule = await savedBefore(w);
    const ran = await runNow(w, rule.id);
    expect(ran.result).toBe('skipped');
    expect(ran.said).toContain(ADD_TAB_UNAVAILABLE.reason);
    expect(w.runs()).toMatchObject([{ ruleId: rule.id, result: 'skipped' }]);
    // The snapshot after it was taken; no tab was added.
    expect(w.rows('SELECT name FROM snapshots WHERE item_id = ?', DOC)).toEqual([{ name: 'Kept' }]);
    expect(w.rows('SELECT tab_id FROM site_tabs')).toHaveLength(2);
  });

  it('refuses saving it again until the step is removed', async () => {
    const w = await started();
    const rule = await savedBefore(w);
    const { rules } = await (
      await w.send('GET', `${BASE}/automations`)
    ).json<{
      rules: (Record<string, unknown> & { id: string; steps: { kind: string }[] })[];
    }>();
    const body = rules.find((r) => r.id === rule.id)!;
    const refused = await w.send('PUT', `${BASE}/automations/${rule.id}`, body);
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({
      error: 'automation_step_unsupported',
      path: 'steps.0.kind',
      message: ADD_TAB_UNAVAILABLE.reason,
    });
    const kept = await w.send('PUT', `${BASE}/automations/${rule.id}`, {
      ...body,
      steps: body.steps.filter((s) => s.kind !== 'add_tab'),
    });
    expect(kept.status).toBe(200);
  });
});

describe('Summarise with AI', () => {
  it('sends the site’s words, each tab under its name, and keeps the summary for the steps after', async () => {
    const asked: string[] = [];
    const AI = {
      run: async (_model: string, input: { messages: { content: string }[] }) => {
        asked.push(input.messages.map((m) => m.content).join('\n'));
        return { response: JSON.stringify({ summary: 'Checkout and notes.' }) };
      },
    };
    const w = await started({ AI });
    const site = siteOfStart(siteStartOf('saas')!, 'Harbour');
    await w.create([
      { id: 't1', name: 'Letter', elements: [], site },
      { id: 't2', name: 'Deck', elements: [] },
    ]);
    const rule = await w.rule({
      steps: [
        { kind: 'ai', task: 'summarise' },
        { kind: 'take_snapshot', name: '{{summary}}' },
      ],
    });
    const ran = await runNow(w, rule.id);
    expect(ran, ran.said.join(' | ')).toMatchObject({ result: 'done' });
    expect(asked).toHaveLength(1);
    for (const said of ['# Letter', site.pages[0]!.title, '# Deck'])
      expect(asked[0]).toContain(said);
    // Words only: no section ids.
    expect(asked[0]).not.toContain(site.sections[0]!.id);
    expect(w.rows('SELECT name FROM snapshots WHERE item_id = ?', DOC)).toEqual([
      { name: 'Checkout and notes.' },
    ]);
  });
});
