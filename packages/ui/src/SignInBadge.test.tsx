// @vitest-environment jsdom
// The Sign In badge (livedocuments docs/specs/007-editor/describe-a-page.md "A guest"): a door glyph in a ringed disc on
// its control's corner, hidden from a screen reader (the control's own name says Sign In).
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SIGN_IN_BADGE_WORDS, SignInBadge } from './SignInBadge';

afterEach(cleanup);

describe('SignInBadge', () => {
  it('is a hidden glyph on its control’s corner, with any extra class', () => {
    const { container } = render(<SignInBadge className="extra" />);
    const badge = container.querySelector('[data-sign-in-badge]')!;
    expect(badge.getAttribute('aria-hidden')).toBe('true');
    expect(badge.className).toContain('absolute');
    expect(badge.className).toContain('extra');
    expect(badge.querySelector('svg')).toBeTruthy();
    expect(render(<SignInBadge />).container.firstElementChild!.className).not.toContain(
      'undefined',
    );
    expect(SIGN_IN_BADGE_WORDS).toBe('Sign In');
  });
});
