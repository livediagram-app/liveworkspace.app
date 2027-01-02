import { describe, expect, it } from 'vitest';
import {
  answerShape,
  defineItemKinds,
  itemRuleFormat,
  leftToAnswer,
  offered,
  questionPart,
  readItemRule,
  startTemplate,
  templatesOn,
  unanswered,
  withPart,
  withoutUnasked,
  type ItemQuestion,
  type ItemRuleBody,
  type ItemTemplate,
} from './index';

// What a template asks (liveworkspace/docs/specs/018-automations/automations.md "A gallery that suggests").

const ITEM = { tabs: [], people: [{ id: 'ana', name: 'Ana' }], timeZone: 'Europe/London' };
const email = (to: object) => ({ kind: 'email', to, subject: 'S', body: 'B' });
const body = (over: Partial<ItemRuleBody> = {}): ItemRuleBody => ({
  name: 'Right Person',
  trigger: { kind: 'scheduled', every: 'week', days: [5], at: '17:00' },
  conditions: [{ kind: 'who', who: [{ person: '' }] }],
  steps: [
    { kind: 'notify', via: 'slack', webhook: '', text: 'Hi' },
    {
      kind: 'if',
      conditions: [{ kind: 'text', value: 'comment', op: 'contains', text: 'wedding' }],
      then: [email({ person: '' })],
      else: [email({ owner: true })],
    },
    { kind: 'plan_card', target: { app: 'liveplanner', item: '', title: '' }, board: '' },
  ],
  chain: false,
  timeZone: 'UTC',
  ...over,
});
const q = (id: string, at: string, sets: string[], over: Partial<ItemQuestion> = {}) =>
  ({ id, kind: id, label: `Which ${id}?`, at, sets, ...over }) satisfies ItemQuestion;
const QUESTIONS = [
  q('who', 'conditions.0', ['who'], { optional: true }),
  q('channel', 'steps.0', ['via', 'webhook']),
  q('word', 'steps.1.conditions.0', ['text']),
  q('them', 'steps.1.then.0', ['to']),
  q('plan', 'steps.2', ['target', 'board'], { optional: true }),
];
const template = (over: Partial<ItemTemplate> = {}): ItemTemplate => ({
  id: 'right',
  name: 'Right Person',
  description: 'D.',
  category: 'c',
  questions: QUESTIONS,
  build: ({ timeZone }) => ({ body: body({ timeZone }), picks: [] }),
  ...over,
});

describe('a question’s part', () => {
  it('is found, replaced and taken out by its path, the rule it came from untouched', () => {
    const rule = body();
    expect(questionPart(rule, 'steps.1.conditions.0')).toMatchObject({ text: 'wedding' });
    const day = { kind: 'manual' };
    expect(withPart(rule, 'trigger', day).trigger).toBe(day);
    expect(withPart(rule, 'trigger', null)).toBe(rule);
    expect(withPart(rule, 'conditions.0', null).conditions).toEqual([]);
    expect(withPart(rule, 'steps.0', null).steps.map((s) => s.kind)).toEqual(['if', 'plan_card']);
    const other = withPart(rule, 'steps.1.then.0', email({ person: 'ana' }));
    expect(questionPart(other, 'steps.1.then.0')).toMatchObject({ to: { person: 'ana' } });
    expect(questionPart(other, 'steps.1.else.0')).toMatchObject({ to: { owner: true } });
    expect(questionPart(rule, 'steps.1.then.0')).toMatchObject({ to: { person: '' } });
    expect(withPart(rule, 'steps.9', day)).toBe(rule);
  });

  it('is unanswered while one of its fields is empty', () => {
    const empty = (value: unknown) =>
      unanswered(body({ trigger: { kind: 'x', v: value } }), { at: 'trigger', sets: ['v'] });
    for (const v of ['', '  ', [], [''], [{ person: '' }], { person: '' }, { item: '' }])
      expect(empty(v), JSON.stringify(v)).toBe(true);
    for (const v of ['a', 0, undefined, null, { owner: true }, ['a', ''], { item: 'p' }])
      expect(empty(v), JSON.stringify(v)).toBe(false);
    expect(unanswered(body(), { at: 'steps.9', sets: ['v'] })).toBe(false);
  });

  it('left open stops the rule, unless it is optional: then its part goes', () => {
    expect(leftToAnswer(body(), QUESTIONS).map((x) => x.id)).toEqual(['channel', 'them']);
    expect(leftToAnswer(body())).toEqual([]);
    const lean = withoutUnasked(body(), QUESTIONS);
    expect(lean.conditions).toEqual([]);
    expect(lean.steps.map((s) => s.kind)).toEqual(['notify', 'if']);
    const both = [q('a', 'steps.0', ['webhook'], { optional: true }), QUESTIONS[4]!];
    expect(withoutUnasked(body(), both).steps.map((s) => s.kind)).toEqual(['if']);
    expect(withoutUnasked(body())).toEqual(body());
  });
});

