import { describe, expect, it } from 'vitest';
import type { ItemTypeDef } from '../item-types';
import { ITEM_DESCRIPTION_MAX } from '../limits';
import {
  CREATE_FIELD_KINDS,
  MEDIA_IMAGE_ID_MAX,
  createFieldValue,
  isCreateFieldKind,
  isMediaImageId,
  isWebAddress,
} from './create-fields';
import { readRuleBody } from './validate';
import { planActions } from './plan-actions';
import { cardlessCard } from './incoming';
import { ruleSetsFields, setFieldRefusal } from './set-field-check';
import { actionChip } from './sentence';
import { namedRuleBody } from './named';
import { ruleNeeds } from './attention';
import { RULE_STEPS_FORMAT } from './rule-format';
import type { AutomationAction, AutomationStep } from './types';
import { BUG, NOTE, OUTLINE, SAM, ALI, bug, ctxFor, ruleBody } from './test-fixtures';

// docs/specs/026-plan/automations.md "Create Card's Description and fields".

const FEEDBACK: ItemTypeDef = {
  id: 'feedback',
  label: 'Feedback',
  newTitle: 'New feedback',
  glyph: 'item',
  color: '#2563eb',
  fields: [
    'title',
    'description',
    'status',
    'f-screenshot',
    'f-email-address',
    'f-feeling',
    'f-app',
    'f-page',
    'f-note',
    'f-long',
    'f-shots',
    'f-score',
  ],
  custom: [
    { id: 'f-screenshot', label: 'Screenshot', kind: 'image' },
    { id: 'f-email-address', label: 'Email Address', kind: 'email' },
    {
      id: 'f-feeling',
      label: 'Feeling',
      kind: 'choice',
      options: ['Frustrated', 'Confused', 'Okay', 'Happy', 'Love It'],
    },
    { id: 'f-app', label: 'App', kind: 'choice', options: ['liveworkspace', 'liveplanner'] },
    { id: 'f-page', label: 'Page', kind: 'link' },
    { id: 'f-note', label: 'Note', kind: 'text' },
    { id: 'f-long', label: 'Story', kind: 'longtext' },
    { id: 'f-shots', label: 'Shots', kind: 'image', multiple: true },
    { id: 'f-score', label: 'Score', kind: 'number' },
  ],
  statuses: ['todo'],
};

const PLAN = { ...OUTLINE, types: [BUG, NOTE, FEEDBACK] };
const UUID = '3f2a9c1e-7b4d-4e8a-9c0f-1a2b3c4d5e6f';

const feedbackRule = (extra: Partial<AutomationAction & { kind: 'create_card' }> = {}) =>
  ({
    kind: 'create_card',
    type: 'feedback',
    title: '{{webhook.title}}',
    status: 'todo',
    description: '{{webhook.description}}',
    fields: [
      { field: 'f-screenshot', text: '{{webhook.screenshot}}' },
      { field: 'f-email-address', text: '{{webhook.email}}' },
      { field: 'f-feeling', text: '{{webhook.feeling}}' },
      { field: 'f-app', text: '{{webhook.app}}' },
      { field: 'f-page', text: '{{webhook.page}}' },
    ],
    ...extra,
  }) as const satisfies AutomationAction;

// A webhook run with no card, as the api plans one.
const webhookRun = (webhook: Record<string, string>, steps: AutomationStep[] = [feedbackRule()]) =>
  planActions(steps, {
    ...ctxFor(cardlessCard(), { outline: PLAN }),
    webhook,
    cardless: true,
  });

