import { describe, expect, it } from 'vitest';
import type { CustomFieldDef, ItemTypeDef } from '@liveplanner/items';
import { cellKey, type Cell } from '@liveplanner/sheets';
import { answerValues } from './answer-values';
import { answerErrorMessage, checkAnswer, checkResponse, isEmptyAnswer } from './answers';
import { ruleAnswerNames, ruleChoices, ruleHolds, ruleQuestions, sectionsShown } from './branching';
import { answerText, responseCard } from './card';
import { blankQuestion, setQuestionType } from './edits';
import { formDraftRequest, readFormDraft } from './form-draft';
import { canGoToTitle, fieldTakes, newFieldFor } from './mapping';
import type { FormDefinition, FormQuestion, SectionRule } from './model';
import { AGREE_OPTIONS } from './nps';
import { prefillSearch, readPrefill } from './prefill';
import { publishProblems } from './publish-check';
import { readForm } from './read';
import { responseRowWrite } from './sheet-row';
import { cardAnswers, sheetResponses, summariseResponses, type ReadBack } from './summary';
import { partSeconds } from './time-estimate';

// NPS and Agree or Disagree (docs/specs/030-forms/forms.md "Question types") through every path an answer takes, each
// with 0: the lowest NPS score, and never no answer.

const NPS: FormQuestion = {
  id: 'q-nps',
  type: 'nps',
  prompt: 'Recommend us?',
  lowLabel: 'Not likely',
  highLabel: 'Very likely',
};
const AGREE: FormQuestion = {
  id: 'q-easy',
  type: 'agree',
  prompt: 'It was easy',
  options: [...AGREE_OPTIONS],
};
const field = (
  kind: CustomFieldDef['kind'],
  more: Partial<CustomFieldDef> = {},
): CustomFieldDef => ({
  id: 'f-x',
  label: 'X',
  kind,
  ...more,
});
const typeWith = (...custom: CustomFieldDef[]): ItemTypeDef => ({
  id: 'survey',
  label: 'Survey',
  newTitle: 'New survey',
  glyph: 'checklist',
  color: '#4f46e5',
  fields: ['title', 'description', 'status', ...custom.map((f) => f.id)],
  custom,
});
const formOf = (questions: FormQuestion[], more: Partial<FormDefinition> = {}): FormDefinition => ({
  v: 1,
  heading: 'Survey',
  sections: [{ id: 's-1', title: '', questions }],
  ...more,
});
const to = (q: FormQuestion, fieldId = 'f-x'): FormQuestion => ({
  ...q,
  goesTo: { to: 'field', fieldId },
});

describe('checking answers', () => {
  it('takes 0 to 10, 0 as an answer', () => {
    expect(checkAnswer(NPS, 0)).toEqual({ value: 0 });
    expect(checkAnswer(NPS, '0')).toEqual({ value: 0 });
    expect(checkAnswer(NPS, 10)).toEqual({ value: 10 });
    for (const bad of [-1, 11, 4.5, 'ten', true, [0]])
      expect(checkAnswer(NPS, bad), String(bad)).toEqual({ error: 'out_of_scale' });
    expect(answerErrorMessage(NPS, 'out_of_scale')).toBe('Pick a score from 0 to 10');
  });

  it('counts 0 as answering a Required question, and nothing as not', () => {
    const required: FormQuestion = { ...NPS, required: true };
    expect(isEmptyAnswer(0)).toBe(false);
    expect(checkResponse(formOf([required]), { answers: { 'q-nps': 0 } })).toEqual({
      ok: true,
      answers: new Map([['q-nps', 0]]),
    });
    for (const none of [undefined, null, ''])
      expect(checkAnswer(required, none)).toEqual({ error: 'required' });
    expect(checkAnswer({ ...AGREE, required: true }, '')).toEqual({ error: 'required' });
  });

  it('takes one of the five for Agree or Disagree, and nothing else', () => {
    for (const o of AGREE_OPTIONS) expect(checkAnswer(AGREE, o)).toEqual({ value: o });
    expect(checkAnswer(AGREE, 'Maybe')).toEqual({ error: 'not_an_option' });
    expect(checkAnswer(AGREE, 3)).toEqual({ error: 'not_an_option' });
  });

  it('gives a default answer of 0, and lets a given answer win over it', () => {
    const q: FormQuestion = { ...NPS, fallback: 0 };
    expect(checkAnswer(q, undefined)).toEqual({ value: 0 });
    expect(checkAnswer({ ...NPS, fallback: 7 }, 0)).toEqual({ value: 0 });
    expect(checkAnswer({ ...AGREE, fallback: 'Agree' }, '')).toEqual({ value: 'Agree' });
  });

  it('counts 0 as answered in the time left', () => {
    expect(partSeconds(NPS, undefined)).toBe(6);
    expect(partSeconds(NPS, 0)).toBe(0);
    expect(partSeconds(AGREE, undefined)).toBe(6);
  });
});

