import { describe, expect, it } from 'vitest';
import type { ItemTypeDef } from '../item-types';
import {
  AI_DESCRIPTION_MAX,
  AI_FIELD_TEXT_MAX,
  AI_SUMMARY_FIELD_TEXT_MAX,
  AI_SUMMARY_FIELDS_TEXT_MAX,
  aiCardInput,
  aiCardRead,
  aiDryLine,
  aiLanguageMiss,
  aiOutcome,
  aiRequest,
  aiStepChip,
  readAiStep,
} from './ai-steps';
import type { AiOutcomeContext } from './ai-steps';
import type { AutomationOutline } from './outline';
import { readRuleBody } from './validate';
import { ruleSentence } from './sentence';
import type { AutomationAi } from './types';
import {
  F6_DESCRIPTION,
  F6_FRENCH,
  F6_RESPOND,
  F6_TITLE,
  OUTLINE,
  bug,
  ruleBody,
} from './test-fixtures';

// docs/specs/026-plan/automations.md "What each does" (Write It As), "The language is checked" and "The model and
// what it is sent" (How much of a field), Work Tracker 2007.

const FEEDBACK: ItemTypeDef = {
  id: 'feedback',
  label: 'Feedback',
  newTitle: 'New feedback',
  glyph: 'item',
  color: '#16a34a',
  fields: ['title', 'status', 'description', 'f-respond', 'f-summary', 'f-a', 'f-b', 'f-c'],
  custom: [
    { id: 'f-respond', label: 'Respond', kind: 'longtext' },
    { id: 'f-summary', label: 'Summary', kind: 'longtext' },
    { id: 'f-a', label: 'A', kind: 'longtext' },
    { id: 'f-b', label: 'B', kind: 'longtext' },
    { id: 'f-c', label: 'C', kind: 'longtext' },
  ],
};
const O: AutomationOutline = { ...OUTLINE, types: [FEEDBACK] };
const f6 = (fields: Record<string, string> = {}) =>
  bug(
    { title: F6_TITLE, description: F6_DESCRIPTION, 'f-respond': F6_RESPOND, ...fields },
    { type: 'feedback' },
  );
const REPLY: AutomationAi = { kind: 'ai', task: 'summarise', field: 'f-summary', as: 'reply' };
const SUMMARY: AutomationAi = { kind: 'ai', task: 'summarise', field: 'f-summary' };

describe('Write It As in a rule', () => {
  it.each([
    [
      { task: 'summarise', as: 'reply' },
      { kind: 'ai', task: 'summarise', as: 'reply' },
    ],
    [
      { task: 'summarise', as: 'reply', field: 'f-summary' },
      { kind: 'ai', task: 'summarise', field: 'f-summary', as: 'reply' },
    ],
    // The team's summary is no option, so a rule saved before it reads the same.
    [
      { task: 'summarise', as: 'summary' },
      { kind: 'ai', task: 'summarise' },
    ],
    [
      { task: 'summarise', as: 'summary', field: 'f-summary' },
      { kind: 'ai', task: 'summarise', field: 'f-summary' },
    ],
  ])('reads %j', (raw, step) => {
    expect(readAiStep(raw)).toEqual({ step });
  });

  it.each([['letter'], [true], [null]])('refuses as %j', (as) => {
    expect(readAiStep({ task: 'summarise', as })).toEqual({
      path: '.as',
      message: 'as must be summary or reply',
    });
  });

  it('saves through the rule reader and reads in the sentence', () => {
    expect(readRuleBody(ruleBody({ steps: [REPLY] }))).toMatchObject({ body: { steps: [REPLY] } });
    expect(
      readRuleBody(ruleBody({ steps: [{ kind: 'ai', task: 'summarise', as: 'x' } as never] })),
    ).toMatchObject({ error: 'automation_invalid', path: 'steps.0.as' });
    const outline = { types: O.types, statuses: new Map<string, string>(), people: [] };
    const chips = ruleSentence(ruleBody({ steps: [REPLY] }), outline).map((p) =>
      'chip' in p ? p.chip : p.word,
    );
    expect(chips).toContain('Summarise Card as a Reply into Summary');
  });

  it('names the step and what Test on a Card would do', () => {
    const label = () => 'Summary';
    expect(aiStepChip(REPLY, label)).toBe('Summarise Card as a Reply into Summary');
    expect(aiStepChip({ kind: 'ai', task: 'summarise', as: 'reply' }, label)).toBe(
      'Summarise Card as a Reply',
    );
    expect(aiDryLine(REPLY, O)).toBe('Would write a reply to the reporter into Summary');
    expect(aiDryLine({ kind: 'ai', task: 'summarise', as: 'reply' }, O)).toBe(
      'Would write a reply to the reporter in a comment',
    );
    // The team's summary says what it always did.
    expect(aiDryLine(SUMMARY, O)).toBe('Would summarise the card into Summary');
    expect(aiDryLine({ kind: 'ai', task: 'summarise' }, O)).toBe(
      'Would summarise the card into a comment',
    );
  });
});

