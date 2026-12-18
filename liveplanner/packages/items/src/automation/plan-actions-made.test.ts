import { describe, expect, it } from 'vitest';
import type { ItemTypeDef } from '../item-types';
import { cardlessCard, madeCardSteps, runsWithoutCard } from './incoming';
import { planActions, type PlannedRun, type PlannedWrites } from './plan-actions';
import { readRuleBody } from './validate';
import { emailFieldRefusal, ruleSetsFields, setFieldRefusal } from './set-field-check';
import { actionChip } from './sentence';
import { automationRuleSummary } from './summary';
import { ruleNeeds } from './attention';
import { namedRuleBody } from './named';
import { fillValues } from './values';
import type { AutomationAction, AutomationStep } from './types';
import { BUG, NOTE, OUTLINE, SAM, bug, ctxFor, ruleBody } from './test-fixtures';

// docs/specs/026-plan/automations.md "Steps build on each other" (Work Tracker 1905) and "An Email field of the card"
// (Work Tracker 1914).

const FEEDBACK: ItemTypeDef = {
  id: 'feedback',
  label: 'Feedback',
  newTitle: 'New feedback',
  glyph: 'item',
  color: '#2563eb',
  fields: ['title', 'description', 'status', 'priority', 'f-email', 'f-response'],
  custom: [
    { id: 'f-email', label: 'Email Address', kind: 'email' },
    { id: 'f-response', label: 'Response', kind: 'longtext' },
  ],
  statuses: ['todo', 'doing', 'done'],
  defaultStatus: 'doing',
};
const PLAN = { ...OUTLINE, types: [BUG, NOTE, FEEDBACK] };
const MADE = { id: 'made-1', key: 77 };
const urlOf = (id: string) => `https://app.test/project/p1?card=${id}`;

const done = (planned: PlannedRun): PlannedWrites & { lines: PlannedRun['lines'] } => {
  if ('failed' in planned) throw new Error(planned.failed);
  return planned;
};
const texts = (planned: PlannedRun) => planned.lines.map((l) => l.text);

const createFeedback: AutomationAction = {
  kind: 'create_card',
  type: 'feedback',
  title: '{{webhook.title}}',
  fields: [{ field: 'f-email', text: '{{webhook.email}}' }],
};
const emailField = (field = 'f-email'): AutomationAction => ({
  kind: 'email',
  to: { field },
  subject: 'Thanks for {{card.title}}',
  body: 'We logged it as {{card.key}}: {{card.url}}',
});

