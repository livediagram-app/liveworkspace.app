// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { HERO_LAST_KEY } from '@liveworkspace/explorer/hero-memory';
import { noteHomeBanner } from './home-banner';

describe('Show Home Banner in Settings', () => {
  afterEach(() => localStorage.clear());

  it('updates every value the Explorer remembers, so the next load paints the banner as set', () => {
    localStorage.setItem(HERO_LAST_KEY('liveplanner', 'acct_1'), '1');
    localStorage.setItem(HERO_LAST_KEY('livediagram', 'acct_1'), '1');
    noteHomeBanner('homeBanner', true);
    expect(localStorage.getItem(HERO_LAST_KEY('liveplanner', 'acct_1'))).toBe('0');
    expect(localStorage.getItem(HERO_LAST_KEY('livediagram', 'acct_1'))).toBe('0');
    noteHomeBanner('homeBanner', false);
    expect(localStorage.getItem(HERO_LAST_KEY('liveplanner', 'acct_1'))).toBe('1');
  });

  it('leaves them alone for any other setting', () => {
    localStorage.setItem(HERO_LAST_KEY('liveplanner', 'acct_1'), '1');
    noteHomeBanner('telemetryEnabled', true);
    expect(localStorage.getItem(HERO_LAST_KEY('liveplanner', 'acct_1'))).toBe('1');
  });
});
