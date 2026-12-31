// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { isInMenuSurface } from '@liveworkspace/ui';
import { CommentReactionsProvider } from '@liveworkspace/workbench/components/comments/CommentReactionsContext';
import {
  COMMENT_ROW,
  COMMENT_ROW_ACTION,
  COMMENT_ROW_CONTENT,
} from '@liveworkspace/workbench/components/comments/comment-row-layout';
import { commentFieldKey, keepRefusedComment } from '@liveworkspace/workbench/lib/refused-comments';
import {
  COMMENT_POPOVER_WIDTH,
  CommentThreadPopover,
  commentPopoverBox,
} from './CommentThreadPopover';

// The comment thread popover (docs/specs/012-collaboration/comment-mentions.md): the composer takes the
// caret when the popover opens, including when its anchor lands a render after it, so what is typed
// next is the comment.

const noop = () => {};

function renderPopover(elementId: string) {
  render(
    <CommentThreadPopover
      elementId={elementId}
      thread={undefined}
      onAddComment={noop}
      onDeleteComment={noop}
      onResolve={noop}
      onUnresolve={noop}
      onClose={noop}
      selfId="me"
    />,
  );
}

function addAnchor(id: string) {
  const anchor = document.createElement('div');
  anchor.dataset.elementId = id;
  document.body.appendChild(anchor);
  return anchor;
}

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

describe('CommentThreadPopover', () => {
  // Backspace on Close or Resolve deleted the element, and its thread with it.
  it('holds the canvas shortcuts off while focus is on one of its buttons', () => {
    addAnchor('a');
    renderPopover('a');
    for (const button of screen.getAllByRole('button')) expect(isInMenuSurface(button)).toBe(true);
  });

  // A refused comment's words exist nowhere else: back in their own thread's field, ahead of anything typed since.
  it('takes a refused comment back into its field, open or opened later', () => {
    addAnchor('a');
    keepRefusedComment(commentFieldKey('other'), { text: 'not here', mentions: [] });
    keepRefusedComment(commentFieldKey('a'), { text: 'my words', mentions: [] });
    renderPopover('a');
    const field = screen.getByPlaceholderText<HTMLTextAreaElement>('Add a comment…');
    expect(field.value).toBe('my words');
    fireEvent.change(field, { target: { value: 'typed since' } });
    act(() => keepRefusedComment(commentFieldKey('a'), { text: 'again', mentions: [] }));
    expect(field.value).toBe('again\ntyped since');
  });

  it('has the words typed and not posted when the thread is opened again, on that thread alone', async () => {
    addAnchor('draft-a');
    addAnchor('draft-b');
    renderPopover('draft-a');
    const field = () => screen.getByPlaceholderText<HTMLTextAreaElement>('Add a comment…');
    fireEvent.change(field(), { target: { value: 'half a thought' } });
    cleanup();
    await act(async () => {});
    renderPopover('draft-b');
    expect(field().value).toBe('');
    cleanup();
    renderPopover('draft-a');
    expect(field().value).toBe('half a thought');
    // Posted, nothing of it is kept.
    fireEvent.click(screen.getByRole('button', { name: 'Comment' }));
    cleanup();
    await act(async () => {});
    renderPopover('draft-a');
    expect(field().value).toBe('');
  });

  // Focus fell to the page behind, where the next Backspace deleted the element and its thread with it.
  it('keeps focus inside when Resolve, Reopen or a deleted comment takes the pressed button away', () => {
    addAnchor('a');
    const comment = (id: string) => ({
      id,
      authorId: 'me',
      authorName: 'Me',
      authorColor: '#0ea5e9',
      text: `words ${id}`,
      createdAt: 1,
    });
    const at = (resolved: boolean, ids: string[]) => (
      <CommentThreadPopover
        elementId="a"
        thread={{ resolved, comments: ids.map(comment) }}
        onAddComment={noop}
        onDeleteComment={noop}
        onResolve={noop}
        onUnresolve={noop}
        onClose={noop}
        selfId="me"
      />
    );
    const { rerender } = render(at(false, ['1', '2']));
    const dialog = screen.getByRole('dialog');
    act(() => screen.getByRole('button', { name: 'Resolve' }).focus());
    rerender(at(true, ['1', '2']));
    expect(document.activeElement).toBe(dialog);
    act(() => screen.getByRole('button', { name: 'Reopen' }).focus());
    rerender(at(false, ['1', '2']));
    expect(document.activeElement).toBe(dialog);
    act(() => screen.getAllByRole('button', { name: 'Delete comment' })[1]!.focus());
    rerender(at(false, ['1']));
    expect(document.activeElement).toBe(dialog);
    expect(isInMenuSurface(dialog)).toBe(true);
  });

  it('focuses the composer when it opens on an anchor already there', () => {
    addAnchor('a');
    renderPopover('a');
    expect(document.activeElement).toBe(screen.getByPlaceholderText('Add a comment…'));
  });

  it('is a dialog named by its title, with no banner landmark inside', () => {
    addAnchor('a');
    renderPopover('a');
    const dialog = screen.getByRole('dialog', { name: 'Comments' });
    expect(dialog.querySelector('header')).toBeNull();
    // Close takes a finger's tap height (docs/specs/004-interface-design/touch-targets.md).
    expect(screen.getByRole('button', { name: 'Close comments' }).className).toContain(
      'touch-target-y',
    );
  });

  it('keeps close inside the popover: the title gives way, the controls never shrink', () => {
    addAnchor('a');
    renderPopover('a');
    const title = screen.getByRole('heading', { name: 'Comments' });
    expect(title.className).toContain('min-w-0');
    expect(title.className).toContain('truncate');
    const controls = screen.getByRole('button', { name: 'Close comments' }).parentElement!;
    expect(controls.className).toContain('shrink-0');
    // Measured in the browser: a resolved thread's header (Send to Plan, Resolved, Reopen, close) needs 297px.
    expect(COMMENT_POPOVER_WIDTH).toBeGreaterThanOrEqual(300);
  });

  it('focuses the composer once an anchor that lands later places it', () => {
    renderPopover('late');
    expect(screen.queryByRole('dialog')).toBeNull();
    addAnchor('late');
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(document.activeElement).toBe(screen.getByPlaceholderText('Add a comment…'));
  });
});