describe('Create Card hands its card on', () => {
  it('in a run with no card: Send Email after Create Card goes to the new card’s Email field', () => {
    const planned = done(
      planActions(
        [createFeedback, emailField()],
        ctxFor(cardlessCard(), {
          outline: PLAN,
          cardless: true,
          made: MADE,
          urlOf,
          webhook: { title: 'Slow board', email: 'Ana@Example.com' },
        }),
      ),
    );
    expect(planned.patch).toEqual({});
    expect(planned.emails).toEqual([]);
    const [card] = planned.created;
    expect(card).toMatchObject({
      type: 'feedback',
      id: 'made-1',
      key: 77,
      status: 'doing',
      fields: { title: 'Slow board', 'f-email': 'Ana@Example.com' },
    });
    expect(card!.then!.emails).toEqual([
      {
        to: null,
        addresses: ['ana@example.com'],
        field: true,
        subject: 'Thanks for Slow board',
        body: `We logged it as F-77: ${urlOf('made-1')}`,
      },
    ]);
    // A run with no card: its lines carry no number (the Audit Trail's Card names the new card).
    expect(texts(planned)).toEqual([
      'Create Feedback "Slow board"',
      'Send Email to ana@example.com',
    ]);
  });

  it('in a run with a card: the steps before act on the triggering card, the steps after on the new one', () => {
    const card = bug({ priority: 'low' });
    const steps: AutomationStep[] = [
      { kind: 'add_label', label: 'triaged' },
      { kind: 'create_card', type: 'feedback', title: 'Reply to {{card.title}}' },
      { kind: 'set_field', field: 'priority', value: { text: 'high' } },
      { kind: 'move', status: 'done' },
      { kind: 'comment', text: '{{card.key}} {{card.title}} is {{card.field.Priority}}' },
      {
        kind: 'if',
        conditions: [{ kind: 'column', statuses: ['done'] }],
        then: [{ kind: 'flag' }],
        else: [{ kind: 'archive' }],
      },
    ];
    const planned = done(planActions(steps, ctxFor(card, { outline: PLAN, made: MADE, urlOf })));
    // One write to the triggering card, holding only the step before Create Card.
    expect(planned.patch).toEqual({ set: { labels: ['triaged'] } });
    expect(planned.comments).toEqual([]);
    expect(planned.created).toHaveLength(1);
    expect(planned.created[0]).toMatchObject({
      type: 'feedback',
      status: 'done',
      fields: { title: 'Reply to Login fails', priority: 'high', flagged: true },
      then: { comments: ['F-77 Reply to Login fails is High'] },
    });
    expect(planned.created[0]!.fields).not.toHaveProperty('archived');
    expect(texts(planned)).toEqual([
      'Add Label triaged',
      'Create Feedback "Reply to Login fails"',
      'F-77 Set Priority to High',
      'F-77 Move to Done',
      'F-77 Add Comment',
      'Column is Done (Done)',
      'F-77 Flag',
    ]);
  });

  it('heads the lines "New card" when the run has no number for it (a pure plan)', () => {
    const planned = done(
      planActions(
        [{ kind: 'create_card', type: 'note', title: 'n' }, { kind: 'flag' }],
        ctxFor(bug(), { outline: PLAN }),
      ),
    );
    expect(texts(planned).at(-1)).toBe('New card Flag');
    expect(planned.created[0]).not.toHaveProperty('id');
  });

  it('reaches the triggering card only through Link Back In and a branch after it', () => {
    const card = bug();
    const planned = done(
      planActions(
        [
          { kind: 'create_card', type: 'note', title: 'Linked', linkField: 'f-links' },
          {
            kind: 'for',
            related: { kind: 'linked' },
            conditions: [],
            then: [{ kind: 'add_label', label: 'has-note' }],
          },
        ],
        ctxFor(card, { outline: PLAN, made: MADE, urlOf, items: [card] }),
      ),
    );
    expect(planned.created[0]!.fields['f-links']).toEqual([card.id]);
    expect(planned.related).toHaveLength(1);
    expect(planned.related[0]).toMatchObject({
      card: { id: card.id },
      patch: { set: { labels: ['has-note'] } },
    });
  });

  it('Copy Card does not hand its copy on', () => {
    const planned = done(
      planActions(
        [{ kind: 'copy_card' }, { kind: 'flag' }],
        ctxFor(bug(), { outline: PLAN, made: MADE }),
      ),
    );
    expect(planned.patch).toEqual({ set: { flagged: true } });
    expect(planned.created[0]).not.toHaveProperty('then');
  });

  it('refuses a second card after the handover, as the run’s one card', () => {
    const planned = planActions(
      [{ kind: 'create_card', type: 'note', title: 'a' }, { kind: 'copy_card' }],
      ctxFor(bug(), { outline: PLAN, made: MADE }),
    );
    expect('failed' in planned && planned.failed).toBe('A run makes up to 1 card');
  });

  it('plans the steps after an AI step on the new card, from the card the steps before left', () => {
    const planned = done(
      planActions(
        [
          { kind: 'create_card', type: 'feedback', title: 'n' },
          { kind: 'ai', task: 'summarise', field: 'f-response' },
          { kind: 'flag' },
        ],
        ctxFor(bug(), { outline: PLAN, made: MADE, urlOf }),
      ),
    );
    expect(planned.created[0]).toMatchObject({ id: 'made-1', fields: { title: 'n' } });
    const [ai] = planned.ai!;
    expect(ai!.after!.from.id).toBe('made-1');
    expect(ai!.after!.patch).toEqual({ set: { flagged: true } });
    expect(ai!.after!.created).toEqual([]);
    expect(texts(planned).at(-1)).toBe('F-77 Flag');
    // The rest planned afresh on the new card (the api's replan) keeps its number on the lines.
    const after = done(
      planActions(
        [
          { kind: 'create_card', type: 'feedback', title: 'n' },
          { kind: 'ai', task: 'summarise', field: 'f-response' },
          { kind: 'flag' },
        ],
        ctxFor(ai!.after!.from, { outline: PLAN, made: MADE, url: urlOf('made-1') }),
        { from: 2, carry: ai!.carry, prefix: 'F-77 ' },
      ),
    );
    expect(after.patch).toEqual({ set: { flagged: true } });
    expect(texts(after)).toEqual(['F-77 Flag']);
  });
});

describe('each step reads the card as the steps before it left it', () => {
  it('an If on Priority after Set Field of Priority reads the priority it set', () => {
    const steps: AutomationStep[] = [
      { kind: 'set_field', field: 'priority', value: { text: 'high' } },
      {
        kind: 'if',
        conditions: [{ kind: 'field', field: 'priority', op: 'is', value: 'high' }],
        then: [{ kind: 'add_label', label: 'hot' }],
        else: [{ kind: 'add_label', label: 'cold' }],
      },
      { kind: 'comment', text: 'Now {{card.field.Priority}}' },
    ];
    const planned = done(planActions(steps, ctxFor(bug({ priority: 'low' }), { outline: PLAN })));
    expect(planned.patch).toEqual({ set: { priority: 'high', labels: ['hot'] } });
    expect(planned.comments).toEqual(['Now High']);
  });

  it('a Send Email after Set Field of the Email field sends to the address it set', () => {
    const card = bug({}, { type: 'feedback' });
    const planned = done(
      planActions(
        [{ kind: 'set_field', field: 'f-email', value: { text: 'new@example.com' } }, emailField()],
        ctxFor(card, { outline: PLAN }),
      ),
    );
    expect(planned.emails[0]!.addresses).toEqual(['new@example.com']);
  });
});

