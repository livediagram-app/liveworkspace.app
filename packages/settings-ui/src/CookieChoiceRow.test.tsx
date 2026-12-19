// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { COOKIE_CHOICE_ROW_TEXT } from '@liveworkspace/settings/account';
import { beforeEach, describe, expect, it } from 'vitest';
import { CookieChoiceRow } from './CookieChoiceRow';

// Settings › Privacy › Cookie Choice in every app (Work Tracker 1946).
const root = document.documentElement;

beforeEach(() => {
  document.cookie = 'lw_consent=;path=/;max-age=0';
  root.setAttribute('data-lw-consent', 'granted');
});

describe('CookieChoiceRow', () => {
  it('is found by "cookie", and shows the choice that stands with Decline beside it', async () => {
    expect(COOKIE_CHOICE_ROW_TEXT.keywords.split(' ')).toContain('cookie');
    render(<CookieChoiceRow row={COOKIE_CHOICE_ROW_TEXT} />);
    expect(screen.getByText('Cookie Choice')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Accept' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(document.cookie).toContain('lw_consent=0');
    expect(
      (await screen.findByRole('button', { name: 'Decline' })).getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('says nothing is kept under the browser signal or the events opt-out', () => {
    root.setAttribute('data-lw-consent', 'off');
    render(<CookieChoiceRow row={COOKIE_CHOICE_ROW_TEXT} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Nothing is kept')).toBeTruthy();
  });
});
