// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CardThreads } from './CardThreads';
import { ME, card, comment, liveThreads, thread } from './thread-test-kit';

// Links in a card's comments (docs/specs/026-plan/items.md "Comments",
// liveworkspace/docs/specs/022-interface-design/linked-text.md; Work Tracker 2095): a comment, a reply and an
// assistant's comment, all already posted, and the closed thread's one-line preview, which is part of a button.
afterEach(cleanup);

const THREAD = thread('th-a', {
  comments: [
    comment('c1', {
      text: '@sam see https://example.com/spec.',
      authorId: ME,
      mentions: [{ userId: 'u1', name: 'Sam', handle: 'sam' }],
    }),
    comment('c2', { text: 'A reply (https://example.com/reply)' }),
    comment('c3', {
      text: 'Built it: [pull request](https://example.com/pr/1), not [this](javascript:alert(1))',
      ai: true,
      agent: 'claude-code',
    }),
    comment('c4', { text: 'Last https://example.com/last' }),
  ],
});

function show() {
  const live = liveThreads([THREAD], { isEditor: true, canComment: true });
  render(
    <live.Live>
      <CardThreads item={card()} />
    </live.Live>,
  );
  return document.querySelector<HTMLElement>('[data-thread="th-a"]')!;
}
const header = (tile: HTMLElement) =>
  tile.querySelector<HTMLButtonElement>('button[aria-expanded]')!;

describe("links in a card's comments", () => {
  it('links every comment’s addresses in an open thread, and opens no edit when one is clicked', async () => {
    const tile = show();
    if (header(tile).getAttribute('aria-expanded') === 'false') fireEvent.click(header(tile));
    const link = await screen.findByRole('link', { name: 'https://example.com/spec' });
    const links = within(tile).getAllByRole('link');
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['https://example.com/spec', 'https://example.com/spec'],
      ['https://example.com/reply', 'https://example.com/reply'],
      ['pull request', 'https://example.com/pr/1'],
      ['https://example.com/last', 'https://example.com/last'],
    ]);
    for (const a of links) {
      expect(a.getAttribute('target')).toBe('_blank');
      expect(a.getAttribute('rel')).toBe('noopener noreferrer');
      expect(a.closest('button')).toBeNull();
    }
    expect(within(tile).getByText('@sam').className).toContain('font-semibold');
    expect(tile.textContent).toContain('not [this](javascript:alert(1))');
    fireEvent.click(link);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(header(tile).getAttribute('aria-expanded')).toBe('true');
  });

  it('keeps the closed thread’s preview plain, since it is part of a button', () => {
    const tile = show();
    if (header(tile).getAttribute('aria-expanded') === 'true') fireEvent.click(header(tile));
    expect(tile.querySelector('[data-thread-preview]')?.textContent).toContain(
      'https://example.com/last',
    );
    expect(within(tile).queryByRole('link')).toBeNull();
  });
});
