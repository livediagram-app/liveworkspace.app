// @vitest-environment jsdom
// docs/specs/007-editor/describe-a-page.md "A guest": the shared Sign In screen naming Describe as what asked, and Sign
// In comes back to this very document with the dialog asked open over the page here.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DescribeSignInGate } from './DescribeSignInGate';

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

describe('DescribeSignInGate', () => {
  it('names Describe, offers Sign In back to here with the dialog asked open, and closes', () => {
    window.history.replaceState(null, '', '/d/doc_1?share=ab');
    const onClose = vi.fn();
    render(
      <DescribeSignInGate kind="slide" ask={{ scope: 'page', pageId: 'p2' }} onClose={onClose} />,
    );
    expect(screen.getByRole('dialog', { name: 'Sign In to Continue' })).toBeTruthy();
    expect(screen.getByText('Describe a Slide')).toBeTruthy();
    const signIn = screen.getByRole('link', { name: 'Sign In or Create Account' });
    expect(decodeURIComponent(signIn.getAttribute('href') ?? '')).toContain(
      '/d/doc_1?share=ab&describe=page&describePage=p2',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Not Now' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('names the whole document when a start tile asked for it', () => {
    render(<DescribeSignInGate kind="slide" ask={{ scope: 'document' }} onClose={vi.fn()} />);
    expect(screen.getByText('Describe a Deck')).toBeTruthy();
  });
});