describe('a template started from its answers', () => {
  it('sets each into its part, and leaves the optional ones out', () => {
    const out = startTemplate(template(), ITEM, {
      channel: { via: 'teams', webhook: 'w1' },
      word: 'party',
      them: { to: { person: 'ana' } },
    });
    expect(out).toMatchObject({
      body: {
        timeZone: 'Europe/London',
        conditions: [],
        steps: [
          { via: 'teams', webhook: 'w1', text: 'Hi' },
          { conditions: [{ text: 'party' }], then: [{ to: { person: 'ana' } }] },
        ],
      },
    });
  });

  it('works out again what comes from an answer', () => {
    const follow: ItemTemplate['follow'] = (rule, answered) => ({
      ...rule,
      name: [...answered].join(),
    });
    const out = startTemplate(template({ questions: undefined, follow }), ITEM);
    expect(out).toMatchObject({ body: { name: '' } });
    const asked = startTemplate(template({ questions: [QUESTIONS[2]!], follow }), ITEM, {
      word: 'x',
    });
    expect(asked).toMatchObject({ body: { name: 'word' } });
  });

  it('takes a field whose own value is an object as it is', () => {
    const out = startTemplate(template(), ITEM, {
      channel: { webhook: 'w1' },
      them: { person: 'ana' },
    });
    expect('body' in out && questionPart(out.body, 'steps.1.then.0')).toMatchObject({
      to: { person: 'ana' },
    });
  });

  it('says what it asks, what an answer takes, and what is still open', () => {
    const said = (t: ItemTemplate, answers?: Record<string, unknown>) => {
      const out = startTemplate(t, ITEM, answers);
      return 'refused' in out ? [out.refused.question, out.refused.message] : null;
    };
    expect(said(template(), { nope: 1 })).toEqual([
      'nope',
      'it asks who, channel, word, them, plan, and not nope',
    ]);
    expect(said(template({ questions: undefined }), { nope: 1 })).toEqual([
      'nope',
      'it asks nothing, so it takes no nope',
    ]);
    expect(said(template(), { channel: 'w1' })).toEqual([
      'channel',
      'channel takes {via, webhook}',
    ]);
    expect(said(template(), { channel: { webhook: 'w1', text: 'x' } })![0]).toBe('channel');
    expect(said(template())).toEqual([
      'channel',
      'answer channel (Which channel?): {via, webhook}',
    ]);
    expect(said(template({ questions: undefined }))).toBeNull();
    expect(answerShape({ sets: ['days'] })).toBe('days');
  });
});

describe('which templates are on', () => {
  const make = (id: string, name: string, over: Partial<ItemRuleBody>, more = {}): ItemTemplate =>
    template({
      id,
      name,
      questions: undefined,
      build: () => ({ body: body({ conditions: [], ...over, name }), picks: [] }),
      ...more,
    });
  const form = { kind: 'contact_answered' };
  const card = { kind: 'answer_card' };
  const LIST = [
    make('mail', 'Mail Me', { trigger: form, steps: [email({ owner: true })] }),
    make('card', 'Make a Card', { trigger: form, steps: [card] }),
    make('later', 'Follow Up', {
      trigger: form,
      steps: [{ kind: 'wait', hours: 48 }, email({ owner: true })],
    }),
    make('shut', 'Closed', { trigger: { kind: 'on_date' }, steps: [{ kind: 'notice' }] }),
    make('sale', 'Sale', { trigger: { kind: 'on_date' }, steps: [{ kind: 'notice' }] }),
  ];
  const on = (over: object) => [...templatesOn(LIST, [{ ...body(), name: 'Mine', ...over }], ITEM)];

  it('knows one by what it does, whatever else it does too', () => {
    expect(on({ trigger: form, steps: [email({ owner: true })] })).toEqual(['mail']);
    expect(on({ trigger: form, steps: [card, { kind: 'notify' }] })).toEqual(['card']);
    expect(on({ trigger: { kind: 'joined' }, steps: [email({})] })).toEqual([]);
    expect(on({ trigger: form, steps: [email({})], enabled: false })).toEqual([]);
  });

  it('tells one that waits or branches from one that does not', () => {
    const wait = { kind: 'wait', hours: 1 };
    expect(on({ trigger: form, steps: [wait, email({})] })).toEqual(['later']);
    const branch = { kind: 'if', conditions: [], then: [email({})], else: [card] };
    expect(on({ trigger: form, steps: [branch] })).toEqual([]);
  });

  it('goes by the name where two do the same', () => {
    const notice = { trigger: { kind: 'on_date' }, steps: [{ kind: 'notice' }] };
    expect(on(notice)).toEqual([]);
    expect(on({ ...notice, name: 'Sale 2' })).toEqual(['sale']);
  });
});

describe('a kind an app has no use for', () => {
  const kinds = defineItemKinds({
    itemWord: 'site',
    collab: true,
    tabTemplates: false,
    hidden: ['tab_added', 'site_publish'],
  });

  it('is in no format and no picker, and a rule saved with one still reads', () => {
    const format = itemRuleFormat(kinds);
    expect(format.trigger).not.toContain('tab_added');
    expect(format.trigger).toContain('tab_removed');
    expect(format.steps).not.toContain('site_publish');
    expect(offered(kinds.triggers).map((t) => t.kind)).not.toContain('tab_added');
    expect(kinds.trigger('tab_added')!.name).toBe('Tab Added');
    const rule = body({
      trigger: { kind: 'tab_added' },
      conditions: [],
      steps: [{ kind: 'take_snapshot', name: 'Kept' }],
    });
    expect(readItemRule(rule, kinds)).toHaveProperty('body');
  });
});
