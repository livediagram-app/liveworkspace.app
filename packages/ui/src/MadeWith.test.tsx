// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MadeWith } from './MadeWith';

// liveworkspace/docs/specs/022-interface-design/made-with.md: one link, the app's marketing site with the badge's tags,
// named for assistive tech, a new tab only where asked (an embed).
afterEach(cleanup);

describe('MadeWith', () => {
  it('links to the app marketing site with the badge tags', () => {
    render(<MadeWith app="livediagram" />);
    const link = screen.getByRole('link', { name: 'Made with livediagram' });
    const url = new URL(link.getAttribute('href')!);
    expect(url.searchParams.get('utm_source')).toBe('made-with');
    expect(url.searchParams.get('utm_medium')).toBe('badge');
    expect(url.searchParams.get('utm_campaign')).toBe('livediagram');
    expect(link.hasAttribute('target')).toBe(false);
  });

  it('opens a new tab when asked, without handing over the opener', () => {
    render(<MadeWith app="liveplanner" newTab />);
    const link = screen.getByRole('link', { name: 'Made with liveplanner' });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener');
  });

  it('holds no second link inside it (the logo is drawn without its own)', () => {
    render(<MadeWith app="liveknowledge" variant="pill" size="xs" />);
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });
});
