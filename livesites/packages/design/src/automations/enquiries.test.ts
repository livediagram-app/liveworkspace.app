import { describe, expect, it } from 'vitest';
import {
  itemRuleSentence,
  itemValueKnown,
  itemValueOptions,
  readItemRule,
  ruleLeftToPick,
  sentenceText,
  type ItemHoldContext,
  type ItemPart,
  type ItemRule,
} from '@liveworkspace/automations/item';
import { KINDS } from './kinds';
import { ANSWER, ANSWER_CARD, CONTACT_ANSWERED, NOT_REPLIED, enquiryOf } from './enquiries';
import {
  answerCardStep,
  answerEmail,
  answerMessage,
  formRule,
  formRulesOf,
  hearsForm,
  ownerEmail,
  placesOf,
  runsForAnswer,
  withPlace,
  withoutPlace,
} from './form-rules';

const made = { timeZone: 'Europe/London', rules: [] };
const FORM = { section: 'sec_1', page: 'Order' };
const PLAN = { planId: 'plan_1', planName: 'Leads', cardTypeId: 'lead', status: 'new' };
const rule = (over: object) => ({
  name: 'R',
  trigger: { kind: CONTACT_ANSWERED },
  conditions: [],
  steps: [],
  chain: false,
  timeZone: 'UTC',
  ...over,
});
const read = (over: object) => readItemRule(rule(over), KINDS);
const slack = answerMessage('slack', { id: 'wh_1', name: 'Team' });
const branch = (text = 'cake', over: object = {}): ItemPart => ({
  kind: 'if',
  conditions: [{ kind: ANSWER, field: 'all', op: 'contains', text, ...over }],
  then: [answerEmail({ person: 'user_2' })],
  else: [ownerEmail()],
});

describe('Contact Form Answered', () => {
  const def = KINDS.trigger(CONTACT_ANSWERED)!;
  const event = { id: 'e', kind: CONTACT_ANSWERED, at: 1, data: { enquiry: 'q1', form: 'sec_1' } };

  it('hears its own form, or any on the site', () => {
    expect(def.matches({ kind: CONTACT_ANSWERED }, event)).toBe(true);
    expect(def.matches({ kind: CONTACT_ANSWERED, form: 'sec_1' }, event)).toBe(true);
    expect(def.matches({ kind: CONTACT_ANSWERED, form: 'sec_2' }, event)).toBe(false);
    expect(enquiryOf(event)).toBe('q1');
    expect(enquiryOf({})).toBeNull();
  });

  it('goes on past a failed step, and has a visitor behind it but nobody of the site', () => {
    expect(def).toMatchObject({ keepsGoing: true, personless: true, visitor: 'answer.email' });
  });

  it('offers an answer’s values, a field’s by its id, and only here', () => {
    const place = (kind: string) => ({ trigger: { kind }, afterAi: false });
    for (const name of ['answer.all', 'answer.email', 'answer.n_abc-1']) {
      expect(itemValueKnown(KINDS, place(CONTACT_ANSWERED), name)).toBe(true);
      expect(itemValueKnown(KINDS, place('manual'), name)).toBe(false);
    }
    expect(itemValueOptions(KINDS, place(CONTACT_ANSWERED)).map((o) => o.label)).toEqual(
      expect.arrayContaining(['Every Answer', 'Visitor’s Email']),
    );
    expect(itemValueOptions(KINDS, place(CONTACT_ANSWERED)).map((o) => o.name)).not.toContain(
      'answer.',
    );
  });

  it('never lets a visitor’s address be who a rule emails', () => {
    for (const to of [
      { addresses: ['{{answer.email}}'] },
      { person: '{{answer.email}}' },
      { trigger: true },
    ])
      expect(read({ steps: [{ ...ownerEmail(), to }] })).toHaveProperty('error');
  });
});

describe('its own step and conditions', () => {
  it('read back as written, and belong to this trigger alone', () => {
    const card = answerCardStep(PLAN);
    const conditions = [
      { kind: ANSWER, field: 'f1', label: 'Message', op: 'is', text: 'Yes', not: true },
      { kind: ANSWER, field: 'f1', op: 'empty' },
      { kind: NOT_REPLIED },
    ];
    const out = read({ steps: [card], conditions });
    expect(out).toMatchObject({ body: { steps: [card], conditions } });
    for (const over of [{ steps: [card] }, ...conditions.map((c) => ({ conditions: [c] }))])
      expect(read({ ...over, trigger: { kind: 'manual' } })).toHaveProperty('error');
    expect(read({ conditions: [{ kind: ANSWER, field: 'f1', op: 'like' }] })).toHaveProperty(
      'error',
    );
  });

  it('a card with no plan is saved, and left to pick', () => {
    const out = read({ steps: [{ kind: ANSWER_CARD, planId: '' }] });
    expect('body' in out && ruleLeftToPick(out.body, KINDS)).toBe(true);
  });

  it('answer as they say, any case, and never repeat what was written', () => {
    const said: Record<string, string> = { 'answer.f1': 'Two CAKES please', 'answer.all': 'x' };
    const ctx = { value: (n: string) => said[n] ?? '' } as unknown as ItemHoldContext;
    const holds = (c: object) =>
      KINDS.condition(ANSWER)!.holds({ kind: ANSWER, field: 'f1', ...c }, ctx);
    expect(holds({ op: 'contains', text: 'cake' }).ok).toBe(true);
    expect(holds({ op: 'contains', text: 'cake', not: true }).ok).toBe(false);
    expect(holds({ op: 'is', text: 'two cakes please' }).ok).toBe(true);
    expect(holds({ op: 'empty' }).ok).toBe(false);
    expect(holds({ op: 'empty', field: 'f2' }).ok).toBe(true);
    expect(holds({ op: 'contains', text: 'cake' }).text).not.toContain('Two');
    const replied = (v: string) =>
      KINDS.condition(NOT_REPLIED)!.holds({ kind: NOT_REPLIED }, { ...ctx, value: () => v }).ok;
    expect([replied(''), replied('1')]).toEqual([true, false]);
  });
});

