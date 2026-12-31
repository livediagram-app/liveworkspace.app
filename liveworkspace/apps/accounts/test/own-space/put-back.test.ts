// Putting an account back more than once, and one the job gave up on (own-space-runbook.md "Putting accounts back"), over
// the real services (kit.ts).
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { askSql } from '../../src/own-spaces/control.ts';
import { MAX_TRIES } from '../../src/own-spaces/job-row.ts';
import { TOKENS_RUN_OUT_MS } from '../../src/teams/own-space.ts';
import { ADA, ownSpaceStack, SPACE, type Stack } from './kit.ts';

let s: Stack;
beforeEach(async () => {
  s = await ownSpaceStack();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});
const name = () => s.sql.prepare('SELECT name FROM team WHERE id = ?').get(SPACE)?.['name'];
const asked = async (action: 'convert' | 'put_back') => {
  s.later(60_000);
  s.queue(action);
  await s.run();
  if (action === 'convert') await s.run();
};

it('gives a shared one its old name each time, but not over a name given it since', async () => {
  await s.makes('ada');
  await s.asks('ada', 'POST', '/my-work/share', { accepted: true });
  await s.joins('bea', SPACE, 'ada');
  await s.converts();
  for (let time = 0; time < 3; time++) {
    expect(name()).toBe('Ada’s Space');
    await asked('put_back');
    expect(name(), `time ${time}`).toBe('Ada Byron’s My Work');
    await asked('convert');
    expect(s.jobRow()).toMatchObject({ state: 'done' });
  }
  s.later(60_000);
  await s.asks('ada', 'PATCH', `/teams/${SPACE}`, { name: 'Engines' });
  await asked('put_back');
  expect(name()).toBe('Engines');
});

it('puts back one that stopped part way for good', async () => {
  await s.makes('ada');
  await s.makesSpace();
  s.drop = (sent) => sent.service === 'subscription' && sent.body['op'] === 'convert';
  s.later(TOKENS_RUN_OUT_MS + 1);
  await s.run();
  s.drop = null;
  expect(s.jobRow()).toMatchObject({ state: 'converting', tries: MAX_TRIES });
  expect(s.items()).toMatchObject([{ team_id: SPACE }]);
  s.sql.exec(askSql([ADA], 'put_back', s.now()));
  await s.run();
  expect(s.jobRow()).toMatchObject({ state: 'put_back', error: null });
  expect(s.items()).toMatchObject([{ team_id: null }]);
});

it('is no longer taken as converted once a put back has begun, however far it gets', async () => {
  await s.makes('ada');
  await s.converts();
  s.drop = (sent) => sent.service === 'media' && sent.body['op'] === 'put_back';
  await asked('put_back');
  expect(s.items()).toMatchObject([{ team_id: null }]);
  expect(s.sql.prepare('SELECT told_at FROM own_space').get()).toEqual({ told_at: null });
});