describe('a stored form', () => {
  const read = (q: object) => readForm(formOf([q as FormQuestion]))!.sections[0]!.questions[0]!;

  it('keeps both types, a default of 0 and the labels', () => {
    expect(read({ ...NPS, fallback: 0 })).toEqual({ ...NPS, fallback: 0 });
    expect(read(AGREE)).toEqual(AGREE);
  });

  it('keeps an emptied label empty, and drops settings neither has', () => {
    const { lowLabel: _low, ...noLow } = NPS;
    expect(read({ ...NPS, lowLabel: ' ', scale: 5, style: 'stars', options: ['x'] })).toEqual(
      noLow,
    );
    expect(read({ ...NPS, lowLabel: 'x'.repeat(60) }).lowLabel).toHaveLength(40);
  });

  it('sets Agree or Disagree back to its five whatever was stored', () => {
    expect(read({ ...AGREE, options: ['No', 'Yes'], other: true })).toEqual(AGREE);
    expect(read({ id: 'q-a', type: 'agree', prompt: 'x' }).options).toEqual(AGREE_OPTIONS);
  });

  it('leaves a Rating as it was: no 0, its own scale and labels', () => {
    const rating: FormQuestion = {
      id: 'q-r',
      type: 'rating',
      prompt: 'Rate',
      scale: 10,
      style: 'numbers',
      lowLabel: 'Low',
      highLabel: 'High',
    };
    expect(read(rating)).toEqual(rating);
    expect(checkAnswer(rating, 0)).toEqual({ error: 'out_of_scale' });
    expect(answerErrorMessage(rating, 'out_of_scale')).toBe('Pick a rating from 1 to 10');
    expect(read({ ...rating, style: 'stars' })).toEqual({
      id: 'q-r',
      type: 'rating',
      prompt: 'Rate',
      scale: 10,
      style: 'stars',
    });
  });

  it('is ready to publish with either', () => {
    expect(publishProblems(formOf([NPS, AGREE]), undefined)).toEqual([]);
  });
});

describe('building', () => {
  it('starts an NPS with its labels and an Agree or Disagree with its five', () => {
    expect(blankQuestion('nps', 'q')).toMatchObject({
      lowLabel: 'Not likely',
      highLabel: 'Very likely',
    });
    expect(blankQuestion('agree', 'q').options).toEqual(AGREE_OPTIONS);
  });

  it('keeps the five as options when it becomes a choice, never the other way', () => {
    const typed = (q: FormQuestion, t: FormQuestion['type']) =>
      setQuestionType(formOf([q]), q.id, t).sections[0]!.questions[0]!;
    expect(typed(AGREE, 'single').options).toEqual(AGREE_OPTIONS);
    expect(typed(AGREE, 'multi').options).toEqual(AGREE_OPTIONS);
    const choice: FormQuestion = {
      id: 'q-c',
      type: 'single',
      prompt: 'C',
      options: ['A'],
      other: true,
    };
    expect(typed(choice, 'agree')).toEqual({ ...AGREE, id: 'q-c', prompt: 'C' });
    expect(typed(AGREE, 'short').options).toBeUndefined();
  });
});

describe('on a card', () => {
  const cardOf = (q: FormQuestion, value: ReadBack, f?: CustomFieldDef) => {
    const type = typeWith(...(f ? [f] : []));
    const form = formOf([f ? to(q) : q]);
    const { fields } = responseCard(form, 'tab', new Map([[q.id, value as string]]), type, 1);
    return { fields, back: cardAnswers(form, fields, type).get(q.id) };
  };

  it('keeps 0 in a Number field as 0, read back as 0', () => {
    const { fields, back } = cardOf(NPS, 0, field('number'));
    expect(fields['f-x']).toBe(0);
    expect(back).toBe(0);
  });

  it('keeps a score in a Percent field as its share of 10, read back as the score', () => {
    for (const n of [0, 7, 10]) {
      const { fields, back } = cardOf(NPS, n, field('percent'));
      expect(fields['f-x']).toBe(n * 10);
      expect(back).toBe(n);
    }
  });

  it('writes 0 under its prompt in Description', () => {
    const { fields } = cardOf(NPS, 0);
    expect(fields['description']).toBe('Recommend us?\n0 / 10');
    expect(answerText(NPS, 0)).toBe('0 / 10');
  });

  it('keeps an agreement in a Choice as the field spells it, a Text and Labels', () => {
    const lower = field('choice', { options: AGREE_OPTIONS.map((o) => o.toLowerCase()) });
    expect(cardOf(AGREE, 'Strongly Agree', lower).fields['f-x']).toBe('strongly agree');
    expect(cardOf(AGREE, 'Agree', field('text')).fields['f-x']).toBe('Agree');
    expect(cardOf(AGREE, 'Agree', field('labels')).fields['f-x']).toEqual(['Agree']);
  });

  it('never goes to a Rating field or the title, and New Field makes one that fits', () => {
    expect(fieldTakes(NPS, field('rating', { scale: 10 }))).toBe(false);
    expect(fieldTakes(AGREE, field('choice', { options: ['Agree'] }))).toBe(false);
    expect(canGoToTitle(NPS) || canGoToTitle(AGREE)).toBe(false);
    expect(newFieldFor(NPS, 'f', 'Score')).toEqual({
      id: 'f',
      label: 'Score',
      kind: 'number',
      onCard: true,
    });
    const made = newFieldFor(AGREE, 'f', 'Easy');
    expect(made).toEqual({
      id: 'f',
      label: 'Easy',
      kind: 'choice',
      options: [...AGREE_OPTIONS],
      onCard: true,
    });
    expect(fieldTakes(AGREE, made)).toBe(true);
  });
});

