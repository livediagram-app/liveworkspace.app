import { describe, expect, it } from 'vitest';
import { itemPicksLeft, readItemRule, type ItemRuleBody } from '@liveworkspace/automations/item';
import { SITE_TEMPLATES, KINDS, TEMPLATE_CATEGORIES } from './index';

// livesites's ready-made rules (docs/specs/013-workspace/automations.md "Templates"): the table's twenty, each a rule
// the api would save once what it leaves to pick is picked, and leaving exactly that to pick.

const ITEM = {
  tabs: [{ id: 't1', name: 'Logo' }],
  people: [{ id: 'user_ana', name: 'Ana Costa' }],
  timeZone: 'Europe/London',
};

// What each template leaves to the person, by template: a connection for each Slack post, nothing else.
const LEFT: Record<string, string[]> = {
  'publish-friday': [],
  'republish-content': [],
  'publish-approved': [],
  'tell-me-live': [],
  'publish-failed': ['steps.0:connection'],
  'changes-waiting': [],
  'offer-dates': [],
  holidays: [],
  sale: [],
  'event-finished': [],
  'update-from-plan': [],
  'enquiry-email': [],
  'enquiry-card': [],
  'enquiry-slack': ['steps.0:connection'],
  'enquiry-person': ['steps.0.then.0:person'],
  'enquiry-follow': [],
  'feedback-slack': ['steps.0:connection'],
  'feedback-done': [],
  'ready-for-build': ['steps.1:connection'],
  'slack-on-change': ['steps.0:connection'],
  'snapshot-friday': [],
  'weekly-summary': [],
  'agent-edits': [],
  'still-current': [],
  'access-slack': ['steps.0:connection'],
};

const PICKED = { connection: ['webhook', 'c1'], person: ['to', { person: 'user_1' }] } as const;

function filled(
  body: ItemRuleBody,
  picks: readonly { path: string; pick: string }[],
): ItemRuleBody {
  const copy = structuredClone(body);
  for (const { path, pick } of picks) {
    const [, at, list, inner] = path.split('.');
    const top = copy.steps[Number(at)] as Record<string, unknown>;
    const step = list ? (top[list] as Record<string, unknown>[])[Number(inner)]! : top;
    const [field, id] = PICKED[pick as keyof typeof PICKED];
    step[field] = id;
  }
  // The offer's section is the site's own reference (WEBSITE_REFS), which its panel asks for.
  for (const step of copy.steps) {
    if (step['section'] === '') step['section'] = 's1';
    if (step['node'] === '') step['node'] = 'n1';
  }
  return copy;
}

describe('the Templates gallery', () => {
  it('holds the spec’s twenty-five, by name', () => {
    expect(SITE_TEMPLATES.map((t) => t.name)).toEqual([
      'Publish Every Friday',
      'Republish When an Article Changes',
      'Publish When Approved',
      'Tell Me When It’s Live',
      'Tell Slack When a Publish Fails',
      'Remind Me About Unpublished Changes',
      'Put an Offer Up and Take It Down',
      'Closed for the Holidays',
      'Sale or Offer',
      'Event Finished',
      'Update From a Plan',
      'Email Me Each Enquiry',
      'Make Each Enquiry a Card',
      'Enquiries to Slack',
      'Right Person for Each Enquiry',
      'Follow Up if Nobody Has Replied',
      'Feedback to Slack',
      'Feedback Addressed',
      'Ready for Build',
      'Tell Slack When This Changes',
      'Snapshot Every Friday',
      'Weekly Summary by Email',
      'Tell Me When an Agent Edits',
      'Is This Still Current?',
      'Access Requests to Slack',
    ]);
    expect(Object.keys(LEFT).sort()).toEqual(SITE_TEMPLATES.map((t) => t.id).sort());
  });

  it.each(SITE_TEMPLATES.map((t) => [t.id, t] as const))(
    '%s reads as the api reads it once picked, and leaves exactly its picks',
    (id, template) => {
      const { body, picks } = template.build(ITEM);
      expect(body.name).toBe(template.name);
      expect(body.timeZone).toBe('Europe/London');
      expect(itemPicksLeft(body, picks).map((p) => `${p.path}:${p.pick}`)).toEqual(LEFT[id]);
      const read = readItemRule(filled(body, picks), KINDS);
      expect(read, JSON.stringify(read)).toHaveProperty('body');
      expect(itemPicksLeft(filled(body, picks), picks)).toEqual([]);
    },
  );

  it('names no {{person}} where nobody is behind the trigger', () => {
    const nameless = SITE_TEMPLATES.filter((t) => {
      const { body } = t.build(ITEM);
      return (
        KINDS.trigger(body.trigger.kind)!.personless && JSON.stringify(body).includes('{{person}}')
      );
    });
    expect(nameless.map((t) => t.id)).toEqual([]);
  });

  it('builds afresh each time, so one opening never changes the next', () => {
    const slack = SITE_TEMPLATES.find((t) => t.id === 'feedback-slack')!;
    const first = slack.build(ITEM);
    first.picks.length = 0;
    (first.body.steps[0] as Record<string, unknown>)['webhook'] = 'c9';
    const again = slack.build(ITEM);
    expect(again.picks).toHaveLength(1);
    expect(again.body.steps[0]).toMatchObject({ webhook: '' });
  });

  it('puts every template in a category the gallery lists, and leaves no category empty', () => {
    const ids = new Set(TEMPLATE_CATEGORIES.map((c) => c.id));
    expect(SITE_TEMPLATES.every((t) => ids.has(t.category))).toBe(true);
    for (const c of TEMPLATE_CATEGORIES)
      expect(
        SITE_TEMPLATES.some((t) => t.category === c.id),
        c.id,
      ).toBe(true);
  });

  it('keeps each id a telemetry type, and each sentence one line', () => {
    for (const t of SITE_TEMPLATES) {
      expect(`AutomationTemplate.${t.id}`).toMatch(/^[A-Za-z0-9 ._-]{1,40}$/);
      expect(t.description).toMatch(/^[A-Z].*\.$/);
    }
    expect(new Set(SITE_TEMPLATES.map((t) => t.id)).size).toBe(SITE_TEMPLATES.length);
  });
});