describe('the form’s rule', () => {
  const own = (steps: ItemPart[], over: object = {}) =>
    ({ id: 'r1', enabled: true, ...formRule(FORM, steps, made), ...over }) as unknown as ItemRule;

  it('is an ordinary rule, named for its page', () => {
    const body = formRule(FORM, [ownerEmail(), answerCardStep(PLAN), slack], made);
    expect(readItemRule(body, KINDS)).toEqual({ body });
    expect(body.name).toBe('Enquiries from Order');
    expect(formRule(FORM, [], { ...made, rules: [{ id: 'x', name: body.name }] }).name).toBe(
      'Enquiries from Order 2',
    );
    expect(
      sentenceText(itemRuleSentence(own([ownerEmail()]), KINDS, { itemWord: 'site' })),
    ).toContain('The Form on Order Answered');
  });

  it('is the switches’ own while it is plain places in a row', () => {
    const r = own([ownerEmail(), answerCardStep(PLAN)]);
    expect(formRulesOf([r], 'sec_1')).toMatchObject({ kind: 'own', rule: { id: 'r1' } });
    expect(formRulesOf([r], 'sec_2')).toEqual({ kind: 'none' });
    expect(hearsForm(r, 'sec_1')).toBe(true);
  });

  it('is the person’s own, listed only, with a condition, an If / Else, a Wait, another step or a second rule', () => {
    const plain = own([ownerEmail()]);
    for (const rules of [
      [own([ownerEmail()], { conditions: [{ kind: NOT_REPLIED }] })],
      [own([branch()])],
      [own([{ kind: 'wait', hours: 2 }, ownerEmail()])],
      [own([{ kind: 'take_snapshot', name: 'x' }, ownerEmail()])],
      [own([ownerEmail()], { trigger: { kind: CONTACT_ANSWERED } })],
      [plain, own([slack], { id: 'r2' })],
    ])
      expect(formRulesOf(rules, 'sec_1').kind).toBe('custom');
  });

  it('leaves out a rule that is off beside one that is on', () => {
    const off = own([slack], { id: 'r2', enabled: false });
    expect(formRulesOf([off, own([ownerEmail()])], 'sec_1')).toMatchObject({
      kind: 'own',
      rule: { id: 'r1' },
    });
    expect(formRulesOf([off], 'sec_1')).toMatchObject({ kind: 'own', rule: { id: 'r2' } });
  });

  it('says where an If / Else sends, and when', () => {
    expect(placesOf({ steps: [branch()] }).map((p) => [p.key, p.at, p.when])).toEqual([
      ['email:user_2', '0.then.0', 'When it says “cake”'],
      ['email:owner', '0.else.0', 'Everything else'],
    ]);
    expect(placesOf({ steps: [branch('x', { not: true })] })[0]!.when).toBe(
      'When its conditions hold',
    );
  });

  it('knows a place by where it is, however the steps are moved', () => {
    const steps = [slack, ownerEmail(), { ...ownerEmail(), subject: 'Again' }];
    const keys = (s: ItemPart[]) => placesOf({ steps: s }).map((p) => p.key);
    expect(keys(steps)).toEqual(['notify:wh_1', 'email:owner', 'email:owner#2']);
    expect(keys([...steps].reverse()).sort()).toEqual(keys(steps).sort());
    expect(keys([answerEmail({ addresses: ['a@b.co'] }), answerCardStep(PLAN)])).toEqual([
      'email:addresses',
      'card:plan_1',
    ]);
    expect(
      keys([{ kind: 'space_post', target: { app: 'livehuddle', item: 's1', title: '' } }]),
    ).toEqual(['space_post:s1']);
  });

  it('a reminder beside it is no second rule, and is sent though the answer was', () => {
    const plain = own([ownerEmail()]);
    const late = own([{ kind: 'wait', hours: 48 }, ownerEmail()], {
      id: 'r2',
      conditions: [{ kind: NOT_REPLIED }],
    });
    expect(formRulesOf([late, plain], 'sec_1')).toMatchObject({ kind: 'own', rule: { id: 'r1' } });
    expect(placesOf(late).map((p) => p.key)).toEqual(['later:email:owner']);
    const both = placesOf({ steps: [ownerEmail(), { kind: 'wait', hours: 1 }, ownerEmail()] });
    expect(both.map((p) => p.key)).toEqual(['email:owner', 'later:email:owner']);
  });

  it('a switch adds, changes and takes away one place', () => {
    const steps = withPlace([ownerEmail()], answerCardStep(PLAN));
    expect(steps).toHaveLength(2);
    const moved = withPlace(steps, answerCardStep({ ...PLAN, planId: 'plan_2' }), 'card:plan_1');
    expect(placesOf({ steps: moved }).map((p) => p.key)).toEqual(['email:owner', 'card:plan_2']);
    expect(withoutPlace(moved, 'email:owner')).toHaveLength(1);
    expect(withoutPlace(moved, 'email:nobody')).toEqual(moved);
  });

  it('costs one run however many places, and one more for each message', () => {
    const cost = (steps: ItemPart[]) => runsForAnswer(placesOf({ steps })).runs;
    expect(cost([])).toBe(0);
    expect(cost([ownerEmail(), answerCardStep(PLAN)])).toBe(1);
    expect(cost([ownerEmail(), slack])).toBe(2);
  });
});