it('writes 0 to a sheet as the number 0, and an agreement as its words, both read back', () => {
  const form = formOf([NPS, AGREE], { sheet: { tabId: 't', sheetId: 's' } });
  const write = responseRowWrite({
    form,
    layout: { rows: ['r1', 'r2'], cols: ['c1', 'c2', 'c3', 'c4'] },
    preview: false,
    header: new Map(),
    usedRows: new Set(),
    answers: new Map<string, string | number>([
      ['q-nps', 0],
      ['q-easy', 'Disagree'],
    ]),
    number: 1,
    at: 0,
  });
  const written = write.kind === 'title' ? [] : (write.cells ?? []);
  const inputs = written.map((c) => c.i);
  expect(inputs).toContainEqual({ n: 0 });
  expect(inputs).toContainEqual({ s: 'Disagree' });
  const nps = written.find((c) => c.i && 'n' in c.i && c.i.n === 0)!;
  const easy = written.find((c) => c.i && 's' in c.i && c.i.s === 'Disagree')!;
  const cells = new Map<string, Cell>([
    [cellKey('r2', 'c1'), { input: { n: 1 } }],
    [cellKey('r2', 'c3'), { input: nps.i! }],
    [cellKey('r2', 'c4'), { input: easy.i! }],
  ]);
  const columns = { '#': 'c1', 'q-nps': 'c3', 'q-easy': 'c4' };
  const back = sheetResponses(
    { ...form, sheet: { tabId: 't', sheetId: 's', columns } },
    { layout: { rows: ['r1', 'r2'] }, cells },
  );
  expect(back).toEqual([
    new Map<string, ReadBack>([
      ['q-nps', 0],
      ['q-easy', 'Disagree'],
    ]),
  ]);
});

it('carries 0 in a link and in an automation’s values', () => {
  const form = formOf([NPS, AGREE]);
  expect(readPrefill(form, '?q.q-nps=0')).toEqual({ 'q-nps': 0 });
  expect(readPrefill(form, '?q.q-nps=11&q.q-easy=Maybe')).toEqual({});
  const answers = { 'q-nps': 0, 'q-easy': 'Strongly Disagree' };
  expect(prefillSearch(form, answers)).toContain('q.q-nps=0');
  expect(readPrefill(form, prefillSearch(form, answers))).toEqual(answers);
  expect(answerValues(form, answers)).toEqual({
    'Recommend us?': '0 / 10',
    'It was easy': 'Strongly Disagree',
  });
});

