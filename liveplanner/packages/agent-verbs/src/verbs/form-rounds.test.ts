import { describe, expect, it } from 'vitest';
import { responseCard, startRound, type FormDefinition } from '@liveplanner/forms';
import { VerbRefusal } from '../define';
import { contextOf, DOC_A, fakeApi, library } from '../testing/fake-api';
import { formPlan, formTabBody } from '../testing/forms';
import { formResults, formRound } from './form';

// `form results` and `form round` (docs/specs/030-forms/forms.md "Agents"; docs/specs/015-api/cli.md "Commands").

const plan = formPlan();
const TYPE = plan.types.find((t) => t.id === 'bug') ?? plan.types[0]!;
const FORM: FormDefinition = {
  v: 1,
  heading: 'Pulse',
  sections: [
    {
      id: 's-1',
      title: '',
      questions: [
        { id: 'nps', type: 'nps', prompt: 'How likely?' },
        { id: 'age', type: 'number', prompt: 'Age' },
        { id: 'best', type: 'single', prompt: 'Best', options: ['Red', 'Blue'] },
        { id: 'why', type: 'short', prompt: 'Why' },
      ],
    },
  ],
  destination: { tabId: 'board', typeId: TYPE.id, status: 'new' },
};

function ctxWith(form: FormDefinition, items: unknown[] = []) {
  const base = `/projects/${DOC_A}`;
  let now = form;
  const api = fakeApi({
    ...library,
    [base]: {
      project: {
        id: DOC_A,
        name: 'Auth flow',
        tabs: [{ id: 'form', name: 'Pulse', orderIndex: 0 }],
      },
    },
    [`${base}/plan`]: plan,
    [`${base}/items`]: { items },
    [`${base}/tabs/form`]: () => Response.json({ tab: formTabBody(now) }),
    [`${base}/tabs/form/form-link`]: {
      link: { code: 'C', open: true, createdAt: 1 },
      responses: 0,
      unseen: 0,
      suspendedAt: null,
      canPublish: true,
    },
    [`${base}/tabs/form/form-rounds`]: () => {
      now = startRound(now, { now: Date.UTC(2027, 0, 4), received: 9, name: 'March' });
      return Response.json({ form: now, round: now.rounds!.length, rev: 2 });
    },
  });
  return contextOf(api, [], []);
}
const card = (form: FormDefinition, n: number, answers: Record<string, string | number>) => ({
  id: `i${n}`,
  ...responseCard(form, 'form', new Map(Object.entries(answers)), TYPE, n),
});
const results = async (form: FormDefinition, items: unknown[], more: object = {}) => {
  const out = await formResults.run!(
    ctxWith(form, items),
    formResults.input.parse({ project: DOC_A, ...more }),
  );
  return { out, text: formResults.text!(out) };
};

describe('form results', () => {
  it('prints each question’s figures', async () => {
    const { out, text } = await results(FORM, [
      card(FORM, 1, { nps: 10, age: 30, best: 'Red', why: 'Fast' }),
    ]);
    expect(text).toEqual([
      'Pulse  1 responses',
      'nps  How likely?  1 answered',
      '  NPS 100  promoters 100%  passives 0%  detractors 0%',
      'age  Age  1 answered',
      '  average 30',
      'best  Best  1 answered',
      '  Red 1 (100%)  Blue 0 (0%)',
      'why  Why  1 answered',
      '  "Fast"',
    ]);
    expect(formResults.quiet!(out)).toEqual(['1']);
  });

  it('prints the rounds and each change, a round named by its number or name', async () => {
    const two = startRound(FORM, { now: Date.UTC(2027, 0, 4), received: 1, name: 'March' });
    const nps = {
      ...two,
      sections: [{ ...two.sections[0]!, questions: [FORM.sections[0]!.questions[0]!] }],
    };
    const items = [card(FORM, 1, { nps: 0 }), card(nps, 2, { nps: 10 })];
    expect((await results(nps, items)).text).toEqual([
      'Pulse  March  1 responses  since Round 1',
      'round 1  Round 1  1 responses  ..2027-01-04',
      'round 2  March  1 responses  2027-01-04..  current',
      'nps  How likely?  1 answered',
      '  NPS 100  promoters 100%  passives 0%  detractors 0%',
      '  Up 200, from -100 to 100  (1 answer in Round 1, 1 in March. With so few, one answer can move this a lot.)'.replace(
        '-100',
        '−100',
      ),
    ]);
    expect((await results(nps, items, { round: '1' })).out.round).toBe('Round 1');
    expect((await results(nps, items, { round: 'march' })).out.round).toBe('March');
    const reworded = {
      ...nps,
      sections: [
        { ...nps.sections[0]!, questions: [{ id: 'nps', type: 'nps' as const, prompt: 'New?' }] },
      ],
    };
    const lost = { ...card(nps, 3, {}), fields: { fromForm: 'form:3', formRound: 9 } };
    const all = (await results(reworded, [...items, lost], { round: 'all' })).text;
    expect(all[0]).toBe('Pulse  all rounds  3 responses');
    expect(all).toContain('! 1 rows name no round: only in all');
    expect(all).toContain('  asked differently in some rounds');
    expect((await results(nps, [])).text.at(-1)).toBe(
      '  Nobody answered this in Round 1, so there is nothing to compare.',
    );
  });

  it('refuses what is not there, with what to do', async () => {
    await expect(results(FORM, [], { round: 'x' })).rejects.toMatchObject({
      status: 404,
      code: 'round_unknown',
    });
    await expect(results(FORM, [], { tab: 'Nope' })).rejects.toBeInstanceOf(VerbRefusal);
  });
});

describe('form round', () => {
  const run = (form: FormDefinition, input: object) =>
    formRound.run!(ctxWith(form), formRound.input.parse({ project: DOC_A, ...input }));

  it('starts a round and prints it', async () => {
    const out = await run(FORM, { action: 'start', name: 'March' });
    expect(formRound.text!(out).slice(0, 2)).toEqual([
      '~ started "March": responses from now on join it, at the same form link',
      'Pulse  March  0 responses  since Round 1',
    ]);
    expect(formRound.quiet!(out)).toEqual(['March']);
    expect(formRound.quiet!({ ...out, round: null })).toEqual([]);
  });

  it('refuses a rename of a form in no rounds', async () => {
    await expect(run(FORM, { action: 'rename', round: '1', name: 'x' })).rejects.toMatchObject({
      status: 400,
      code: 'no_rounds',
    });
  });
});
