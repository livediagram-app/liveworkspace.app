import { fireEvent, render, screen } from '@testing-library/react';
import { bindHelpOpened } from '@liveworkspace/ui';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProHelp } from './ProHelp';

// The Help sends the one help-opened event the app binds (@liveworkspace/ui/help-opened): `UI·Opened·pro` in an editor.
describe('ProHelp', () => {
  afterEach(() => bindHelpOpened(() => {}));

  it('sends one help-opened event, with the Pro article’s path', () => {
    const opened = vi.fn();
    bindHelpOpened(opened);
    render(<ProHelp />);
    fireEvent.click(screen.getByRole('link', { name: 'Learn about Pro' }));
    expect(opened.mock.calls).toEqual([['account-and-data/pro']]);
  });
});