describe('sections shown by an answer', () => {
  const branched = (showIf: SectionRule): FormDefinition => ({
    ...formOf([NPS, AGREE]),
    sections: [
      { id: 's-1', title: '', questions: [NPS, AGREE] },
      { id: 's-2', title: 'Why', questions: [], showIf },
    ],
  });

  it('offers both types, an NPS by its scores', () => {
    expect(ruleQuestions(branched({ questionId: '', anyOf: [] }), 1)).toEqual([NPS, AGREE]);
    expect(ruleChoices(NPS)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(ruleChoices(AGREE)).toEqual(AGREE_OPTIONS);
  });

  it('shows on a score of 0, given as a number or digits, and not on no score', () => {
    const form = branched({ questionId: 'q-nps', anyOf: ['0', '1'] });
    expect(readForm(form)!.sections[1]!.showIf).toEqual({ questionId: 'q-nps', anyOf: ['0', '1'] });
    expect(sectionsShown(form, { 'q-nps': 0 })).toEqual([true, true]);
    expect(sectionsShown(form, { 'q-nps': '0' })).toEqual([true, true]);
    for (const no of [undefined, '', null, false, 10])
      expect(sectionsShown(form, { 'q-nps': no }), String(no)).toEqual([true, false]);
  });

  it('shows on an agreement', () => {
    expect(ruleHolds(AGREE, { anyOf: ['Agree', 'Strongly Agree'] }, 'Agree')).toBe(true);
    expect(ruleHolds(AGREE, { anyOf: ['Agree'] }, 'Disagree')).toBe(false);
  });

  it('reads scores in a row as a range', () => {
    expect(ruleAnswerNames(NPS, ['6', '5', '4', '3', '2', '1', '0'])).toEqual(['0 to 6']);
    expect(ruleAnswerNames(NPS, ['0', '9', '10', '4', '5', '6'])).toEqual([
      '0',
      '4 to 6',
      '9',
      '10',
    ]);
    expect(ruleAnswerNames(AGREE, ['Agree'])).toEqual(['Agree']);
  });
});

describe('the Summary', () => {
  const sum = (q: FormQuestion, answers: ReadBack[]) =>
    summariseResponses(
      formOf([q]),
      answers.map((a) => new Map([[q.id, a]])),
    )[0]!;

  it('scores an NPS from numbers and the text a Description holds, 0 counted', () => {
    const s = sum(NPS, [0, '0 / 10', 7, '9 / 10', 10]);
    expect(s).toMatchObject({
      kind: 'nps',
      answered: 5,
      nps: {
        score: 0,
        groups: { promoters: { count: 2 }, passives: { count: 1 }, detractors: { count: 2 } },
      },
    });
  });

  it('leaves out an answer retyped to something off the scale, and has no score with none', () => {
    expect(sum(NPS, [11, -1, 7.5, 'lots', true])).toMatchObject({
      answered: 0,
      nps: { score: null },
    });
  });

  it('lists Agree or Disagree in scale order, the unanswered included, others uncounted', () => {
    expect(sum(AGREE, ['Strongly Agree', 'disagree', 'Strongly Agree', 'Meh'])).toMatchObject({
      kind: 'choices',
      answered: 3,
      rows: [
        { label: 'Strongly Disagree', count: 0 },
        { label: 'Disagree', count: 1 },
        { label: 'Neither Agree nor Disagree', count: 0 },
        { label: 'Agree', count: 0 },
        { label: 'Strongly Agree', count: 2 },
      ],
    });
  });

  it('reads which section a Description’s 0 showed', () => {
    const why = (id: string): FormQuestion => ({ id, type: 'short', prompt: 'Why?' });
    const form: FormDefinition = {
      ...formOf([]),
      sections: [
        {
          id: 's-1',
          title: '',
          questions: [NPS, AGREE, { id: 'q-ok', type: 'checkbox', prompt: 'OK?' }],
        },
        {
          id: 's-2',
          title: 'a',
          questions: [why('q-high')],
          showIf: { questionId: 'q-nps', anyOf: ['10'] },
        },
        {
          id: 's-3',
          title: 'b',
          questions: [why('q-low')],
          showIf: { questionId: 'q-nps', anyOf: ['0'] },
        },
      ],
    };
    const back = cardAnswers(
      form,
      { description: 'Recommend us?\n0 / 10\n\nIt was easy\nAgree\n\nOK?\nYes\n\nWhy?\nToo slow' },
      typeWith(),
    );
    expect(back.get('q-low')).toBe('Too slow');
    expect(back.has('q-high')).toBe(false);
  });
});

describe('Describe a Form', () => {
  const draft = (questions: object[]) =>
    readFormDraft(
      {
        outcome: 'form',
        form: { heading: 'Pulse', respondsTo: 'sheet', sections: [{ questions }] },
      },
      'an NPS survey',
    );

  it('drafts both types, the five given whatever options came', () => {
    const made = draft([
      { type: 'nps', prompt: 'Recommend us?', lowLabel: 'Never', highLabel: 'Always' },
      { type: 'agree', prompt: 'It was easy', options: ['Yes', 'No'] },
    ]);
    expect(made).toMatchObject({
      draft: {
        form: {
          sections: [
            {
              questions: [
                { type: 'nps', lowLabel: 'Never', highLabel: 'Always' },
                { type: 'agree', options: [...AGREE_OPTIONS] },
              ],
            },
          ],
        },
      },
    });
  });

  it('tells the model about both', () => {
    const ask = JSON.stringify(formDraftRequest('x'));
    expect(ask).toContain('nps (how likely');
    expect(ask).toContain('agree (a statement');
  });
});
