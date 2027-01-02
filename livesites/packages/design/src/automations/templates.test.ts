import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  leftToAnswer,
  offered,
  questionPart,
  readItemRule,
  startTemplate,
  withoutUnasked,
  withPart,
  type ItemPart,
  type ItemQuestion,
  type ItemRuleBody,
  type ItemTemplate,
} from '@liveworkspace/automations/item';
import { KINDS, nextDayOfYear, SITE_TEMPLATES, TEMPLATE_CATEGORIES, timedFormOf } from './index';

// livesites's ready-made rules (docs/specs/013-workspace/automations.md "Templates"): the table's thirty-five, each a
// rule the api saves once what it asks is answered, and everything a site's rules can do in one of them.

const ITEM = {
  tabs: [{ id: 't1', name: 'Site' }],
  people: [
    { id: 'user_ana', name: 'Ana Costa' },
    { id: 'user_ben', name: 'Ben Ito' },
  ],
  timeZone: 'Europe/London',
};
const byId = (id: string) => SITE_TEMPLATES.find((t) => t.id === id)!;
const builtOf = (t: ItemTemplate, item = ITEM) => t.build(item).body;

// What a person picks, by the kind of question.
const PICKED: Record<string, Partial<Record<string, unknown>>> = {
  channel: { via: 'teams', webhook: 'w1' },
  answer_plan: { planId: 'p1', cardTypeId: 'lead', status: 'new' },
  plan: { target: { app: 'liveplanner', item: 'p1', title: 'Plan' }, board: 'b1', column: 'To Do' },
  space: { target: { app: 'livehuddle', item: 'h1', title: 'Office' }, spaceTab: 't1' },
  knowledgebase: { target: { app: 'liveknowledge', item: 'k1', title: 'Wiki' } },
  document: { target: { app: 'livedocuments', item: 'd1', title: 'Log' }, docTemplate: 'notes' },
  snapshot: { snapshot: 's1' },
  part: { section: 's1', node: 'n1' },
  section: { section: 's2' },
  mail_to: { to: { person: 'user_ben' } },
  approver: { who: [{ person: 'user_ben' }] },
};
const answeredBy = (body: ItemRuleBody, questions: readonly ItemQuestion[] = []): ItemRuleBody =>
  questions.reduce((rule, q) => {
    const part = questionPart(rule, q.at)!;
    return withPart(rule, q.at, { ...part, ...PICKED[q.kind] });
  }, body);

const NAMES = {
  publishing: [
    'Publish Every Friday',
    'Publish When Approved',
    'Tell Me When It’s Live',
    'Remind Me About Unpublished Changes',
    'Publish and Tell Everyone',
    'Publish From Another Tool',
  ],
  enquiries: [
    'Email Me Each Enquiry',
    'Make Each Enquiry a Card',
    'Enquiries to Slack',
    'Right Person for Each Enquiry',
    'Follow Up if Nobody Has Replied',
  ],
  dates: ['Closed for the Holidays', 'Sale or Offer', 'Event Finished', 'Summer Opening Hours'],
  fresh: [
    'Republish When an Article Changes',
    'Update From a Plan',
    'Share What’s New',
    'Keep a Record of Each Month',
    'Is This Still Current?',
  ],
  watching: [
    'Problem Found',
    'Tell Slack When a Publish Fails',
    'Weekly Site Summary',
    'Snapshot Every Friday',
    'Snapshot After a Busy Day',
    'Reset a Practice Site',
  ],
  teamwork: [
    'Feedback to Slack',
    'Feedback Addressed',
    'Tell Them It’s Sorted',
    'Put Jobs on the Plan',
    'Tell Me When a Job Is Done',
    'Welcome New Editors',
    'Access Requests to Slack',
    'Tell Me When an Agent Edits',
    'Keep Notes on Each Version',
  ],
};

afterEach(() => vi.useRealTimers());

