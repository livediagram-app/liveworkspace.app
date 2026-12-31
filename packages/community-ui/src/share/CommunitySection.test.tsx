// @vitest-environment jsdom
import { communityPostFixture } from '@liveworkspace/community/testing';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CommunityOwnPost } from '@liveworkspace/community';
import { withHost } from '../test/host';
import { CommunityPublicBadge, CommunitySection } from './CommunitySection';

afterEach(cleanup);

const MINE = { publish: false, edit: true, remove: true };
const NONE = { publish: false, edit: false, remove: false };
const post = (state: CommunityOwnPost['state']): CommunityOwnPost => ({
  ...communityPostFixture({ id: 'p1', title: 'Payments platform', likeCount: 3, copyCount: 1 }),
  state,
});

function renderSection(state: CommunityOwnPost['state']) {
  render(
    withHost(
      <CommunitySection
        signedIn
        signInHref="/sign-in/"
        sharePasswordSet={false}
        post={post(state)}
        can={state === 'hidden' ? NONE : MINE}
        loading={false}
        error={null}
        onPublish={vi.fn()}
        onEdit={vi.fn()}
        onRemove={vi.fn(async () => {})}
      />,
    ),
  );
}

// docs/specs/025-community/community.md "Reports and moderation": a post hidden by reports is final.
describe('CommunitySection', () => {
  it('draws the Community tab badge, Public, in words', () => {
    render(withHost(<CommunityPublicBadge />));
    expect(document.querySelector('[data-community-public]')?.textContent).toBe('Public');
  });

  it('offers Edit Listing and Remove for a listed post', () => {
    renderSection('listed');
    expect(screen.getByRole('button', { name: 'Edit Listing' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove From Community' })).toBeTruthy();
  });

  it('says a hidden post is hidden for good, and offers nothing to change it', () => {
    renderSection('hidden');
    expect(screen.getByText(/Hidden after reports\./)).toBeTruthy();
    expect(screen.getByText(/can no longer be changed or removed/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit Listing' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove From Community' })).toBeNull();
  });
});

describe('CommunitySection, every face', () => {
  type Over = Partial<Parameters<typeof CommunitySection>[0]>;
  const base = (over: Over = {}) => ({
    signedIn: true,
    signInHref: '/sign-in/?redirect_url=%2Fdocument%2Fd1',
    sharePasswordSet: false,
    post: null,
    can: MINE,
    loading: false,
    error: null,
    onPublish: vi.fn(),
    onEdit: vi.fn(),
    onRemove: vi.fn(async () => {}),
    ...over,
  });

  it('asks a guest to sign in', () => {
    render(withHost(<CommunitySection {...base({ signedIn: false })} />));
    // Named by its heading word alone, not the help link beside it.
    expect(screen.getByRole('region', { name: 'Community' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Sign In to Share' }).getAttribute('href')).toBe(
      '/sign-in/?redirect_url=%2Fdocument%2Fd1',
    );
  });

  it('shows loading, then a failed read in words', () => {
    render(withHost(<CommunitySection {...base({ loading: true })} />));
    expect(screen.getByLabelText('Loading')).toBeTruthy();
    cleanup();
    render(
      withHost(
        <CommunitySection {...base({ error: "We couldn't reach the Community. Try again." })} />,
      ),
    );
    expect(screen.getByText("We couldn't reach the Community. Try again.")).toBeTruthy();
  });

  it('says before the form when the open first tab is empty, and holds Share to Community', () => {
    // Issue #988: the refusal came only after the whole form was filled in, and Cancel lost the draft.
    const onPublish = vi.fn();
    render(withHost(<CommunitySection {...base({ onPublish, firstTabEmpty: true })} />));
    const share = screen.getByRole<HTMLButtonElement>('button', { name: 'Share to Community' });
    expect(share.disabled).toBe(true);
    expect(
      screen.getByText(
        'Add something to your first tab before sharing: it is the picture on your Community card.',
      ),
    ).toBeTruthy();
    fireEvent.click(share);
    expect(onPublish).not.toHaveBeenCalled();
  });

  it('says the Community is public, and holds Share to Community while a password is set', () => {
    const onPublish = vi.fn();
    render(withHost(<CommunitySection {...base({ onPublish })} />));
    expect(screen.getByText('public')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Share to Community' }));
    expect(onPublish).toHaveBeenCalledTimes(1);
    cleanup();
    render(withHost(<CommunitySection {...base({ sharePasswordSet: true })} />));
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Share to Community' }).disabled,
    ).toBe(true);
    expect(
      screen.getByText('Remove the share password to share it to the Community.'),
    ).toBeTruthy();
    cleanup();
    // Behind Require Sign In (or domains) a post can't be public either.
    render(withHost(<CommunitySection {...base({ shareSignInSet: true })} />));
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Share to Community' }).disabled,
    ).toBe(true);
    expect(screen.getByText('Turn off Require Sign In to share it to the Community.')).toBeTruthy();
  });

  it('asks once before removing a listed post, and Keep It changes nothing', async () => {
    const onRemove = vi.fn(async () => {});
    const onEdit = vi.fn();
    render(withHost(<CommunitySection {...base({ post: post('listed'), onRemove, onEdit })} />));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Listing' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Remove From Community' }));
    // Focus follows the swap: into the question, and back to Remove From Community on Keep It.
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Keep It' }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep It' }));
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Remove From Community' }),
    );
    expect(onRemove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove From Community' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(onRemove).toHaveBeenCalledTimes(1));
  });

  it('says by name that the organisation has turned it off, in place of Share to Community', () => {
    render(
      withHost(
        <CommunitySection
          {...base({ can: NONE, refusal: 'organisation_off', organisation: 'Northwind' })}
        />,
      ),
    );
    expect(
      screen.getByText(
        'Northwind has turned off sharing to the Community. Its admins can turn it back on.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Share to Community' })).toBeNull();
    cleanup();
    // Its name not known, and the other reasons nothing can be published from here.
    for (const [refusal, words] of [
      ['organisation_off', /This organisation has turned off sharing/],
      ['not_in_space', /Only people in the space this canvas is in can share it/],
      ['put_away', /in the Trash or Archived/],
    ] as const) {
      render(withHost(<CommunitySection {...base({ can: NONE, refusal })} />));
      expect(screen.getByText(words)).toBeTruthy();
      cleanup();
    }
  });

  it('keeps a post in sight while it is turned off, to remove but not to view or edit', () => {
    render(
      withHost(
        <CommunitySection
          {...base({
            post: post('listed'),
            can: { ...NONE, remove: true },
            refusal: 'organisation_off',
            organisation: 'Northwind',
          })}
        />,
      ),
    );
    expect(screen.getByText(/isn.t shown there until it is turned back on/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove From Community' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'View Post' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit Listing' })).toBeNull();
  });

  it('shows another member’s post: an admin may remove it, others are told who can', () => {
    render(
      withHost(
        <CommunitySection {...base({ post: post('listed'), can: { ...NONE, remove: true } })} />,
      ),
    );
    expect(screen.getByRole('link', { name: 'View Post' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove From Community' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit Listing' })).toBeNull();
    cleanup();
    render(withHost(<CommunitySection {...base({ post: post('listed'), can: NONE })} />));
    expect(screen.getByText(/Only the person who shared it, and the admins/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove From Community' })).toBeNull();
  });
});
