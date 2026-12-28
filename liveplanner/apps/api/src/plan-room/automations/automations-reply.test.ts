import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AI_NOT_ASKED,
  AI_SUMMARY_FIELD_TEXT_MAX,
  STEP_NOT_DONE,
  defaultCatalogue,
  type AutomationRun,
  type AutomationStep,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import { endRepeatWorld } from '../test-repeat-world';
import { automationWorld, type AutomationWorld } from './test-automation-world';
import type { AutomationsAi } from '../../types';

// The owner's day of emails to typed-in addresses, as accounts would answer it: room for all of them.
vi.mock('@liveworkspace/index-app', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/index-app')>()),
  accountsAllowance: () => async (asked: { count: number }) => asked.count,
}));

// Summarise Card as a reply to the reporter, its answer's language checked, and its long fields read whole
// (docs/specs/026-plan/automations.md "What each does", "The language is checked", "The model and what it is sent";
// Work Tracker 2007), end to end through the real worker and the plan's room, Workers AI a stand-in. The card is
// F-6 of the Feedback plan, whose summary came out in French on 2026-12-24.
vi.mock('../../auth/accounts', async () => (await import('../test-accounts-mock')).accountsMock);
type Sent = { to: string; subject: string; html: string };
const sent = vi.hoisted(() => [] as Sent[]);
vi.mock('../../email/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../email/client')>()),
  emailEnabled: () => true,
  sendEmail: async (_env: unknown, msg: Sent) => {
    sent.push(msg);
    return { sent: true };
  },
}));

const FEEDBACK: ItemTypeDef = {
  id: 'feedback',
  label: 'Feedback',
  newTitle: 'New feedback',
  glyph: 'task',
  color: '#2563eb',
  fields: [
    'title',
    'description',
    'status',
    'priority',
    'labels',
    'f-mail',
    'f-respond',
    'f-summary',
  ],
  custom: [
    { id: 'f-mail', label: 'Email Address', kind: 'email' },
    { id: 'f-respond', label: 'Respond', kind: 'longtext' },
    { id: 'f-summary', label: 'Summary', kind: 'longtext' },
  ],
};

const F6 = {
  title: 'TEST: the export button is hard to find',
  description: 'On my phone I couldn’t see where to export the plan.',
  'f-respond':
    'Thanks for telling us. Export now sits at the top of the More menu on mobile, so it is one tap away.',
  'f-mail': 'reporter@example.com',
};
const FRENCH =
  'Cette carte de type Feedback concerne la difficulté de trouver le bouton d’exportation sur mobile... La carte se ' +
  'trouve dans la colonne Respond...';
const ENGLISH = 'Thanks for telling us. Export is now at the top of the More menu on your phone.';

type Call = { inputs: Record<string, unknown> };
let calls: Call[];
// The answers, in turn; the last one stays.
let replies: string[];
const ai: AutomationsAi = {
  run: (_model, inputs) => {
    calls.push({ inputs });
    const summary = replies.length > 1 ? replies.shift()! : replies[0]!;
    return Promise.resolve({ response: { summary } });
  },
};
const message = (i: number, role: 0 | 1) =>
  (calls[i]!.inputs['messages'] as { content: string }[])[role]!.content;

let w: AutomationWorld;
beforeEach(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  sent.length = 0;
  calls = [];
  replies = [ENGLISH];
  w = await automationWorld();
  Reflect.set(w.env, 'AI', ai);
  w.plans.get('A')!.restart();
  const put = await w.send('PUT', '/api/projects/A/item-types', {
    itemTypes: {
      version: defaultCatalogue().version,
      types: [...defaultCatalogue().types, FEEDBACK],
    },
  });
  expect(put.status).toBeLessThan(300);
});
afterEach(() => {
  vi.restoreAllMocks();
  endRepeatWorld();
});

const plan = () => w.plans.get('A')!;
const settle = () => new Promise((r) => setTimeout(r, 10));
const runs = async () =>
  (await (await w.call('GET', '/runs')).json<{ runs: AutomationRun[] }>()).runs;
const dayCount = () =>
  Number(plan().db.prepare('SELECT asks FROM automation_ai_days').all()[0]?.['asks'] ?? 0);

const REPLY: AutomationStep = { kind: 'ai', task: 'summarise', field: 'f-summary', as: 'reply' };
const EMAIL: AutomationStep = {
  kind: 'email',
  to: { field: 'f-mail' },
  subject: 'About {{card.title}}',
  body: '{{card.field.Summary}}',
};

