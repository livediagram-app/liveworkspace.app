import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { listedRule, ruleNamesOf, type ItemListedRule } from '@liveworkspace/agent-verbs/rules';
import { KINDS, SITE_TEMPLATES } from '@livesites/design/automations';
import { verbById, verbsOf } from '../catalogue';
import { mcpChangeRules, mcpListRules } from '../mcp/rule-tools';
import { ruleRun } from '../rules';
import { contextOf, DOC_A, fakeApi } from '../testing/fake-api';

// docs/specs/013-workspace/automations.md "Agents": this product's list_rules, change_rules and `rule` verbs over its
// rules routes (`/api/sites/:id/automations[/…]`) and its kinds, a refusal in its words, and the listing's cost.
const BASE = `/sites/${DOC_A}/automations`;
const OWN = 'agent_changed';
const BY = { id: 'u1', name: 'Ana Costa', color: '#7c3aed' };
const AT = Date.UTC(2026, 10, 1, 9);

function rule(over: Partial<ItemListedRule> = {}): ItemListedRule {
  return {
    id: 'r1',
    name: 'Tell the owner',
    enabled: true,
    trigger: { kind: OWN },
    conditions: [],
    steps: [
      { kind: 'email', to: { owner: true }, subject: 'It happened', body: 'On {{tab.name}}' },
    ],
    chain: false,
    timeZone: 'UTC',
    made: { by: BY, at: AT },
    edited: { by: BY, at: AT },
    stats: { lastRunAt: null, nextAt: null, runsThisWeek: 0, failuresInARow: 0 },
    needs: [],
    attention: [],
    ...over,
  };
}

const listOf = (rules: ItemListedRule[] = [rule()]) => ({
  rules,
  runsToday: 2,
  runsPerDay: 1000,
  tabs: [{ id: 't1', name: 'Overview' }],
  people: [{ id: 'u1', name: 'Ana Costa' }],
});

type Sent = { method: string; path: string; body: unknown };

function api(refusal?: { error: string; status: number }) {
  const sent: Sent[] = [];
  const write =
    (answer: (body: Record<string, unknown>) => unknown) => async (request: Request) => {
      const text = await request.text();
      const body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      sent.push({
        method: request.method,
        path: new URL(request.url).pathname.replace(/^\/api/, ''),
        body,
      });
      if (refusal) return Response.json({ error: refusal.error }, { status: refusal.status });
      return Response.json(answer(body));
    };
  const client = fakeApi({
    [`/sites/${DOC_A}`]: { site: { id: DOC_A, name: 'Launch', tabs: [] } },
    [BASE]: (request: Request) =>
      request.method === 'GET'
        ? Response.json(listOf())
        : write((body) => ({ rule: rule({ id: 'r2', name: body['name'] as string }) }))(request),
    [`${BASE}/test`]: write(() => ({
      run: {
        id: 'run1',
        ruleId: 'test',
        ruleName: 'Tell the owner',
        at: AT,
        result: 'done',
        tookMs: 4,
        subject: { id: 't1', title: 'Overview' },
        steps: [{ kind: 'action', ok: true, text: 'Would send an email to the owner' }],
      },
    })),
    [`${BASE}/r1/toggle`]: write((body) => ({
      rule: rule({ enabled: body['enabled'] as boolean }),
    })),
  });
  return { client, sent };
}

