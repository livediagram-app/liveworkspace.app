import { describe, expect, it } from 'vitest';
import { backOutTarget } from './back-out';

// each product's docs/specs/007-editor/new-design-route.md "Escape backs out".
describe('backOutTarget', () => {
  const origin = 'https://app.example';

  it('goes back to the page of ours that opened the wizard', () => {
    expect(backOutTarget({ referrer: 'https://app.example/', origin, historyLength: 2 })).toBe(
      'back',
    );
    expect(
      backOutTarget({
        referrer: 'https://app.example/explorer/recent',
        origin,
        historyLength: 5,
      }),
    ).toBe('back');
  });

  it('goes home with nothing of ours to go back to', () => {
    expect(backOutTarget({ referrer: '', origin, historyLength: 1 })).toBe('home');
    expect(backOutTarget({ referrer: 'https://example.com/', origin, historyLength: 3 })).toBe(
      'home',
    );
    expect(backOutTarget({ referrer: 'https://app.example/', origin, historyLength: 1 })).toBe(
      'home',
    );
    expect(backOutTarget({ referrer: 'not a url', origin, historyLength: 3 })).toBe('home');
  });

  it('never goes back to the wizard itself', () => {
    expect(
      backOutTarget({
        referrer: 'https://app.example/new?folder=f1',
        origin,
        historyLength: 3,
      }),
    ).toBe('home');
  });
});