describe('Send Email to an Email field of the card', () => {
  const feedback = (email: string | undefined) => bug({ 'f-email': email }, { type: 'feedback' });
  const plan = (card = feedback('ana@example.com'), action = emailField()) =>
    planActions([action], ctxFor(card, { outline: PLAN }));

  it('sends to the address the field holds, lower case', () => {
    const planned = done(plan(feedback(' Ana@Example.COM ')));
    expect(planned.emails).toEqual([
      expect.objectContaining({ to: null, addresses: ['ana@example.com'], field: true }),
    ]);
    expect(texts(planned)).toEqual(['Send Email to ana@example.com']);
  });

  it.each([
    ['empty', feedback(undefined), 'Not emailed: Email Address is empty'],
    [
      'not an address',
      feedback('ana at example'),
      'Not emailed: Email Address is not an email address',
    ],
    [
      'a header trick',
      feedback('a@b.co>, x@y.co'),
      'Not emailed: Email Address is not an email address',
    ],
    ['a type without it', bug(), 'Not emailed: a Bug card has no Email Address'],
  ])('sends nothing when the field is %s, the run Skipped with the reason', (_, card, why) => {
    const planned = done(plan(card));
    expect(planned.emails).toEqual([expect.objectContaining({ skipped: why })]);
    expect(planned.emails[0]).not.toHaveProperty('addresses');
    expect(planned.lines).toEqual([{ kind: 'action', ok: false, text: why }]);
  });

  it('fails gone when the field left the plan', () => {
    const planned = plan(feedback('a@b.co'), emailField('f-gone'));
    expect('failed' in planned && planned.gone).toEqual({ kind: 'field', id: 'f-gone' });
  });

  it('works on a related card in a branch, from its own field', () => {
    const related = feedback('rel@example.com');
    const card = bug({}, { type: 'feedback', fields: { title: 't', 'f-parent': related.id } });
    const planned = done(
      planActions(
        [{ kind: 'for', related: { kind: 'linked' }, conditions: [], then: [emailField()] }],
        ctxFor(
          { ...card, fields: { ...card.fields, 'f-links': [related.id] } },
          {
            outline: {
              ...PLAN,
              types: [
                BUG,
                {
                  ...NOTE,
                  id: 'feedback',
                  fields: [...NOTE.fields, 'f-email'],
                  custom: [...NOTE.custom!, FEEDBACK.custom![0]!],
                },
              ],
            },
            items: [related],
          },
        ),
      ),
    );
    expect(planned.related[0]?.emails[0]?.addresses).toEqual(['rel@example.com']);
  });

  it('is saved as an Email field, refused for any other kind, and read for the plan’s types', () => {
    const body = ruleBody({ steps: [emailField()] });
    const read = readRuleBody(body);
    expect('body' in read && read.body.steps[0]).toEqual(emailField());
    expect(ruleSetsFields(body)).toBe(true);
    expect(setFieldRefusal(body, PLAN.types)).toBeNull();
    const wrong = ruleBody({
      steps: [
        {
          kind: 'if',
          conditions: [],
          then: [emailField('f-response')],
          else: [],
        },
      ],
    });
    expect(emailFieldRefusal(wrong, PLAN.types)).toEqual({
      path: 'steps.0.then.0.to.field',
      message: 'Response is not an Email field: Send Email goes to an Email field',
    });
    expect(setFieldRefusal(wrong, PLAN.types)).not.toBeNull();
    // In a branch too.
    const inBranch = ruleBody({
      steps: [
        {
          kind: 'for',
          related: { kind: 'linked' },
          conditions: [],
          then: [emailField('f-response')],
        },
      ],
    });
    expect(ruleSetsFields(inBranch)).toBe(true);
    expect(emailFieldRefusal(inBranch, PLAN.types)?.path).toBe('steps.0.then.0.to.field');
    // And in an If's Else.
    const inElse = ruleBody({
      steps: [
        { kind: 'if', conditions: [], then: [emailField()], else: [emailField('f-response')] },
      ],
    });
    expect(ruleSetsFields(inElse)).toBe(true);
    expect(emailFieldRefusal(inElse, PLAN.types)?.path).toBe('steps.0.else.0.to.field');
    // A field the plan lacks is attention's, never a refusal.
    expect(emailFieldRefusal(ruleBody({ steps: [emailField('f-gone')] }), PLAN.types)).toBeNull();
    expect(ruleNeeds(ruleBody({ steps: [emailField('f-gone')] }), PLAN)).toEqual([
      'Field f-gone is gone',
    ]);
    const bad = readRuleBody({ ...body, steps: [{ ...emailField(), to: { field: 7 } }] });
    expect('body' in bad).toBe(false);
  });

  it('reads as the field’s name in the sentence, and never the address in the summary', () => {
    const outline = { types: PLAN.types, statuses: new Map<string, string>(), people: PLAN.people };
    expect(actionChip(emailField(), outline as never)).toBe('Email the Card’s Email Address');
    // A field named just Email reads naturally, never "Email Email".
    const named = {
      ...outline,
      types: PLAN.types.map((t) => ({
        ...t,
        custom: t.custom?.map((f) => (f.kind === 'email' ? { ...f, label: 'Email' } : f)),
      })),
    };
    expect(actionChip(emailField(), named as never)).toBe('Email the Card’s Email');
    const summary = JSON.stringify(
      automationRuleSummary(
        { ...ruleBody({ steps: [emailField()] }), made: { by: SAM, at: 0 } } as never,
        outline,
      ),
    );
    expect(summary).not.toContain('f-email');
    expect(summary).toContain("Email a Card's Email Address");
  });

  it('names the field by its name for agents', () => {
    const named = namedRuleBody(
      ruleBody({
        steps: [{ ...emailField(), to: { field: 'Email Address' } } as AutomationAction],
      }),
      { statuses: PLAN.statuses, types: PLAN.types, people: [SAM], tabs: [] },
    );
    expect((named.steps[0] as { to: unknown }).to).toEqual({ field: 'f-email' });
  });
});

