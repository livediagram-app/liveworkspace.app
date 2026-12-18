// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HeaderHelpLink } from './HeaderHelpLink';
import { bindHelpOpened, helpPathOfHref } from './help-opened';

// A header's Help sends one `UI·Opened` event when it opens an article: its own `onClick` where the app's help link
// hands one, else the app's bound one (./help-opened).
describe('help opened', () => {
  afterEach(() => bindHelpOpened(() => {}));

  it('sends the bound event once, with the help path', () => {
    const opened = vi.fn();
    bindHelpOpened(opened);
    render(
      <HeaderHelpLink
        href="/help/collaboration/snapshots/#take-one"
        title="Learn about snapshots"
      />,
    );
    fireEvent.click(screen.getByRole('link', { name: 'Learn about snapshots' }));
    expect(opened).toHaveBeenCalledTimes(1);
    expect(opened).toHaveBeenCalledWith('collaboration/snapshots');
  });

  it('leaves the event to an app link that sends its own', () => {
    const opened = vi.fn();
    const onClick = vi.fn();
    bindHelpOpened(opened);
    render(
      <HeaderHelpLink
        href="/help/tabs/import-tabs/"
        title="Learn about Import"
        onClick={onClick}
      />,
    );
    fireEvent.click(screen.getByRole('link', { name: 'Learn about Import' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(opened).not.toHaveBeenCalled();
  });

  it('reads the help path from any form of the address', () => {
    expect(helpPathOfHref('/help/account-and-data/pro/')).toBe('account-and-data/pro');
    expect(helpPathOfHref('/help/plan/automations/#connections')).toBe('plan/automations');
    expect(helpPathOfHref('https://livediagram.app/help/tools/automations/?x=1')).toBe(
      'tools/automations',
    );
    expect(helpPathOfHref('/help/')).toBe('');
  });
});
