import { afterEach, describe, expect, it } from 'vitest';
import { HERO_LAST_KEY, rememberHeroHidden } from './hero-memory';

// Work Tracker 1833: every writer of Show Home Banner keeps the Explorer's first paint true to it.
describe('rememberHeroHidden', () => {
  afterEach(() => localStorage.clear());

  it('updates every remembered value without a person, narrowed to the apps named', () => {
    localStorage.setItem(HERO_LAST_KEY('liveplanner', 'a'), '1');
    localStorage.setItem(HERO_LAST_KEY('livediagram', 'b'), '1');
    localStorage.setItem('liveworkspace:explorer-hero-hidden:liveplanner', '1');
    rememberHeroHidden(false, { apps: ['liveplanner'] });
    expect(localStorage.getItem(HERO_LAST_KEY('liveplanner', 'a'))).toBe('0');
    expect(localStorage.getItem(HERO_LAST_KEY('livediagram', 'b'))).toBe('1');
    // This browser's own (guest) choice is not the host's word.
    expect(localStorage.getItem('liveworkspace:explorer-hero-hidden:liveplanner')).toBe('1');
    rememberHeroHidden(false);
    expect(localStorage.getItem(HERO_LAST_KEY('livediagram', 'b'))).toBe('0');
  });

  it('writes one person’s value for the apps named, leaving another person’s', () => {
    localStorage.setItem(HERO_LAST_KEY('liveplanner', 'other'), '0');
    rememberHeroHidden(true, { viewer: 'me', apps: ['liveplanner', 'livedesign'] });
    expect(localStorage.getItem(HERO_LAST_KEY('liveplanner', 'me'))).toBe('1');
    expect(localStorage.getItem(HERO_LAST_KEY('livedesign', 'me'))).toBe('1');
    expect(localStorage.getItem(HERO_LAST_KEY('liveplanner', 'other'))).toBe('0');
  });
});
