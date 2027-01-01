// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { claimWelcome, keepArrival, markLeaving, readLeaving, clearArrival } from './return-marker';
import { ME } from '../test/fixture';

// subscription.md "Back from the checkout", "Once an upgrade": what the browser keeps of leaving for a checkout.

const KEY = 'liveworkspace:subscription:leaving';
const refuse = (method: 'getItem' | 'setItem' | 'removeItem') =>
  vi.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new DOMException('refused', 'SecurityError');
  });

afterEach(() => vi.restoreAllMocks());

describe('the word of leaving', () => {
  it('gives each leaving an id of its own', () => {
    markLeaving({ owner: ME, kind: 'checkout' });
    const first = readLeaving();
    markLeaving({ owner: ME, kind: 'checkout' });
    expect(first?.id).toBeTruthy();
    expect(readLeaving()?.id).not.toBe(first?.id);
  });

  it('keeps an organisation’s, and whether the owner had paid already', () => {
    markLeaving({ owner: 'o:org_north', kind: 'checkout', paid: true });
    expect(readLeaving()).toMatchObject({ owner: 'o:org_north', kind: 'checkout', paid: true });
  });

  it('reads nothing from a word it can’t trust', () => {
    for (const raw of [
      '{',
      '7',
      'null',
      '{"owner":"x:1","kind":"checkout"}',
      `{"owner":"${ME}"}`,
    ]) {
      sessionStorage.setItem(KEY, raw);
      expect(readLeaving()).toBeNull();
    }
  });

  it('an arrival never touches the word of a later leaving', () => {
    markLeaving({ owner: ME, kind: 'checkout' });
    const arrival = readLeaving()!;
    keepArrival(arrival);
    expect(readLeaving()?.arrived).toBe(true);
    markLeaving({ owner: 't:team_side', kind: 'checkout' });
    keepArrival(arrival);
    clearArrival(arrival);
    expect(readLeaving()).toMatchObject({ owner: 't:team_side' });
    expect(readLeaving()?.arrived).toBeUndefined();
  });

  it('refused storage keeps nothing and throws nothing', () => {
    refuse('getItem');
    refuse('setItem');
    refuse('removeItem');
    markLeaving({ owner: ME, kind: 'checkout' });
    expect(readLeaving()).toBeNull();
    expect(() => clearArrival({ owner: ME, kind: 'checkout', id: 'a' })).not.toThrow();
  });
});

describe('claimWelcome', () => {
  it('is the first tab’s alone, for each upgrade', () => {
    expect(claimWelcome('a')).toBe(true);
    expect(claimWelcome('a')).toBe(false);
    expect(claimWelcome('b')).toBe(true);
  });

  it('is granted where the browser refuses storage', () => {
    refuse('getItem');
    expect(claimWelcome('a')).toBe(true);
  });
});