describe('{{card.comments}}', () => {
  it('reads the comments of the card they were read for, and nothing for another card', () => {
    const card = bug();
    const comments = { card: card.id, text: 'Ana: slow\n  Ben: fixed' };
    const planned = done(
      planActions(
        [
          { kind: 'comment', text: 'Was: {{card.comments}}' },
          { kind: 'create_card', type: 'note', title: 'n' },
          { kind: 'comment', text: 'New: [{{card.comments}}]' },
        ],
        ctxFor(card, { outline: PLAN, made: MADE, comments }),
      ),
    );
    expect(planned.comments).toEqual(['Was: Ana: slow\n  Ben: fixed']);
    expect(planned.created[0]!.then!.comments).toEqual(['New: []']);
  });

  it('reads nothing in a run with no card', () => {
    const ctx = ctxFor(cardlessCard(), { outline: PLAN, cardless: true });
    expect(
      fillValues('[{{card.comments}}]', {
        card: ctx.card,
        type: BUG,
        outline: PLAN,
        url: '',
        person: '',
        rule: '',
        now: 0,
        timeZone: 'UTC',
        cardless: true,
        comments: { card: '', text: 'x' },
      }),
    ).toBe('[]');
  });

  it('is a value the builder knows', () => {
    expect(
      'body' in readRuleBody(ruleBody({ steps: [{ kind: 'comment', text: '{{card.comments}}' }] })),
    ).toBe(true);
  });
});

describe('runsWithoutCard after a Create Card (Incoming Webhook)', () => {
  const create: AutomationAction = { kind: 'create_card', type: 'feedback', title: 't' };
  it('allows card steps after a Create Card, never before one', () => {
    expect(runsWithoutCard(ruleBody({ steps: [create, emailField(), { kind: 'flag' }] }))).toBe(
      true,
    );
    expect(runsWithoutCard(ruleBody({ steps: [{ kind: 'flag' }, create] }))).toBe(false);
    expect(
      runsWithoutCard(
        ruleBody({
          steps: [
            { kind: 'notify', via: 'slack', webhook: 'w', text: 'x' },
            create,
            { kind: 'ai', task: 'summarise' },
          ],
        }),
      ),
    ).toBe(true);
    expect(
      runsWithoutCard(ruleBody({ steps: [{ ...create, copy: ['labels'] }, { kind: 'flag' }] })),
    ).toBe(false);
  });

  it('says when its card steps act on the card it makes', () => {
    expect(madeCardSteps(ruleBody({ steps: [create, emailField()] }))).toBe(true);
    expect(madeCardSteps(ruleBody({ steps: [create] }))).toBe(false);
    expect(
      madeCardSteps(
        ruleBody({ steps: [create, { kind: 'notify', via: 'slack', webhook: 'w', text: 'x' }] }),
      ),
    ).toBe(false);
    expect(madeCardSteps(ruleBody({ steps: [{ kind: 'flag' }, create, { kind: 'flag' }] }))).toBe(
      false,
    );
  });
});