describe('a field’s value from its filled-in text', () => {
  const def = (id: string) => FEEDBACK.custom!.find((f) => f.id === id)!;

  it('sets only Text, Long Text, Choice, Link, Email and Image fields', () => {
    expect(CREATE_FIELD_KINDS).toEqual(['text', 'longtext', 'choice', 'link', 'email', 'image']);
    expect(isCreateFieldKind('choice')).toBe(true);
    expect(isCreateFieldKind('number')).toBe(false);
    expect(createFieldValue(def('f-score'), '4')).toEqual({ empty: 'a field a rule never sets' });
  });

  it('leaves the field empty, saying nothing, for text that fills in to nothing', () => {
    for (const id of ['f-note', 'f-feeling', 'f-page', 'f-email-address', 'f-screenshot'])
      expect(createFieldValue(def(id), '  ')).toEqual({ empty: '' });
  });

  it('reads Text and Long Text as the text, trimmed and cut at the field’s limit', () => {
    expect(createFieldValue(def('f-note'), '  hi ')).toEqual({ value: 'hi' });
    expect(createFieldValue(def('f-note'), 'x'.repeat(2500))).toEqual({ value: 'x'.repeat(2000) });
    const long = createFieldValue(def('f-long'), 'y'.repeat(12_000));
    expect('value' in long && (long.value as string).length).toBe(10_000);
  });

  it('reads a Choice as the option it names in any case, never a new option', () => {
    expect(createFieldValue(def('f-feeling'), 'love it')).toEqual({ value: 'Love It' });
    expect(createFieldValue(def('f-feeling'), ' FRUSTRATED ')).toEqual({ value: 'Frustrated' });
    expect(createFieldValue(def('f-feeling'), 'Meh')).toEqual({ empty: 'no such option' });
  });

  it('reads a Link as an http or https address only', () => {
    expect(createFieldValue(def('f-page'), 'https://liveplanner.app/p/1')).toEqual({
      value: 'https://liveplanner.app/p/1',
    });
    expect(isWebAddress('http://example.com')).toBe(true);
    for (const bad of [
      'javascript:alert(1)',
      'ftp://x.com',
      'example.com',
      'https://a b.com',
      'https://',
    ])
      expect(isWebAddress(bad)).toBe(false);
    expect(createFieldValue(def('f-page'), 'not a url')).toEqual({ empty: 'not a web address' });
  });

  it('reads an Email as an address an Email field keeps', () => {
    expect(createFieldValue(def('f-email-address'), 'ana@example.com')).toEqual({
      value: 'ana@example.com',
    });
    expect(createFieldValue(def('f-email-address'), 'ana at example')).toEqual({
      empty: 'not an email address',
    });
  });

  it('reads an Image as a media picture id, a list on a Several Images field', () => {
    expect(createFieldValue(def('f-screenshot'), UUID)).toEqual({ value: UUID });
    expect(createFieldValue(def('f-shots'), UUID)).toEqual({ value: [UUID] });
    expect(createFieldValue(def('f-screenshot'), '../etc/passwd')).toEqual({
      empty: 'not a picture id',
    });
    expect(isMediaImageId('a'.repeat(MEDIA_IMAGE_ID_MAX))).toBe(true);
    expect(isMediaImageId('a'.repeat(MEDIA_IMAGE_ID_MAX + 1))).toBe(false);
    expect(isMediaImageId('')).toBe(false);
    expect(isMediaImageId('ab cd')).toBe(false);
    expect(isMediaImageId('img_01-AZ')).toBe(true);
  });
});

describe('the check of a Create Card’s Description and fields', () => {
  const read = (step: unknown) =>
    readRuleBody(ruleBody({ trigger: { kind: 'incoming_webhook' }, steps: [step as never] }));

  it('keeps them, values of the rule’s place allowed', () => {
    const r = read(feedbackRule());
    expect('body' in r && r.body.steps[0]).toEqual(feedbackRule());
  });

  it('drops an empty Description and an empty list', () => {
    const r = read(feedbackRule({ description: '  ', fields: [] }));
    expect('body' in r && r.body.steps[0]).not.toHaveProperty('description');
    expect('body' in r && r.body.steps[0]).not.toHaveProperty('fields');
  });

  it('refuses a field named twice, one with no text, more than 20, and an unknown value', () => {
    const twice = read(
      feedbackRule({
        fields: [
          { field: 'f-app', text: 'a' },
          { field: 'f-app', text: 'b' },
        ],
      }),
    );
    expect(twice).toMatchObject({ path: 'steps.0.fields.1.field' });
    expect(read(feedbackRule({ fields: [{ field: 'f-app', text: '' }] }))).toMatchObject({
      path: 'steps.0.fields.0.text',
    });
    const many = Array.from({ length: 21 }, (_, i) => ({ field: `f-${i}`, text: 'x' }));
    expect(read(feedbackRule({ fields: many }))).toMatchObject({ path: 'steps.0.fields' });
    const card = readRuleBody(
      ruleBody({ steps: [feedbackRule({ title: 't', description: '{{webhook.x}}', fields: [] })] }),
    );
    expect(card).toMatchObject({ path: 'steps.0.description' });
  });
});

