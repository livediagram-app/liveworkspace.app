import { describe, expect, it } from 'vitest';
import { TEST_PRODUCT } from '../testing/product';
import { createLocalVerbs } from './local';

const verbs = createLocalVerbs({
  product: TEST_PRODUCT,
  guides: { names: ['start', 'ids'], summary: 'Short guides' },
});
type Verb = { id: string; text?: (output: never) => readonly string[] };
const said = (id: string, output: unknown) =>
  (verbs as readonly Verb[]).find((v) => v.id === id)!.text!(output as never);

describe('the verbs a CLI runs itself', () => {
  it('declares each one as local, with examples under the product’s own name', () => {
    expect(verbs.map((v) => v.id)).toEqual([
      'guide',
      'skill.print',
      'skill.install',
      'api',
      'auth.login',
      'auth.status',
      'auth.logout',
      'telemetry.on',
      'telemetry.off',
    ]);
    for (const verb of verbs) {
      expect(verb.local, verb.id).toBe(true);
      for (const example of verb.cli!.examples) expect(example).toMatch(/acme/i);
    }
  });

  it('prints what each one did', () => {
    expect(said('guide', { text: 'Start here' })).toEqual(['Start here']);
    expect(said('skill.print', { text: '# Skill' })).toEqual(['# Skill']);
    expect(said('skill.install', { path: '/a/SKILL.md' })).toEqual(['/a/SKILL.md']);
    expect(said('api', { text: '{}', status: 200 })).toEqual(['{}']);
    expect(said('auth.login', { host: 'h', account: 'a' })).toEqual(['signed in to h as a']);
    expect(said('auth.logout', { host: 'h' })).toEqual(['signed out of h']);
    expect(said('telemetry.off', { telemetry: 'off' })).toEqual(['telemetry off']);
  });

  it('says who is signed in, never the secret', () => {
    const lines = said('auth.status', {
      host: 'h',
      account: 'a@example.com',
      token: 'Laptop',
      role: 'edit',
      expires: 'never',
      source: 'file',
    }).join('\n');
    for (const word of ['host', 'a@example.com', 'Laptop', 'edit', 'never', 'file'])
      expect(lines).toContain(word);
  });
});
