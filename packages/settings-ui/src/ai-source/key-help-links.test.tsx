// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AI_KEY_HELP, KeyHelpLinks } from './KeyHelpLinks';

// Where to get a key (liveworkspace/docs/specs/003-accounts/ai-keys.md "Settings"): each provider's help section and the
// picked provider's console, all in a new tab.

afterEach(cleanup);

describe('KeyHelpLinks', () => {
  it('links both providers’ help and the picked console, each in a new tab', () => {
    render(<KeyHelpLinks provider="openai" />);
    const links = screen.getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      AI_KEY_HELP.anthropic.help,
      AI_KEY_HELP.openai.help,
      'https://platform.openai.com/api-keys',
    ]);
    for (const link of links) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
      expect(link.textContent).toMatch(/opens in a new tab/);
    }
  });

  it('offers no console before a known provider is picked', () => {
    render(<KeyHelpLinks provider={null} />);
    expect(screen.getAllByRole('link')).toHaveLength(2);
    expect(screen.getByText('Don’t have a key?')).toBeTruthy();
  });
});
