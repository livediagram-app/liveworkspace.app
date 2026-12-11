// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { DESTINATION_FALLBACK, productOrigins, safeDestination } from './destinations';

// Every address the welcome navigates to (liveworkspace/docs/specs/003-accounts/onboarding.md "Behaviour"): a path on
// this site, or a full address on a product's own origin; anything else goes to Home.
const ORIGINS = new Set([window.location.origin, 'https://www.livediagram.app']);

describe('safeDestination', () => {
  it('keeps a path on this site, normalised as the browser resolves it', () => {
    expect(safeDestination('/explorer/team?id=t1#x', ORIGINS)).toBe('/explorer/team?id=t1#x');
    expect(safeDestination('/a/../explorer', ORIGINS)).toBe('/explorer');
  });

  it('keeps a full address on a product’s own origin', () => {
    expect(safeDestination('https://www.livediagram.app/new?kind=flowchart', ORIGINS)).toBe(
      'https://www.livediagram.app/new?kind=flowchart',
    );
  });

  it.each([
    null,
    undefined,
    '',
    'explorer',
    '//evil.example/x',
    '/\\evil.example',
    '\\\\evil.example',
    '/\t/evil.example',
    ' /explorer',
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'https://evil.example/explorer',
    'https://www.livediagram.app.evil.example/',
    'https://user:pass@www.livediagram.app/',
    'http:%2F%2Fevil.example',
    'https:\\\\evil.example',
  ])('sends %j home', (href) => {
    expect(safeDestination(href, ORIGINS)).toBe(DESTINATION_FALLBACK);
  });

  it('keeps an encoded slash pair as a path on this site, never another origin', () => {
    expect(safeDestination('/%2F%2Fevil.example', ORIGINS)).toBe('/%2F%2Fevil.example');
    expect(safeDestination('/%5Cevil.example', ORIGINS)).toBe('/%5Cevil.example');
  });

  it('allows this page’s origin, liveworkspace.app’s and each app’s', () => {
    const origins = productOrigins();
    expect(origins.has(window.location.origin)).toBe(true);
    expect(origins.size).toBeGreaterThan(1);
  });
});
