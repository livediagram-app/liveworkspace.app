import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AccountMenu } from './AccountMenu';

// The trigger's marks a crowded host header reads (liveworkspace.app's Explorer header, AppPageHeader's
// COMPACT_RIGHT; Work Tracker 1786): `data-chevron`, dropped on a phone there, and `data-account-label`, dropped below
// `lg`, so the row fits without the control knowing about the header.

afterEach(cleanup);

const trigger = () => screen.getByRole('button', { name: /account menu$/ });

describe('the account trigger’s marks', () => {
  it('marks the chevron and the name, signed in', () => {
    render(<AccountMenu name="Ada" fullName="Ada Lovelace" onSignOut={async () => true} />);
    expect(trigger().querySelectorAll('svg[data-chevron]')).toHaveLength(1);
    expect(trigger().querySelector('[data-account-label]')!.textContent).toBe('Ada');
  });

  it('marks them for a guest too', () => {
    render(<AccountMenu guest={{ signInHref: '/sign-in', signUpHref: '/sign-up' }} />);
    expect(trigger().querySelector('svg[data-chevron]')).toBeTruthy();
    expect(trigger().querySelector('[data-account-label]')!.textContent).toBe('Guest');
  });
});