describe('the reply as asked', () => {
  it('is never told the card type or column, and speaks to the reporter', () => {
    const { input } = aiCardRead(f6(), O, REPLY);
    expect(input).not.toHaveProperty('type');
    expect(input).not.toHaveProperty('column');
    const system = aiRequest('summarise', input, {}, { reply: true }).messages[0]!.content;
    expect(system).toContain('spoken to them as "you"');
    expect(system).toContain('Never mention a card, a board, a planner, a type, a column');
    expect(system).toContain('Write it in English');
    expect(system).not.toContain(F6_TITLE);
  });

  it('keeps the team summary’s instructions and card as they were', () => {
    const { input } = aiCardRead(f6(), O, SUMMARY);
    expect(input).toMatchObject({ type: 'Feedback' });
    const system = aiRequest('summarise', input).messages[0]!.content;
    expect(system).toContain('where it stands');
    expect(system).toBe(aiRequest('summarise', input, {}, {}).messages[0]!.content);
    // A reply option on another task changes nothing.
    expect(aiRequest('triage', input, {}, { reply: true }).messages[0]!.content).toContain(
      'You triage',
    );
  });

  it('says the last answer’s language when it asks again, the card still only in the user message', () => {
    const { input } = aiCardRead(f6(), O, REPLY);
    const r = aiRequest(
      'summarise',
      input,
      {},
      { reply: true, again: { got: 'fr', expected: 'en' } },
    );
    expect(r.messages[0]!.content).toMatch(
      /Your last answer was written in French\. Write it in English\.$/,
    );
    expect(r.messages[1]!.content).toBe(JSON.stringify({ card: input }));
  });

  it('writes the reply’s lines', () => {
    const ctx: AiOutcomeContext = {
      card: f6(),
      outline: O,
      input: aiCardRead(f6(), O, REPLY).input,
    };
    const reply = { summary: 'Thanks for telling us. Export is now at the top of the menu.' };
    expect(aiOutcome(REPLY, reply, ctx)).toMatchObject({
      line: 'Wrote a reply to the reporter into Summary',
    });
    expect(aiOutcome({ kind: 'ai', task: 'summarise', as: 'reply' }, reply, ctx)).toEqual({
      comment: reply.summary,
      line: 'Wrote a reply to the reporter in a comment',
    });
  });
});

