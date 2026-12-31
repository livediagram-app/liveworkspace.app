// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { Comment } from '@livedocuments/document';
import { CommentBubbles } from './CommentBubbles';

// A bubble's web addresses are links in the bubble's own colour, whatever the card's
// (liveworkspace/docs/specs/022-interface-design/linked-text.md; Work Tracker 2095).
it('links an address in a bubble, in the text’s colour', () => {
  const comment: Comment = {
    id: 'c1',
    text: 'See https://example.com/a.',
    createdAt: 1,
    authorName: 'Tom',
    authorColor: '#000',
  };
  render(
    <CommentBubbles comments={[comment]} selfId="me" textColor="#111" now={2} freshFrom={9} />,
  );
  const link = screen.getByRole('link', { name: 'https://example.com/a' });
  expect(link.className).toContain('text-inherit');
  expect(link.className).not.toContain('text-brand');
});

// Work Tracker 2144: an AI's comment is its assistant's, whoever's token it used.
it('signs an assistant’s comment with the assistant, apart from its person’s own', () => {
  const mine: Comment = {
    id: 'c1',
    text: 'Mine',
    createdAt: 1,
    authorId: 'me',
    authorName: 'Tom',
    authorColor: '#000',
  };
  const ai: Comment = { ...mine, id: 'c2', text: 'Checked', ai: true, agent: 'Claude Code' };
  render(
    <CommentBubbles comments={[mine, ai]} selfId="me" textColor="#111" now={2} freshFrom={9} />,
  );
  expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    expect.stringMatching(/^TYou.*Mine$/),
    expect.stringMatching(/^CClaude Code.*Checked$/),
  ]);
});
