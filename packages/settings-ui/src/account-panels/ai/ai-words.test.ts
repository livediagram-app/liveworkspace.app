// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  builtInWords,
  checkedAgo,
  costNote,
  healthWords,
  keySteps,
  aiOnWords,
  whoCanUse,
  refusalWords,
  wrongCompany,
} from './ai-words';

// What Settings › AI says (liveworkspace/docs/specs/003-accounts/ai-keys.md "Refusals in words"): each company's own
// words, and never a word that says more than liveworkspace or the company really does.
describe('Settings › AI words', () => {
  it('say each refusal with what happened and how to fix it, for each company', () => {
    expect(refusalWords('key_rejected', 'openai', 'GPT-6.2 Astra')).toEqual({
      title: 'OpenAI didn’t accept that key',
      body: 'It may be mistyped, revoked, or from another company. Copy it again from the OpenAI dashboard. Nothing was saved.',
    });
    expect(refusalWords('key_model_unavailable', 'openai', 'GPT-6.2 Astra')?.title).toBe(
      'That key can’t use GPT-6.2 Astra',
    );
    expect(refusalWords('server_error', 'anthropic', 'x')).toBeNull();
  });

  it('catch a key for the other company, either way, and nothing else', () => {
    expect(wrongCompany('anthropic', 'sk-proj-abc')?.other).toBe('openai');
    expect(wrongCompany('openai', ' sk-ant-api03-abc')?.other).toBe('anthropic');
    expect(wrongCompany('anthropic', 'sk-ant-api03-abc')).toBeNull();
    expect(wrongCompany('openai', 'sk-proj-abc')).toBeNull();
    expect(wrongCompany('anthropic', 'whatever')).toBeNull();
  });

  it('say a key’s health in a pill, and a failure with its fix', () => {
    expect(healthWords('working', 'anthropic', 'm')).toEqual({ pill: 'Working' });
    expect(healthWords('no-credit', 'openai', 'm')).toMatchObject({ fix: 'credit' });
    expect(healthWords('model-unavailable', 'anthropic', 'Claude Fable 5.2')).toMatchObject({
      pill: 'Model unavailable',
      title: 'This key can’t use Claude Fable 5.2 any more',
      fix: 'model',
    });
    expect(healthWords('unreachable', 'openai', 'm').fix).toBeUndefined();
  });

  it('say when a key was checked', () => {
    const now = 10 * 60 * 60_000;
    expect(checkedAgo(now, now)).toBe('checked just now');
    expect(checkedAgo(now - 60_000, now)).toBe('checked a minute ago');
    expect(checkedAgo(now - 5 * 60_000, now)).toBe('checked 5 minutes ago');
    expect(checkedAgo(now - 60 * 60_000, now)).toBe('checked an hour ago');
    expect(checkedAgo(now - 3 * 60 * 60_000, now)).toBe('checked 3 hours ago');
  });

  it('say credits only with Pro on, and each company’s own steps and costs', () => {
    expect(builtInWords(false).choice).not.toContain('credit');
    expect(builtInWords(true).inUse).toContain('AI credits');
    expect(aiOnWords(false)).not.toContain('credit');
    expect(aiOnWords(true)).toContain('AI credits');
    expect(keySteps('openai', 'sk-')[1]).toContain('Create New Secret Key');
    expect(keySteps('anthropic', 'sk-ant-')[2]).toContain('sk-ant-');
    expect(costNote('openai').title).toBe('OpenAI bills you for what its models answer');
  });

  it('say who can use a key, people who join later included, and who pays', () => {
    expect(whoCanUse('openai', false)).toEqual({
      title: 'Everyone in this space, and anyone who joins later, can use this key in every app.',
      body: 'OpenAI bills the key’s owner for everything the key runs.',
    });
    expect(whoCanUse('anthropic', true).title).toContain('Anyone you add later can use this key');
  });
});
