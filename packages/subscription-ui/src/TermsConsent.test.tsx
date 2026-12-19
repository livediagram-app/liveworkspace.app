// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { TermsConsent } from './TermsConsent';

// subscription.md "The terms before payment", sign-in.md "The terms" (Work Tracker 1953).

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('TermsConsent', () => {
  it('says what continuing agrees to, each policy a link on liveworkspace.app that opens in a new tab', () => {
    render(<TermsConsent />);
    const line = document.querySelector('[data-terms-consent]')!;
    expect(line.textContent).toBe(
      'By continuing you agree to the Terms of Use and Privacy Policy.',
    );
    const terms = screen.getByRole('link', { name: 'Terms of Use' });
    const privacy = screen.getByRole('link', { name: 'Privacy Policy' });
    expect(terms.getAttribute('href')).toBe(`${PLATFORM_SITE.url}/terms`);
    expect(privacy.getAttribute('href')).toBe(`${PLATFORM_SITE.url}/privacy`);
    for (const link of [terms, privacy]) {
      // A new tab, so the form or dialog it sits under keeps what was typed.
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noreferrer');
    }
  });

  it("links staging's policies from a staging address", () => {
    const real = window.location;
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      ...real,
      host: 'staging.livediagram.app',
    });
    render(<TermsConsent />);
    expect(screen.getByRole('link', { name: 'Terms of Use' }).getAttribute('href')).toBe(
      'https://staging.liveworkspace.app/terms',
    );
    expect(screen.getByRole('link', { name: 'Privacy Policy' }).getAttribute('href')).toBe(
      'https://staging.liveworkspace.app/privacy',
    );
  });

  it('takes the type and colour it is given', () => {
    render(<TermsConsent className="text-center text-[13px]" />);
    expect(document.querySelector('[data-terms-consent]')!.className).toBe(
      'm-0 text-center text-[13px]',
    );
  });
});
