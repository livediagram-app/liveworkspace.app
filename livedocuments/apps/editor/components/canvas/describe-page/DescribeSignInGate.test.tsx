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

  it('names the whole document when a start tile asked for it', async () => {
    render(<DescribeSignInGate kind="slide" ask={{ scope: 'document' }} onClose={vi.fn()} />);
    expect(await screen.findByText('Describe a Deck')).toBeTruthy();
    expect(describeGateMessage('slide', 'document')).toBe(
      'AI makes every page from your words: say what it is about, or paste your notes, and it writes an outline, then each page. You need to sign in to a liveworkspace account to use Describe a Deck.',
    );
    expect(screen.getByText(describeGateMessage('slide', 'document'))).toBeTruthy();
    // A flashcard tab has no whole side: its gate is Describe a Card's.
    expect(describeGateMessage('flashcard', 'document')).toBe(describeGateMessage('flashcard'));
  });

  it('says what each kind does, then the platform’s line', () => {
    expect(describeGateMessage('article')).toBe(
      'AI writes an article from your words: say what it is about, and it writes its title and its sections. You need to sign in to a liveworkspace account to use Describe an Article.',
    );
  });
});