describe('the save’s check against the card type', () => {
  const rule = (fields: { field: string; text: string }[]) =>
    ruleBody({ steps: [feedbackRule({ fields })] });

  it('reads the types for a Create Card that sets fields', () => {
    expect(ruleSetsFields(rule([{ field: 'f-app', text: 'x' }]))).toBe(true);
    expect(ruleSetsFields(ruleBody({ steps: [feedbackRule({ fields: undefined })] }))).toBe(false);
  });

  it('passes the kinds it sets, and a field the plan lacks (attention’s)', () => {
    expect(setFieldRefusal(rule(feedbackRule().fields.slice()), PLAN.types)).toBeNull();
    expect(setFieldRefusal(rule([{ field: 'f-gone', text: 'x' }]), PLAN.types)).toBeNull();
  });

  it('refuses a kind it never sets, and another type’s field, naming them', () => {
    expect(setFieldRefusal(rule([{ field: 'f-score', text: '3' }]), PLAN.types)).toEqual({
      path: 'steps.0.fields.0.field',
      message:
        'Score is a Number field: Create Card sets Text, Long Text, Choice, Link, Email and Image fields',
    });
    expect(
      setFieldRefusal(
        rule([
          { field: 'f-app', text: 'x' },
          { field: 'f-severity', text: 'x' },
        ]),
        PLAN.types,
      ),
    ).toEqual({ path: 'steps.0.fields.1.field', message: 'A Feedback card has no Severity' });
  });
});

