import { fireEvent, render, screen } from '@testing-library/react';
import { bindHelpOpened } from '@liveworkspace/ui';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConnectionsHelp } from './ConnectionsHelp';

// The Help sends the one help-opened event the app binds (@liveworkspace/ui/help-opened), with the app's article.
describe('ConnectionsHelp', () => {
  afterEach(() => bindHelpOpened(() => {}));

  it('sends one help-opened event, with the app’s Automations article path', () => {
    const opened = vi.fn();
    bindHelpOpened(opened);
    render(<ConnectionsHelp app="liveplanner" />);
    fireEvent.click(screen.getByRole('link', { name: 'Learn about connections' }));
    expect(opened.mock.calls).toEqual([['plan/automations']]);
  });
});
