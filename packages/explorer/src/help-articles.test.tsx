import { fireEvent, render, screen } from '@testing-library/react';
import { bindHelpOpened } from '@liveworkspace/ui';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExplorerHelp } from './help-articles';

// A dialog's Help sends the one help-opened event the app binds (@liveworkspace/ui/help-opened).
describe('ExplorerHelp', () => {
  afterEach(() => bindHelpOpened(() => {}));

  it('sends one help-opened event, with the article’s path', () => {
    const opened = vi.fn();
    bindHelpOpened(opened);
    render(<ExplorerHelp article="history" />);
    fireEvent.click(screen.getByRole('link', { name: 'Learn about History' }));
    expect(opened.mock.calls).toEqual([['explorer/home']]);
  });
});
