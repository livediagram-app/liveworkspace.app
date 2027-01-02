// Sharing a file: what its passes open, where they lead, and what an app's item has that it hasn't.
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { IndexClient, ShareLink } from '@liveworkspace/index-client';
import { describe, expect, it, vi } from 'vitest';
import { levelBlurb } from './share/parts';
import { ShareDialog } from './ShareDialog';

const link = (over: Partial<ShareLink>) => ({
  code: 'c1',
  itemId: 'f1',
  level: 'view',
  tabId: null,
  expiry: 'never',
  expiresAt: null,
  createdAt: 1,
  ...over,
});

function open() {
  const createShareLink = vi.fn(async (_: string, input: Partial<ShareLink>) => ({
    link: link({ ...input, code: 'made' }),
  }));
  const client = {
    listShareLinks: async () => ({ links: [link({})], passwordSet: false }),
    createShareLink,
  } as unknown as IndexClient;
  const shareUrl = vi.fn(() => 'https://app.test/never');
  render(
    <ShareDialog
      client={client}
      item={{ id: 'f1', app: 'liveworkspace', kind: 'file', sharedVia: null, title: 'Plan.pdf' }}
      shareUrl={shareUrl}
      onClose={vi.fn()}
      notify={vi.fn()}
    />,
  );
  return { createShareLink, shareUrl };
}

describe('sharing a file', () => {
  it('offers Editor and Viewer alone, in a file’s own words', async () => {
    const { shareUrl } = open();
    await screen.findByRole('button', { name: 'Copy Viewer pass link' });
    // Viewer to start, and the picker lists the only other one.
    fireEvent.click(screen.getByRole('button', { name: /^Pass level: Viewer\./ }));
    const levels = [...document.querySelectorAll('[data-level]')];
    expect(levels.map((l) => l.getAttribute('data-level'))).toEqual(['edit']);
    expect(levels[0]!.textContent).toContain(levelBlurb('edit', 'liveworkspace'));
    expect(screen.queryByText(/Participant/)).toBeNull();
    expect(screen.queryByText(/community/i)).toBeNull();
    await waitFor(() => expect(document.body.innerHTML).toContain('/file/share/c1'));
    expect(shareUrl).not.toHaveBeenCalled();
  });
});
