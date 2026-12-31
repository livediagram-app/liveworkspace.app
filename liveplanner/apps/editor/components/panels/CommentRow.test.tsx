// @vitest-environment jsdom
// A comment's row on a touch screen (docs/specs/012-collaboration/comment-reactions.md "On a touch screen"). jsdom
// lays nothing out, so this holds what the layout stands on: the text, the edit field and the reactions are the row's
// content, at its full width, and every button is in its actions, on the name's line.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Comment } from '@liveplanner/project';
import { CommentReactionsProvider } from '@liveworkspace/workbench/components/comments/CommentReactionsContext';
import {
  COMMENT_ROW,
  COMMENT_ROW_ACTION,
  COMMENT_ROW_CONTENT,
} from '@liveworkspace/workbench/components/comments/comment-row-layout';
import { CommentRow } from './CommentRow';

afterEach(cleanup);

const base: Comment = {
  id: 'c',
  text: 'words',
  authorName: 'Ada Byron',
  authorColor: '#7c3aed',
  createdAt: 1,
};

function renderRow(comment: Partial<Comment> = {}) {
  const onDelete = vi.fn();
  const onEdit = vi.fn();
  render(
    <CommentReactionsProvider value={{ selfKey: 'k', canReact: true, toggle: () => {} }}>
      <ul>
        <CommentRow
          comment={{ ...base, ...comment }}
          resolved={false}
          density="comfortable"
          rail="through"
          onDelete={onDelete}
          onEdit={onEdit}
        />
      </ul>
    </CommentReactionsProvider>,
  );
  const row = screen.getByRole('listitem');
  return {
    row,
    onDelete,
    onEdit,
    content: row.querySelector('[data-comment-content]')!,
    actions: row.querySelector('[data-comment-actions]')!,
  };
}

describe('CommentRow on a touch screen', () => {
  it.each<[string, Partial<Comment>]>([
    ['a comment', {}],
    ['an AI comment', { ai: true, agent: 'Verifier Agent', needsResponse: true }],
    ['a long web address', { text: `https://example.com/${'long'.repeat(40)}` }],
  ])('keeps the buttons out of the text of %s', (_, comment) => {
    const { row, content, actions } = renderRow(comment);
    expect(row.className).toContain(COMMENT_ROW);
    expect(content.className).toBe(COMMENT_ROW_CONTENT);
    expect(content.textContent).toContain(comment.text ?? base.text);
    const buttons = [...row.querySelectorAll('button')];
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Add Reaction',
      'Edit comment',
      'Delete comment',
    ]);
    for (const button of buttons) {
      expect(actions.contains(button)).toBe(true);
      expect(button.className).toContain(COMMENT_ROW_ACTION);
    }
  });

  it('opens the edit field and the tray in the content, and deletes', async () => {
    const { content, actions, onDelete, onEdit } = renderRow();
    fireEvent.click(screen.getByRole('button', { name: 'Add Reaction' }));
    expect(content.contains(await screen.findByRole('group', { name: 'Reactions' }))).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Delete comment' }));
    expect(onDelete).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Edit comment' }));
    const field = await screen.findByRole('textbox', { name: 'Edit comment' });
    expect(content.contains(field)).toBe(true);
    expect(actions.querySelector('button')).toBeNull();
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save.className).toContain('pointer-coarse:min-h-11');
    fireEvent.change(field, { target: { value: 'better words' } });
    fireEvent.click(save);
    expect(onEdit).toHaveBeenCalledWith('better words', []);
  });
});