// docs/specs/013-workspace/share-roles.md: a Viewer only looks.
describe('CommentThreadPopover for a Viewer', () => {
  // liveworkspace/docs/specs/022-interface-design/linked-text.md
  it('links the web addresses in a comment', () => {
    addAnchor('a');
    const comment = {
      id: 'c1',
      text: 'See https://example.com/a, not javascript:alert(1)',
      createdAt: 0,
      authorName: 'Me',
      authorColor: '#000',
    };
    render(
      <CommentThreadPopover
        elementId="a"
        thread={{ resolved: false, comments: [comment] }}
        onAddComment={noop}
        onDeleteComment={noop}
        onResolve={noop}
        onUnresolve={noop}
        onClose={noop}
        selfId="me"
      />,
    );
    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toBe('https://example.com/a');
    expect(link.getAttribute('target')).toBe('_blank');
  });

  it('reads the thread with no composer, no resolve and no delete', () => {
    addAnchor('a');
    const thread = {
      resolved: false,
      comments: [
        {
          id: 'c1',
          text: 'Mine',
          createdAt: 0,
          authorName: 'Me',
          authorColor: '#000',
          authorId: 'me',
        },
      ],
    };
    render(
      <CommentThreadPopover
        elementId="a"
        thread={thread as never}
        onAddComment={noop}
        onDeleteComment={noop}
        onResolve={noop}
        onUnresolve={noop}
        onClose={noop}
        readOnly
        canComment={false}
        selfId="me"
      />,
    );
    expect(screen.getByText('Mine')).toBeTruthy();
    expect(screen.queryByPlaceholderText('Add a comment…')).toBeNull();
    expect(screen.queryByRole('button', { name: /resolve/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /delete/i })).toBeNull();
  });
});