describe('the Templates gallery', () => {
  it('holds the spec’s thirty-five, by group and name', () => {
    expect(SITE_TEMPLATES).toHaveLength(35);
    expect(
      Object.fromEntries(
        TEMPLATE_CATEGORIES.map((c) => [
          c.id,
          SITE_TEMPLATES.filter((t) => t.category === c.id).map((t) => t.name),
        ]),
      ),
    ).toEqual(NAMES);
  });

  it('uses every trigger and every step a site offers', () => {
    const used = new Set<string>();
    const add = (steps: readonly ItemPart[]): void =>
      steps.forEach((s) => {
        used.add(s.kind);
        if (s.kind === 'if') add([...(s['then'] as ItemPart[]), ...(s['else'] as ItemPart[])]);
      });
    for (const t of SITE_TEMPLATES) {
      const body = builtOf(t);
      used.add(body.trigger.kind);
      add(body.steps);
    }
    const missing = [...offered(KINDS.triggers), ...offered(KINDS.actions)]
      .map((k) => k.kind)
      .filter((kind) => !used.has(kind));
    expect(missing, 'a kind no template shows: add one that does').toEqual([]);
  });

  it.each(SITE_TEMPLATES.map((t) => [t.id, t] as const))(
    '%s is a rule the api saves once it is answered',
    (_id, t) => {
      const body = builtOf(t);
      expect(body.name).toBe(t.name);
      expect(body.timeZone).toBe('Europe/London');
      const full = answeredBy(body, t.questions);
      expect(leftToAnswer(full, t.questions)).toEqual([]);
      const read = readItemRule(full, KINDS);
      expect(read, JSON.stringify(read)).toHaveProperty('body');
      // And with the optional ones left out.
      const must = t.questions?.filter((q) => !q.optional);
      const lean = readItemRule(withoutUnasked(answeredBy(body, must), t.questions), KINDS);
      expect(lean, JSON.stringify(lean)).toHaveProperty('body');
    },
  );

  it('asks at most three things, each about a part the rule has', () => {
    for (const t of SITE_TEMPLATES) {
      const questions = t.questions ?? [];
      expect(questions.length, t.id).toBeLessThanOrEqual(3);
      expect(new Set(questions.map((q) => q.id)).size, t.id).toBe(questions.length);
      for (const q of questions)
        expect(questionPart(builtOf(t), q.at), `${t.id} ${q.id}`).toBeTruthy();
    }
  });

  it('needs an answer only where nobody could guess one', () => {
    const open = Object.fromEntries(
      SITE_TEMPLATES.map((t) => [t.id, leftToAnswer(builtOf(t), t.questions).map((q) => q.kind)]),
    );
    const asked = Object.entries(open).filter(([, kinds]) => kinds.length > 0);
    expect(Object.fromEntries(asked)).toEqual({
      'enquiry-card': ['answer_plan'],
      'enquiry-slack': ['channel'],
      'enquiry-person': ['mail_to'],
      'event-finished': ['part'],
      'summer-hours': ['part'],
      'update-from-plan': ['part'],
      'share-news': ['space'],
      'month-record': ['knowledgebase'],
      'publish-failed': ['channel'],
      'reset-practice': ['snapshot'],
      'feedback-slack': ['channel'],
      'jobs-plan': ['plan'],
      'access-slack': ['channel'],
      'version-notes': ['document'],
    });
    // With nobody known, who to tell is asked too.
    const alone = { ...ITEM, people: [] };
    expect(
      leftToAnswer(builtOf(byId('feedback-done'), alone), byId('feedback-done').questions),
    ).toHaveLength(1);
    expect(
      leftToAnswer(builtOf(byId('publish-tell'), alone), byId('publish-tell').questions),
    ).toHaveLength(1);
  });

  it('names no {{person}} where nobody is behind the trigger', () => {
    const nameless = SITE_TEMPLATES.filter((t) => {
      const body = builtOf(t);
      return (
        KINDS.trigger(body.trigger.kind)!.personless && JSON.stringify(body).includes('{{person}}')
      );
    });
    expect(nameless.map((t) => t.id)).toEqual([]);
  });

  it('builds afresh each time, so one opening never changes the next', () => {
    const slack = byId('feedback-slack');
    const first = slack.build(ITEM);
    first.picks.length = 0;
    first.body.steps[0]!['webhook'] = 'c9';
    const again = slack.build(ITEM);
    expect(again.picks).toEqual([{ path: 'steps.0', pick: 'connection' }]);
    expect(again.body.steps[0]).toMatchObject({ webhook: '' });
  });

  it('keeps each id a telemetry type, each sentence one plain line, and each search word lower case', () => {
    for (const t of SITE_TEMPLATES) {
      expect(`AutomationTemplate.${t.id}`).toMatch(/^[A-Za-z0-9 ._-]{1,40}$/);
      expect(t.description).toMatch(/^[A-Z][^.]*\.$/);
      expect(t.description.length, t.id).toBeLessThanOrEqual(90);
      for (const w of t.words ?? []) expect(w).toMatch(/^[a-z0-9]+$/);
    }
    expect(new Set(SITE_TEMPLATES.map((t) => t.id)).size).toBe(SITE_TEMPLATES.length);
  });
});

describe('the ones with dates', () => {
  it('start on the next Christmas and the next June, whatever day it is', () => {
    expect(nextDayOfYear('12-24', '2027-01-02')).toBe('2027-12-24');
    expect(nextDayOfYear('12-24', '2027-12-24')).toBe('2028-12-24');
    vi.useFakeTimers({ now: Date.parse('2027-12-28T10:00:00Z'), toFake: ['Date'] });
    expect(builtOf(byId('holidays')).trigger).toMatchObject({
      on: '2028-12-24',
      until: { on: '2029-01-02', at: '09:00' },
      yearly: true,
    });
    expect(builtOf(byId('summer-hours')).trigger).toMatchObject({
      on: '2028-06-01',
      until: { on: '2028-09-01' },
    });
  });

  it('read as the window’s form, what it may also change left out', () => {
    for (const id of ['holidays', 'sale', 'summer-hours']) {
      const t = byId(id);
      expect(timedFormOf(withoutUnasked(builtOf(t), t.questions)), id).not.toBeNull();
    }
  });

  it('say the dates they are given, unless the words are someone’s own', () => {
    const when = { on: '2027-08-01', at: '09:00', until: { on: '2027-08-15', at: '09:00' } };
    const start = (answers: Record<string, unknown>) => {
      const out = startTemplate(byId('holidays'), ITEM, answers);
      return 'body' in out ? out.body.steps[0]!['words'] : out.refused.message;
    };
    expect(start({ dates: when })).toBe('We’re closed from 1 August and open again on 15 August.');
    expect(start({ dates: when, words: 'Gone fishing' })).toBe('Gone fishing');
    expect(start({})).toMatch(/24 December/);
    expect(start({ dates: { on: '2027-08-01', until: undefined } })).toMatch(/24 December/);
  });
});