// "Reply to the Reporter": the reply into Summary, then the email, then a move, on card F-6 moved to Done.
async function replied(steps: AutomationStep[] = [REPLY, EMAIL, { kind: 'flag' }], fields = {}) {
  await w.rule({ name: 'Reply to the Reporter', steps });
  const res = await w.send('POST', '/api/projects/A/items', {
    type: 'feedback',
    fields: { ...F6, ...fields },
    place: { status: 'todo' },
  });
  const card = (await res.json<{ item: Item }>()).item;
  await w.send('POST', `/api/projects/A/items/${card.id}/move`, { status: 'done' });
  await plan().room.alarm();
  await settle();
  const after = (await w.items('A')).find((i) => i.id === card.id)!;
  return { card: after, run: (await runs())[0]! };
}

describe('Summarise Card as a reply to the reporter', () => {
  it('is not told the card type or column, writes the reply, and the email carries it', async () => {
    const { card, run } = await replied();
    expect(calls).toHaveLength(1);
    expect(message(0, 0)).toContain('spoken to them as "you"');
    const data = JSON.parse(message(0, 1)) as { card: Record<string, unknown> };
    expect(data.card).not.toHaveProperty('type');
    expect(data.card).not.toHaveProperty('column');
    expect(data.card['title']).toBe(F6.title);
    expect(card.fields['f-summary']).toBe(ENGLISH);
    expect(run).toMatchObject({ result: 'done' });
    expect(run.steps.map((s) => s.text)).toContain('Wrote a reply to the reporter into Summary');
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe('reporter@example.com');
    expect(sent[0]!.html).toContain(ENGLISH);
  });

  it('keeps the team summary for a rule with no option', async () => {
    const { run } = await replied([{ kind: 'ai', task: 'summarise', field: 'f-summary' }]);
    expect(message(0, 0)).toContain('where it stands');
    expect(JSON.parse(message(0, 1))).toMatchObject({ card: { type: 'Feedback', column: 'Done' } });
    expect(run.steps.at(-1)).toMatchObject({ ok: true, text: 'Summarised the card into Summary' });
  });
});

describe('the answer’s language', () => {
  it('asks again once when card F-6 is answered in French, and writes and emails the English one', async () => {
    replies = [FRENCH, ENGLISH];
    const { card, run } = await replied();
    expect(calls).toHaveLength(2);
    expect(message(1, 0)).toMatch(
      /Your last answer was written in French\. Write it in English\.$/,
    );
    expect(message(1, 1)).toBe(message(0, 1));
    expect(card.fields['f-summary']).toBe(ENGLISH);
    expect(run).toMatchObject({ result: 'done' });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.html).not.toContain('Cette carte');
    // Both calls count toward the day.
    expect(dayCount()).toBe(2);
    expect(run.steps.filter((s) => 'ai' in s && s.ai)).toHaveLength(1);
  });

  it('fails the step after a second French answer: nothing written, no email sent, nothing after it done', async () => {
    replies = [FRENCH];
    const { card, run } = await replied([
      REPLY,
      EMAIL,
      { kind: 'ai', task: 'card_type', set: true },
      { kind: 'flag' },
    ]);
    expect(calls).toHaveLength(2);
    const reason = "The AI wrote in French, not in the card's language (English)";
    expect(run).toMatchObject({ result: 'failed', reason });
    expect(card.fields['f-summary']).toBeUndefined();
    expect(card.fields['flagged']).toBeFalsy();
    expect(sent).toEqual([]);
    // The email after it, the AI step after that and the Flag: none done.
    expect(run.steps.slice(1).map((s) => s.text)).toEqual([
      reason,
      STEP_NOT_DONE,
      AI_NOT_ASKED,
      STEP_NOT_DONE,
    ]);
  });

  it('asks no second time when the day has no room left, and fails the step', async () => {
    replies = [FRENCH, ENGLISH];
    plan()
      .db.prepare('INSERT INTO automation_ai_days (day, asks) VALUES (?, ?)')
      .run(Math.floor(Date.now() / 86_400_000) * 86_400_000, 99);
    const { run } = await replied();
    expect(calls).toHaveLength(1);
    expect(run).toMatchObject({ result: 'failed' });
    expect(sent).toEqual([]);
    expect(dayCount()).toBe(100);
  });

  it('never fails a good summary of a short card', async () => {
    replies = [FRENCH];
    const { run } = await replied([REPLY], {
      title: 'Bouton export',
      description: '',
      'f-respond': '',
    });
    expect(calls).toHaveLength(1);
    expect(run).toMatchObject({ result: 'done' });
  });
});