describe('the rule tools and verbs', () => {
  it('are in the catalogue and the MCP’s tools, keyed as this product’s other tools are', () => {
    expect(verbsOf('rule').map((v) => v.id)).toEqual([
      'rule.ls',
      'rule.get',
      'rule.add',
      'rule.set',
      'rule.on',
      'rule.off',
      'rule.rm',
      'rule.duplicate',
      'rule.test',
      'rule.run',
      'rule.log',
      'rule.templates',
      'rule.start',
    ]);
    expect(Object.keys(mcpListRules.mcpShapes.input)[0]).toBe('siteId');
    expect(Object.keys(mcpChangeRules.mcpShapes.input)).toEqual(['siteId', 'changes']);
  });

  it('describe this product’s own trigger in the rule format', () => {
    const schema = JSON.stringify(mcpChangeRules.input.toJSONSchema());
    expect(schema).toContain(`"kind\\":\\"${OWN}\\"`);
    expect(schema).toContain(KINDS.trigger(OWN)!.format.slice(0, 40).replaceAll('"', '\\"'));
    expect(schema).not.toContain('component_changed');
  });

  it('describe every part a website has of its own, and the two every app gained', () => {
    const format = JSON.stringify(mcpChangeRules.input.toJSONSchema());
    for (const kind of [
      ...['on_date', 'approval_given', 'site_published', 'publish_failed'],
      ...['connected_changed', 'changes_waiting', 'publish_site', 'show_section'],
      ...['site_unpublished', 'site_problems'],
      ...['show_notice', 'change_part', 'put_back'],
    ])
      expect(format, kind).toContain(`"kind\\":\\"${kind}\\"`);
    // What a one-tab site can't use, and another app's way in, are no agent's to write either.
    for (const kind of ['tab_added', 'tab_removed', 'site_publish'])
      expect(format, kind).not.toContain(`"kind\\":\\"${kind}\\"`);
    expect(format).toContain('\\"yearly\\"');
    for (const value of ['site.address', 'site.changes', 'site.problems', 'card.title'])
      expect(format, value).toContain(value);
  });

  it('list the rules, each in the words this product’s kinds give it', async () => {
    const { client } = api();
    const ls = verbById('rule.ls')!;
    const out = await ls.run!(contextOf(client), { site: DOC_A });
    expect(ls.text!(out)[0]).toContain(`"Tell the owner": When ${KINDS.trigger(OWN)!.name}`);
    expect(out).toMatchObject({ tabs: [{ id: 't1', name: 'Overview' }], people: ['Ana Costa'] });
  });

  it('add a rule naming a tab by name, test it, and turn one off, over the api’s routes', async () => {
    const { client, sent } = api();
    const result = await ruleRun.applyRuleChanges(client, DOC_A, [
      {
        op: 'add',
        rule: {
          name: 'Snapshot',
          trigger: { kind: 'edited', minutes: 30, tab: 'Overview' },
          steps: [{ kind: 'take_snapshot', name: '{{now.date}}' }],
        },
      },
      { op: 'test', rule: 'Tell the owner', tab: 'overview' },
      { op: 'off', rule: 'r1' },
    ]);
    expect(result.applied).toEqual([
      '+ rule r2 "Snapshot" (on)',
      '? tested "Tell the owner" on tab "Overview": Done',
      '~ rule "Tell the owner" off',
    ]);
    expect(sent.map((s) => `${s.method} ${s.path}`)).toEqual([
      `POST ${BASE}`,
      `POST ${BASE}/test`,
      `POST ${BASE}/r1/toggle`,
    ]);
    expect(sent[0]!.body).toMatchObject({
      trigger: { kind: 'edited', minutes: 30, tab: 't1' },
      timeZone: 'UTC',
    });
    expect(sent[1]!.body).toMatchObject({ rule: { name: 'Tell the owner' }, tab: 't1' });
  });

  it('start any of the gallery’s templates with its answers, and list them all', async () => {
    const { client, sent } = api();
    const read = await ruleRun.readRuleListing(client, DOC_A, { templates: true });
    const { templates } = (read as { listing: { templates: { id: string; asks: unknown[] }[] } })
      .listing;
    expect(templates.map((t) => t.id)).toEqual(SITE_TEMPLATES.map((t) => t.id));
    const result = await ruleRun.applyRuleChanges(client, DOC_A, [
      {
        op: 'start',
        template: 'enquiry-follow',
        answers: { wait: 24, who: { person: 'Ana Costa' } },
      },
      {
        op: 'start',
        template: 'holidays',
        answers: {
          dates: { on: '2027-12-24', at: '17:00', until: { on: '2028-01-03', at: '09:00' } },
        },
      },
    ]);
    expect(result.refusal).toBeUndefined();
    expect(sent[0]!.body).toMatchObject({
      name: 'Follow Up if Nobody Has Replied',
      steps: [{ hours: 24 }, { to: { person: 'u1' } }],
    });
    expect(sent[1]!.body).toMatchObject({
      steps: [{ words: 'We’re closed from 24 December and open again on 3 January.' }],
    });
    const open = await ruleRun.applyRuleChanges(client, DOC_A, [
      { op: 'start', template: 'update-from-plan' },
    ]);
    expect(open.refusal).toMatchObject({ code: 'template_answers' });
  });

  it('refuse in this product’s words', async () => {
    const cases: [string, number, string][] = [
      ['automations_need_editor', 403, 'an Editor of the whole site'],
      ['read_only_token', 403, 'this token is read-only'],
      ['automation_needs_a_person', 403, 'leave the revert_snapshot step out'],
      ['automation_rules_full', 409, 'the site holds 50, the most one can'],
      ['automation_runs_used', 429, 'automation runs for this month are used'],
      ['automation_budget_spent', 429, 'the site has made its 1,000 runs today'],
    ];
    for (const [error, status, words] of cases) {
      const { client } = api({ error, status });
      const result = await ruleRun.applyRuleChanges(client, DOC_A, [{ op: 'off', rule: 'r1' }]);
      expect(result.refusal?.code, error).toBe(error);
      expect(result.refusal?.message, error).toContain(words);
    }
    const ls = await ruleRun.readRuleListing(api().client, DOC_A, { rule: 'Nope' });
    expect(ls).toMatchObject({ ok: false, code: 'rule_unknown' });
  });

  // The worst case past any site's: 100 rules (an item holds 50) named at the longest, each at its 10 conditions
  // and 20 steps. The shared suite measures its twin at 3.5 to 5.1 ms of CPU a listing; the budget is 40.
  it('list the worst case of rules within a CPU budget', () => {
    const rules = Array.from({ length: 100 }, (_, i) =>
      rule({
        id: `r${i}`,
        name: `${i} ${'n'.repeat(60)}`.slice(0, 60),
        conditions: Array.from({ length: 10 }, () => ({ kind: 'tab', tabs: ['t1', 'gone'] })),
        steps: Array.from({ length: 20 }, (_, j) => ({
          kind: 'email',
          to: { person: 'u1' },
          subject: `Step ${j}`,
          body: 'b'.repeat(2000),
        })),
      }),
    );
    const list = listOf(rules);
    let lines = 0;
    const ms = cpuMsOf(() => {
      for (let round = 0; round < 10; round += 1) {
        const names = ruleNamesOf(list, { kinds: KINDS });
        lines = list.rules.map((r) => listedRule(r, KINDS, names)).length;
      }
    });
    expect(lines).toBe(100);
    expect(ms / 10).toBeLessThan(cpuBudgetMs(40));
  });
});
