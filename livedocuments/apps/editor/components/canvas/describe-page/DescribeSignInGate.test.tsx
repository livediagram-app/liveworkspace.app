// @vitest-environment jsdom
// docs/specs/007-editor/describe-a-page.md "A guest": the gate says Sign In Needed and what Describe does, and Sign In
// comes back to this very document with the dialog asked open over the page here.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DescribeSignInGate, describeGateMessage } from './DescribeSignInGate';

vi.mock('@/hooks/ui/useToast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

describe('DescribeSignInGate', () => {
  it('explains Describe, offers Sign In back to here with the dialog asked open, and closes', async () => {
    window.history.replaceState(null, '', '/d/doc_1?share=ab');
    const onClose = vi.fn();
    render(
      <DescribeSignInGate kind="slide" ask={{ scope: 'page', pageId: 'p2' }} onClose={onClose} />,
    );
    expect(await screen.findByText('Sign In Needed')).toBeTruthy();
    expect(screen.getByText(describeGateMessage('slide'))).toBeTruthy();
    const signIn = screen.getByRole('link', { name: /Sign In/ });
    const back = decodeURIComponent(signIn.getAttribute('href') ?? '');
    expect(back).toContain('/d/doc_1?share=ab&describe=page&describePage=p2');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('says what each kind does, then the platform’s line', () => {
    expect(describeGateMessage('article')).toBe(
      'AI writes an article from your words: say what it is about, and it writes its title and its sections. You need to sign in to a liveworkspace account to use Describe an Article.',
    );
  });
});