describe('CommentThreadPopover placement', () => {
  it('measures itself once drawn and sits above the fold for an element at the foot of the view', () => {
    const anchor = addAnchor('low');
    anchor.getBoundingClientRect = () =>
      ({
        left: 100,
        right: 200,
        top: window.innerHeight - 40,
        bottom: window.innerHeight,
      }) as DOMRect;
    const height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        return (this as HTMLElement).getAttribute('role') === 'dialog' ? 200 : 0;
      },
    });
    try {
      renderPopover('low');
      const top = parseFloat(screen.getByRole('dialog').style.top);
      expect(top + 200).toBeLessThanOrEqual(window.innerHeight);
    } finally {
      if (height) Object.defineProperty(HTMLElement.prototype, 'offsetHeight', height);
    }
  });
});

// docs/specs/008-canvas/canvas-and-palette.md "Opening the thread": the whole popover stays on screen, so a low
// element's reply box is never below the fold.
describe('commentPopoverBox', () => {
  const viewport = { width: 1200, height: 800 };
  const at = (top: number) => ({ left: 100, right: 200, top });

  it('lines its top up with the element while it fits', () => {
    expect(commentPopoverBox(at(300), 240, viewport)).toEqual({ left: 212, top: 300 });
  });

  it('moves up to keep its foot on screen for an element low in the view', () => {
    const { top } = commentPopoverBox(at(700), 240, viewport);
    expect(top + 240).toBeLessThanOrEqual(800);
    expect(top).toBeLessThan(700);
  });

  it('keeps its top on screen when it is taller than the view', () => {
    expect(commentPopoverBox(at(700), 900, viewport).top).toBeGreaterThan(0);
  });

  it('flips left of an element at the right edge', () => {
    expect(commentPopoverBox({ left: 1000, right: 1100, top: 50 }, 0, viewport).left).toBe(
      1000 - 12 - COMMENT_POPOVER_WIDTH,
    );
  });
});

// docs/specs/012-collaboration/comment-reactions.md "On a touch screen": jsdom lays nothing out, so this holds what
// the layout stands on: the text and the reactions are the row's content, and every button is in its actions.
describe('CommentThreadPopover rows on a touch screen', () => {
  it('keeps the buttons out of the text, a reply, an AI comment and a long address alike', () => {
    addAnchor('a');
    const base = { authorName: 'Ada Byron', authorColor: '#7c3aed', authorId: 'me', createdAt: 1 };
    render(
      <CommentReactionsProvider value={{ selfKey: 'k', canReact: true, toggle: noop }}>
        <CommentThreadPopover
          elementId="a"
          thread={{
            resolved: false,
            comments: [
              { ...base, id: '1', text: 'first' },
              { ...base, id: '2', text: 'reply' },
              { ...base, id: '3', text: 'from an assistant', ai: true, agent: 'Verifier Agent' },
              { ...base, id: '4', text: `https://example.com/${'long'.repeat(40)}` },
            ],
          }}
          onAddComment={noop}
          onDeleteComment={noop}
          onResolve={noop}
          onUnresolve={noop}
          onClose={noop}
          selfId="me"
        />
      </CommentReactionsProvider>,
    );
    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(4);
    for (const row of rows) {
      const content = row.querySelector('[data-comment-content]')!;
      const actions = row.querySelector('[data-comment-actions]')!;
      expect(row.className).toContain(COMMENT_ROW);
      expect(content.className).toBe(COMMENT_ROW_CONTENT);
      expect(content.querySelector('p.whitespace-pre-wrap')).not.toBeNull();
      expect(content.querySelector('button')).toBeNull();
      const buttons = [...row.querySelectorAll('button')];
      expect(buttons.map((b) => b.getAttribute('aria-label')?.toLowerCase())).toEqual([
        'add reaction',
        'delete comment',
      ]);
      for (const button of buttons) {
        expect(actions.contains(button)).toBe(true);
        expect(button.className).toContain(COMMENT_ROW_ACTION);
      }
    }
  });
});