describe('a long Respond field', () => {
  it('reaches the model whole, and the line says when a field was cut', async () => {
    const long = `${'We moved Export to the top of the menu and tested it on every phone. '.repeat(40)}End.`;
    expect(long.length).toBeGreaterThan(400);
    await replied([REPLY], { 'f-respond': long });
    const data = JSON.parse(message(0, 1)) as {
      card: { fields: { name: string; value: string }[] };
    };
    expect(data.card.fields.find((f) => f.name === 'Respond')?.value).toBe(long);
    expect((await runs())[0]!.steps.at(-1)).toMatchObject({
      text: 'Wrote a reply to the reporter into Summary',
    });
  });

  it('is cut past its cap, and the Audit Trail says so', async () => {
    const { run } = await replied([REPLY], {
      'f-respond': 'We moved Export. '.repeat(Math.ceil(AI_SUMMARY_FIELD_TEXT_MAX / 10)),
    });
    const data = JSON.parse(message(0, 1)) as {
      card: { fields: { name: string; value: string }[] };
    };
    expect(data.card.fields.find((f) => f.name === 'Respond')?.value).toHaveLength(
      AI_SUMMARY_FIELD_TEXT_MAX,
    );
    expect(run.steps.at(-1)).toMatchObject({
      ok: true,
      text: 'Wrote a reply to the reporter into Summary. The AI read only the start of Respond',
    });
  });
});

// Card F-4 (Work Tracker 2008, spec "Quoted words are checked"): its reply emailed a real user on 2026-12-24 called
// the Drop as Shape switch 'Draw as Shape'.
describe('the answer’s quotes', () => {
  const F4 = {
    title: 'Icons should drop as shapes',
    description: 'I want a dragged icon to be a shape I can colour.',
    'f-respond': 'Turn on "Drop as Shape" in the Icons panel.',
  };
  const MISQUOTED = "By turning on 'Draw as Shape' in the Icons panel, your icons drop as shapes.";
  const QUOTED = "By turning on 'Drop as Shape' in the Icons panel, your icons drop as shapes.";
  const misquoted = 'The AI quoted "Draw as Shape", which the card doesn\'t say word for word';

  it('asks again once when card F-4 is misquoted, and writes and emails the exact name', async () => {
    replies = [MISQUOTED, QUOTED];
    const { card, run } = await replied(undefined, F4);
    expect(calls).toHaveLength(2);
    expect(message(0, 0)).toContain('exactly as the card writes it, word for word');
    expect(message(1, 0)).toMatch(/and quote nothing else\.$/);
    expect(message(1, 0)).not.toContain('Draw');
    expect(message(1, 1)).toBe(message(0, 1));
    expect(card.fields['f-summary']).toBe(QUOTED);
    expect(run).toMatchObject({ result: 'done' });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.html).toContain('Drop as Shape');
    expect(sent[0]!.html).not.toContain('Draw as Shape');
    expect(dayCount()).toBe(2);
  });

  it('fails the step after a second misquote: nothing written, no email sent', async () => {
    replies = [MISQUOTED];
    const { card, run } = await replied(undefined, F4);
    expect(calls).toHaveLength(2);
    expect(run).toMatchObject({ result: 'failed', reason: misquoted });
    expect(card.fields['f-summary']).toBeUndefined();
    expect(card.fields['flagged']).toBeFalsy();
    expect(sent).toEqual([]);
    expect(run.steps.slice(1).map((s) => s.text)).toEqual([
      misquoted,
      STEP_NOT_DONE,
      STEP_NOT_DONE,
    ]);
  });

  it('asks once for a French and misquoted answer, both lines said, and never a third time', async () => {
    const french =
      "Activez 'Draw as Shape' dans le panneau des icônes pour vous, et c'est fait avec la page.";
    replies = [french, MISQUOTED];
    const { run } = await replied(undefined, F4);
    expect(calls).toHaveLength(2);
    expect(message(1, 0)).toMatch(/Write it in English\. Your last answer quoted words/);
    expect(run).toMatchObject({ result: 'failed', reason: misquoted });
    expect(sent).toEqual([]);
  });

  it('asks again when the answer stopped where a quotation mark opened', async () => {
    const cut =
      'Thanks for your report. To have icons land on the canvas as shapes, you can turn on the ';
    replies = [cut, QUOTED];
    const first = await replied(undefined, F4);
    expect(calls).toHaveLength(2);
    expect(message(1, 0)).toMatch(/stopped where a quotation mark opened/);
    expect(first.card.fields['f-summary']).toBe(QUOTED);
    expect(sent).toHaveLength(1);
  });

  it('fails the step after a second answer cut at a quotation mark, and sends no email', async () => {
    replies = ['Thanks for your report. You can turn on the '];
    const second = await replied(undefined, F4);
    expect(calls).toHaveLength(2);
    expect(second.run).toMatchObject({
      result: 'failed',
      reason: "The AI's answer stopped short where a quotation mark opened",
    });
    expect(sent).toEqual([]);
  });

  it('passes a reply whose apostrophes and unquoted words the card doesn’t have', async () => {
    replies = ["Thanks! It's done: we've added a switch so you don't need to redraw your icons."];
    const { run } = await replied(undefined, F4);
    expect(calls).toHaveLength(1);
    expect(run).toMatchObject({ result: 'done' });
    expect(sent).toHaveLength(1);
  });
});
