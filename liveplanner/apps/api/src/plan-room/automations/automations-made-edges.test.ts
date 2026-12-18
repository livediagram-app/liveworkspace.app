import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CARD_THREADS_MAX } from '@liveplanner/project';
import {
  defaultCatalogue,
  type AutomationRun,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import type { AutomationSecretResponse } from '@liveplanner/api-schema';
import { endRepeatWorld } from '../test-repeat-world';
import { automationWorld, type AutomationWorld } from './test-automation-world';
import type { AutomationsAi } from '../../types';

// The edges of a run that makes a card (docs/specs/026-plan/automations.md "Steps build on each other", Work Tracker
// 1905): the number it took already gone when it writes, the new card refusing a thread, and a card whose type has
// no number prefix.
vi.mock('../../auth/accounts', async () => (await import('../test-accounts-mock')).accountsMock);
// Every card's threads read as full while `full` is set, so a comment on the card a run made is refused.
const threads = vi.hoisted(() => ({ full: false }));
vi.mock('../../db/card-threads', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../db/card-threads')>();
  return {
    ...real,
    threadCountOfItem: async (...args: Parameters<typeof real.threadCountOfItem>) =>
      threads.full ? CARD_THREADS_MAX : real.threadCountOfItem(...args),
  };
});

const FEEDBACK: ItemTypeDef = {
  id: 'feedback',
  label: 'Feedback',
  newTitle: 'New feedback',
  glyph: 'task',
  color: '#2563eb',
  fields: ['title', 'description', 'status', 'f-response'],
  custom: [{ id: 'f-response', label: 'Response', kind: 'longtext' }],
};

let w: AutomationWorld;
const putTypes = async (types: readonly ItemTypeDef[]) => {
  const res = await w.send('PUT', '/api/projects/A/item-types', {
    itemTypes: { version: defaultCatalogue().version, types },
  });
  return res.status;
};
beforeEach(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  threads.full = false;
  w = await automationWorld();
  expect(await putTypes([...defaultCatalogue().types, FEEDBACK])).toBeLessThan(300);
});
afterEach(() => {
  vi.restoreAllMocks();
  endRepeatWorld();
});

const plan = () => w.plans.get('A')!;
const room = () => plan().room;
const settle = () => new Promise((r) => setTimeout(r, 10));
const runs = async () =>
  (await (await w.call('GET', '/runs')).json<{ runs: AutomationRun[] }>()).runs;

describe('a run that makes a card, at its edges (Work Tracker 1905)', () => {
  it('takes the next free number when a card took the planned one while an AI step ran', async () => {
    let racer: number | undefined;
    const ai: AutomationsAi = {
      run: async () => {
        // A person makes a card while the model thinks: it takes the number the run set aside.
        racer = (await w.make('A', { title: 'Made meanwhile' })).key;
        return { response: { summary: 'Short.' } };
      },
    };
    Reflect.set(w.env, 'AI', ai);
    plan().restart();
    await w.rule({
      name: 'Summarise Then Follow Up',
      steps: [
        { kind: 'ai', task: 'summarise' },
        { kind: 'create_card', type: 'feedback', title: 'Follow up {{card.title}}' },
      ],
    });
    const c = await w.make('A', { title: 'Login fails' });
    await w.send('POST', `/api/projects/A/items/${c.id}/move`, { status: 'done' });
    await room().alarm();
    await settle();
    const all = await w.items('A');
    const made = all.find((i) => i.fields['title'] === 'Follow up Login fails')!;
    expect(racer).toBeDefined();
    expect(made.key).toBeGreaterThan(racer!);
    expect(new Set(all.map((i) => i.key)).size).toBe(all.length);
    expect((await runs())[0]).toMatchObject({ result: 'done' });
  });

  it('stops when the card it made refuses a thread, the card still made', async () => {
    const rule = await w.rule({
      name: 'Make and Note',
      trigger: { kind: 'incoming_webhook' },
      steps: [
        { kind: 'create_card', type: 'feedback', title: '{{webhook.title}}' },
        { kind: 'comment', text: 'Logged' },
      ],
    });
    const res = await w.call('POST', `/${rule.id}/secret`);
    const { secret } = await res.json<AutomationSecretResponse>();
    threads.full = true;
    const hook = await w.raw(
      new Request(`https://api.test/api/hooks/automations/A/${rule.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
        body: JSON.stringify({ title: 'Full up' }),
      }),
    );
    expect(hook.status).toBe(202);
    await room().alarm();
    await settle();
    const made = (await w.items('A')).find((i) => i.fields['title'] === 'Full up');
    expect(made).toBeDefined();
    const [run] = await runs();
    // The Audit Trail names the card it made, though the comment after was refused.
    expect(run).toMatchObject({
      result: 'failed',
      reason: 'The card holds as many threads as it may',
      card: { id: made!.id, key: made!.key, title: 'Full up' },
    });
  });

  it('stops when the triggering card refuses a thread after the card is made, the card still made', async () => {
    await w.rule({
      name: 'Note and Make',
      steps: [
        { kind: 'comment', text: 'Following up' },
        { kind: 'create_card', type: 'feedback', title: 'Follow up {{card.title}}' },
      ],
    });
    const c = await w.make('A', { title: 'Login fails' });
    threads.full = true;
    await w.send('POST', `/api/projects/A/items/${c.id}/move`, { status: 'done' });
    await room().alarm();
    await settle();
    expect((await w.items('A')).some((i) => i.fields['title'] === 'Follow up Login fails')).toBe(
      true,
    );
    const [run] = await runs();
    expect(run).toMatchObject({
      result: 'failed',
      reason: 'The card holds as many threads as it may',
      card: { id: c.id },
    });
  });

  it('names a card whose type has no number prefix by its number alone', async () => {
    await w.rule({ name: 'Flag It', steps: [{ kind: 'flag' }] });
    const made = await w.send('POST', '/api/projects/A/items', {
      type: 'feedback',
      fields: { title: 'Odd one' },
      place: { status: 'todo' },
    });
    const c = (await made.json<{ item: Item }>()).item;
    expect(c.type).toBe('feedback');
    // The type leaves the plan: the card draws as an Item, with no prefix to its number.
    expect(await putTypes(defaultCatalogue().types)).toBeLessThan(300);
    await w.send('POST', `/api/projects/A/items/${c.id}/move`, { status: 'done' });
    await room().alarm();
    await settle();
    const [run] = await runs();
    expect(run!.card).toEqual({ id: c.id, key: c.key, title: 'Odd one' });
  });
});
