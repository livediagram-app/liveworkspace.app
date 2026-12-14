// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@/lib/session';

// The Organisations page's buttons (liveworkspace/docs/specs/010-site/site.md "Organisations", The buttons): signed
// out both ask for an account; signed in, Create an Organisation opens New Team in place, and #create opens it on
// arrival, once.

let session: Session = { state: 'checking' };
vi.mock('@/lib/session', () => ({ useSession: () => session }));
vi.mock('./OrganisationNewTeam', () => ({
  default: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog" aria-label="New Team">
      <button type="button" onClick={onClose}>
        Cancel
      </button>
    </div>
  ),
}));

const {
  OrganisationClosingActions,
  OrganisationHeroActions,
  SIGN_UP_HREF,
  SIGN_UP_TO_CREATE_HREF,
} = await import('./OrganisationActions');

const IN: Session = {
  state: 'in',
  name: 'Priya',
  fullName: 'Priya Shah',
  colour: null,
  picture: null,
};

beforeEach(() => window.history.replaceState(null, '', '/organisations'));
afterEach(cleanup);

function links(container: HTMLElement) {
  return [...container.querySelectorAll('a')].map((a) => [
    a.textContent?.trim(),
    a.getAttribute('href'),
  ]);
}

describe('the Organisations page’s buttons', () => {
  for (const state of ['checking', 'out'] as const) {
    it(`ask for an account while ${state === 'out' ? 'signed out' : 'it checks'}`, () => {
      session = { state };
      const { container } = render(
        <>
          <OrganisationHeroActions />
          <OrganisationClosingActions line="Start free." />
        </>,
      );
      expect(links(container)).toEqual([
        ['Create Your Free Account', SIGN_UP_HREF],
        ['Create an Organisation', SIGN_UP_TO_CREATE_HREF],
        ['Create Your Free Account', SIGN_UP_HREF],
        ['Read the Guide', '/help/collaboration/teams/organisations/'],
      ]);
      expect(SIGN_UP_HREF).toBe('/sign-up?return=%2Fexplorer');
      expect(decodeURIComponent(SIGN_UP_TO_CREATE_HREF)).toBe(
        '/sign-up?return=/organisations#create',
      );
      expect(
        container
          .querySelector('[data-organisation-actions]')
          ?.getAttribute('data-organisation-actions'),
      ).toBe('signed-out');
    });
  }

  it('signed in, offers Create an Organisation and the Explorer, and opens New Team in place', async () => {
    session = IN;
    const { container } = render(
      <>
        <OrganisationHeroActions />
        <OrganisationClosingActions line="Start free." />
      </>,
    );
    expect(links(container)).toEqual([
      ['Open Explorer', '/explorer'],
      ['Read the Guide', '/help/collaboration/teams/organisations/'],
    ]);
    const buttons = screen.getAllByRole('button', { name: 'Create an Organisation' });
    expect(buttons).toHaveLength(2);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.focus(buttons[0]!);
    fireEvent.click(buttons[0]!);
    expect(await screen.findByRole('dialog', { name: 'New Team' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.pointerEnter(buttons[1]!);
    fireEvent.click(buttons[1]!);
    expect(await screen.findByRole('dialog', { name: 'New Team' })).toBeTruthy();
  });

  it('signed in at #create, opens New Team at once and drops the hash', async () => {
    session = IN;
    window.history.replaceState(null, '', '/organisations#create');
    render(<OrganisationHeroActions />);
    expect(await screen.findByRole('dialog', { name: 'New Team' })).toBeTruthy();
    expect(window.location.hash).toBe('');
    expect(window.location.pathname).toBe('/organisations');
  });

  it('signed in at another hash, or signed out at #create, opens nothing', () => {
    session = IN;
    window.history.replaceState(null, '', '/organisations#teams');
    const first = render(<OrganisationHeroActions />);
    expect(screen.queryByRole('dialog')).toBeNull();
    first.unmount();
    session = { state: 'out' };
    window.history.replaceState(null, '', '/organisations#create');
    render(<OrganisationHeroActions />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(window.location.hash).toBe('#create');
  });
});
