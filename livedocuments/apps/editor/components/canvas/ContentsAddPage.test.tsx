// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import type { PageContents } from '@/hooks/ui/usePageContents';
import { ContentsAddPage } from './ContentsAddPage';

// Describe a Page's button stands in as a mark of what it was handed.
vi.mock('./describe-page/DescribePageButton', () => ({
  DescribePageButton: ({ onMade }: { onMade?: () => void }) => (
    <button type="button" data-describe={onMade ? 'closes' : 'stays'} onClick={onMade}>
      Describe
    </button>
  ),
}));

// docs/specs/007-editor/pages-mode.md "Contents": the canvas's + after the last page, as a wide button.
afterEach(cleanup);

function contents(over: Partial<PageContents> = {}): PageContents {
  return {
    canAdd: true,
    add: vi.fn(),
    addLike: vi.fn(),
    lastPage: { id: 'p', kind: 'slide' },
    full: false,
    ...over,
  } as unknown as PageContents;
}

describe('ContentsAddPage', () => {
  it('adds another page like the last, named for it (Add Slide on a deck)', () => {
    const c = contents();
    render(<ContentsAddPage contents={c} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Slide' }));
    expect(c.addLike).toHaveBeenCalled();
  });

  // docs/specs/007-editor/flashcards.md "Contents".
  it('reads Add Card on a stack of flashcards', () => {
    const c = contents({ lastPage: { id: 'c', kind: 'flashcard' } as PageContents['lastPage'] });
    render(<ContentsAddPage contents={c} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Card' }));
    expect(c.addLike).toHaveBeenCalled();
  });

  it('offers no other kind: the tab holds one (One kind a tab)', () => {
    render(<ContentsAddPage contents={contents({ lastPage: { id: 'i' } as never })} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Add a Page of Any Kind' })).toBeNull();
  });

  // pages-mode.md "Words for a page": an infographic and an article both say Add Page.
  it('reads Add Page on an infographic or an article, with no slide menu', () => {
    for (const kind of [undefined, 'article'] as const) {
      const c = contents({ lastPage: { id: 'a', kind } as never });
      render(<ContentsAddPage contents={c} />);
      fireEvent.click(screen.getByRole('button', { name: 'Add Page' }));
      expect(c.addLike).toHaveBeenCalledWith();
      expect(screen.queryByRole('button', { name: 'More ways to add a slide' })).toBeNull();
      cleanup();
    }
  });

  // pages-mode.md "A new slide's layout": Add Slide's menu keeps Add Blank Slide.
  it('offers Add Slide and Add Blank Slide in Add Slide’s menu on a deck', async () => {
    const c = contents();
    render(<ContentsAddPage contents={c} />);
    const chevron = screen.getByRole('button', { name: 'More ways to add a slide' });
    expect(chevron.getAttribute('aria-haspopup')).toBe('menu');
    fireEvent.click(chevron);
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Add Blank Slide' }));
    expect(c.addLike).toHaveBeenLastCalledWith({ blank: true });
    expect(screen.queryByRole('menuitem', { name: 'Add Blank Slide' })).toBeNull();
    fireEvent.click(chevron);
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Add Slide' }));
    expect(c.addLike).toHaveBeenLastCalledWith();
  });

  it('disables Add Slide’s menu with it at the page limit', () => {
    render(<ContentsAddPage contents={contents({ full: true })} />);
    const chevron = screen.getByRole('button', { name: 'More ways to add a slide' });
    expect(chevron.hasAttribute('disabled')).toBe(true);
  });

  it('is disabled at the page limit, and shows nothing to a Participant or a Viewer', () => {
    render(<ContentsAddPage contents={contents({ full: true })} />);
    expect(screen.getByRole('button', { name: /^Add Slide/ }).hasAttribute('disabled')).toBe(true);
    cleanup();
    // The limit in the tab's kind word (Work Tracker 1660).
    render(<ContentsAddPage contents={contents({ full: true })} />);
    expect(
      screen.getByRole('button', { name: 'Add Slide: A tab holds up to 100 slides' }),
    ).toBeTruthy();
    cleanup();
    render(
      <ContentsAddPage
        contents={contents({ full: true, lastPage: { id: 'c', kind: 'flashcard' } as never })}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Add Card: A tab holds up to 100 cards' }),
    ).toBeTruthy();
    cleanup();
    const { container } = render(<ContentsAddPage contents={contents({ canAdd: false })} />);
    expect(container.innerHTML).toBe('');
  });

  // docs/specs/007-editor/describe-a-page.md "When it is made": the phone's sheet closes once the page lands.
  it('puts Describe a Page beside it, handing on what closes the phone’s sheet', () => {
    const view = {} as PagesModeView;
    const closed = vi.fn();
    render(<ContentsAddPage contents={contents()} view={view} onDescribed={closed} />);
    fireEvent.click(screen.getByRole('button', { name: 'Describe' }));
    expect(closed).toHaveBeenCalled();
    cleanup();
    render(<ContentsAddPage contents={contents()} view={view} />);
    expect(document.querySelector('[data-describe="stays"]')).toBeTruthy();
  });
});