describe('a webhook run’s Create Card', () => {
  it('fills the Description and every field from the payload', () => {
    const plan = webhookRun({
      title: 'Board is slow',
      description: 'It takes ages to load',
      feeling: 'Frustrated',
      screenshot: UUID,
      email: 'ana@example.com',
      app: 'liveplanner',
      page: 'https://www.liveplanner.app/p/1',
    });
    expect(plan).toMatchObject({
      created: [
        {
          type: 'feedback',
          status: 'todo',
          fields: {
            title: 'Board is slow',
            description: 'It takes ages to load',
            'f-screenshot': UUID,
            'f-email-address': 'ana@example.com',
            'f-feeling': 'Frustrated',
            'f-app': 'liveplanner',
            'f-page': 'https://www.liveplanner.app/p/1',
          },
        },
      ],
      lines: [{ ok: true, text: 'Create Feedback "Board is slow"' }],
    });
  });

  it('leaves fields empty for empty strings and missing values, without failing or a note', () => {
    const plan = webhookRun({
      title: 'Hi',
      description: '',
      feeling: '',
      screenshot: '',
      email: '',
    });
    expect(plan).toMatchObject({
      created: [{ fields: { title: 'Hi' } }],
      lines: [{ ok: true, text: 'Create Feedback "Hi"' }],
    });
    expect('created' in plan && Object.keys(plan.created[0]!.fields)).toEqual(['title']);
  });

  it('leaves a field it can’t take empty, saying which and why', () => {
    const plan = webhookRun({
      title: 'Hi',
      feeling: 'Meh',
      page: 'javascript:alert(1)',
      email: 'nope',
      screenshot: 'a b',
    });
    expect(plan).toMatchObject({
      created: [{ fields: { title: 'Hi' } }],
      lines: [
        {
          ok: true,
          text:
            'Create Feedback "Hi" (left empty: Screenshot, not a picture id; Email Address, not an email ' +
            'address; Feeling, no such option; Page, not a web address)',
        },
      ],
    });
  });

  it('cuts the Description at its limit, and fills card values in a card rule', () => {
    const plan = planActions(
      [
        {
          kind: 'create_card',
          type: 'feedback',
          title: 'From {{card.title}}',
          description: '{{card.title}} '.repeat(1) + 'z'.repeat(1900),
          fields: [{ field: 'f-note', text: '{{card.title}}' }],
        },
      ],
      ctxFor(bug({ title: 'Crash' }), { outline: PLAN }),
    );
    expect(plan).toMatchObject({
      created: [{ fields: { title: 'From Crash', 'f-note': 'Crash' } }],
    });
    const long = webhookRun({ d: 'q'.repeat(500) }, [
      {
        kind: 'create_card',
        type: 'feedback',
        title: 't',
        description: '{{webhook.d}}'.repeat(30),
      },
    ]);
    expect(
      'created' in long && (long.created[0]!.fields['description'] as string).length,
    ).toBeLessThanOrEqual(ITEM_DESCRIPTION_MAX);
  });

  it('fails on a field gone from the plan, and skips one the type lacks with a note', () => {
    const gone = webhookRun({}, [feedbackRule({ fields: [{ field: 'f-gone', text: 'x' }] })]);
    expect(gone).toMatchObject({ failed: 'Field f-gone is gone' });
    const other = webhookRun({ title: 'T' }, [
      feedbackRule({ fields: [{ field: 'f-severity', text: 'High' }] }),
    ]);
    expect(other).toMatchObject({
      lines: [{ text: 'Create Feedback "T" (left empty: Severity, not on a Feedback card)' }],
    });
    const kind = webhookRun({ title: 'T' }, [
      feedbackRule({ fields: [{ field: 'f-score', text: '3' }] }),
    ]);
    expect(kind).toMatchObject({
      lines: [{ text: 'Create Feedback "T" (left empty: Score, a field a rule never sets)' }],
    });
  });
});

describe('every reader of a Create Card’s fields', () => {
  const outline = { types: PLAN.types, statuses: PLAN.statuses, people: PLAN.people };

  it('reads as a chip with its Description and fields', () => {
    expect(actionChip(feedbackRule(), outline as never)).toBe(
      'Create Feedback (Description and 5 Fields)',
    );
    expect(
      actionChip(
        feedbackRule({ description: undefined, fields: [{ field: 'f-app', text: 'x' }] }),
        outline as never,
      ),
    ).toBe('Create Feedback (1 Field)');
    expect(actionChip(feedbackRule({ fields: undefined }), outline as never)).toBe(
      'Create Feedback (Description)',
    );
  });

  it('names its fields by the new type’s names for the CLI and agents', () => {
    const named = namedRuleBody(
      {
        steps: [
          {
            kind: 'create_card',
            type: 'Feedback',
            title: 't',
            fields: [
              { field: 'Feeling', text: 'x' },
              { field: 'f-page', text: 'y' },
              { field: 'Nope', text: 'z' },
            ],
          },
        ],
      },
      { statuses: PLAN.statuses, types: PLAN.types, people: [SAM, ALI], tabs: [] },
    );
    expect(named.steps[0]).toMatchObject({
      type: 'feedback',
      fields: [
        { field: 'f-feeling', text: 'x' },
        { field: 'f-page', text: 'y' },
        { field: 'Nope', text: 'z' },
      ],
    });
  });

  it('needs attention for a field gone from the plan', () => {
    expect(
      ruleNeeds(
        ruleBody({ steps: [feedbackRule({ fields: [{ field: 'f-gone', text: 'x' }] })] }),
        PLAN,
      ),
    ).toEqual(['Field f-gone is gone']);
  });

  it('is in the rule format agents and the AI are given', () => {
    expect(RULE_STEPS_FORMAT).toContain('"fields"?:[{"field"');
    expect(RULE_STEPS_FORMAT).toContain('"description"?');
  });
});