describe('the answer’s language', () => {
  const input = aiCardRead(f6(), O, SUMMARY).input;

  it('catches card F-6 summarised in French', () => {
    expect(aiLanguageMiss(SUMMARY, { summary: F6_FRENCH }, input)).toEqual({
      got: 'fr',
      expected: 'en',
    });
    expect(aiLanguageMiss(REPLY, { summary: F6_FRENCH }, aiCardRead(f6(), O, REPLY).input)).toEqual(
      { got: 'fr', expected: 'en' },
    );
  });

  it('passes an English answer, and asks nothing of the other steps', () => {
    expect(
      aiLanguageMiss(
        SUMMARY,
        { summary: 'The export button was hard to find and is now at the top.' },
        input,
      ),
    ).toBeNull();
    expect(
      aiLanguageMiss(
        { kind: 'ai', task: 'triage', priority: true, labels: false },
        { summary: F6_FRENCH },
        input,
      ),
    ).toBeNull();
    expect(aiLanguageMiss(SUMMARY, { summary: 3 }, input)).toBeNull();
  });

  it('reads only the card’s own text, never its comments', () => {
    const commented = aiCardRead(f6(), O, SUMMARY, [
      'Le bouton est dans le menu et la page, nous avons vu le problème.',
    ]).input;
    expect(aiLanguageMiss(SUMMARY, { summary: F6_FRENCH }, commented)).toEqual({
      got: 'fr',
      expected: 'en',
    });
  });
});

describe('how much of a field Summarise Card reads', () => {
  it('sends a long Respond whole, and names nothing as cut', () => {
    const long = `${'We moved Export. '.repeat(200)}The end.`;
    expect(long.length).toBeGreaterThan(AI_FIELD_TEXT_MAX);
    expect(long.length).toBeLessThan(AI_SUMMARY_FIELD_TEXT_MAX);
    const read = aiCardRead(f6({ 'f-respond': long }), O, SUMMARY);
    expect(read.input.fields?.find((f) => f.name === 'Respond')?.value).toBe(long);
    expect(read.cut).toEqual([]);
    // Suggest Card Type and Triage still read 400 characters of it.
    const sorting = aiCardInput(f6({ 'f-respond': long }), O);
    expect(sorting.fields?.[0]?.value).toHaveLength(AI_FIELD_TEXT_MAX);
    expect(
      aiCardRead(f6({ 'f-respond': long }), O, { kind: 'ai', task: 'card_type', set: true }).cut,
    ).toEqual([]);
  });

  it('cuts a field past its cap and the fields past theirs, and names them', () => {
    const read = aiCardRead(
      f6({
        description: 'd'.repeat(AI_DESCRIPTION_MAX + 5),
        'f-respond': 'r'.repeat(AI_SUMMARY_FIELD_TEXT_MAX + 10),
        'f-summary': 's'.repeat(AI_SUMMARY_FIELDS_TEXT_MAX - AI_SUMMARY_FIELD_TEXT_MAX - 50),
        'f-a': 'a'.repeat(80),
        'f-b': 'b'.repeat(50),
      }),
      O,
      SUMMARY,
    );
    const sent = read.input.fields!;
    expect(sent.map((f) => f.name)).toEqual(['Respond', 'Summary', 'A']);
    expect(sent[0]!.value).toHaveLength(AI_SUMMARY_FIELD_TEXT_MAX);
    expect(sent.reduce((n, f) => n + f.value.length, 0)).toBe(AI_SUMMARY_FIELDS_TEXT_MAX);
    expect(sent[2]!.value).toHaveLength(50);
    // Respond past its own cap; A cut to what was left; B left out, with no room.
    expect(read.cut).toEqual(['Description', 'Respond', 'A', 'B']);
  });

  it('says in the Audit Trail line what was cut', () => {
    const card = f6();
    const ctx = (cut: string[]): AiOutcomeContext => ({
      card,
      outline: O,
      input: aiCardRead(card, O, SUMMARY).input,
      cut,
    });
    const summary = { summary: 'Export was moved to the top of the menu.' };
    expect(aiOutcome(SUMMARY, summary, ctx(['Respond']))).toMatchObject({
      line: 'Summarised the card into Summary. The AI read only the start of Respond',
    });
    expect(
      aiOutcome(
        { kind: 'ai', task: 'summarise' },
        summary,
        ctx(['Description', 'Respond', 'A', 'B']),
      ),
    ).toMatchObject({
      line: 'Summarised the card into a comment. The AI read only the start of Description, Respond, A and B',
    });
    expect(aiOutcome(SUMMARY, summary, ctx([]))).toMatchObject({
      line: 'Summarised the card into Summary',
    });
  });
});
